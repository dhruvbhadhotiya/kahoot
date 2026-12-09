import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Game } from '../models/game.model.js';
import { Player } from '../models/player.model.js';
import { User } from '../models/user.model.js';
import { hashToken } from '../utils/pin.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import * as registry from './registry.js';
import { setIo } from './emitter.js';
import { gameRoom, hostRoom, playerRoom } from './rooms.js';
import { registerHostHandlers } from './host.handlers.js';
import { registerPlayerHandlers } from './player.handlers.js';

const socketError = (error) => {
  const payload = {
    code: error.code || 'SOCKET_ERROR',
    message: error.message || 'Could not connect to the game.',
  };
  const wrapped = new Error(JSON.stringify(payload));
  wrapped.data = payload;
  return wrapped;
};

const verifyHost = async (auth) => {
  if (!auth.token || !auth.gameId) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to host a game.');
  }
  if (!mongoose.isValidObjectId(auth.gameId)) {
    throw new AppError(400, 'INVALID_GAME', 'That game id is not valid.');
  }

  let payload;
  try {
    payload = jwt.verify(auth.token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'TOKEN_INVALID', 'Your session has expired.');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled.');
  }

  const game = await Game.findById(auth.gameId).select('_id hostId');
  if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'That game does not exist.');
  if (String(game.hostId) !== String(user._id)) {
    throw new AppError(403, 'FORBIDDEN', 'This game belongs to another host.');
  }

  const live = registry.getById(game._id);
  if (!live) throw new AppError(409, 'GAME_NOT_ACTIVE', 'This game is no longer active.');

  return {
    role: 'host',
    gameId: String(game._id),
    userId: String(user._id),
    userName: user.name,
    live,
  };
};

const verifyPlayer = async (auth) => {
  if (!auth.gameId || !auth.playerToken) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Join the game again with your PIN.');
  }
  if (!mongoose.isValidObjectId(auth.gameId)) {
    throw new AppError(400, 'INVALID_GAME', 'That game id is not valid.');
  }

  const player = await Player.findOne({
    gameId: auth.gameId,
    tokenHash: hashToken(auth.playerToken),
  });
  if (!player) throw new AppError(401, 'PLAYER_NOT_FOUND', 'Your player session is not valid.');
  if (player.kicked) throw new AppError(403, 'KICKED', 'You were removed from this game.');

  const live = registry.getById(auth.gameId);
  if (!live) throw new AppError(409, 'GAME_ENDED', 'This game has ended.');

  return {
    role: 'player',
    gameId: String(auth.gameId),
    playerId: String(player._id),
    nickname: player.nickname,
    live,
  };
};

export const initSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: env.nodeEnv === 'production' ? env.clientUrls : true,
      methods: ['GET', 'POST'],
    },
    perMessageDeflate: false,
    maxHttpBufferSize: 1_000_000,
  });

  setIo(io);

  io.use(async (socket, next) => {
    try {
      const auth = socket.handshake.auth || {};
      if (auth.role === 'host') {
        socket.data = await verifyHost(auth);
      } else if (auth.role === 'player') {
        socket.data = await verifyPlayer(auth);
      } else {
        throw new AppError(401, 'UNAUTHENTICATED', 'Unknown socket role.');
      }
      next();
    } catch (error) {
      next(socketError(error));
    }
  });

  io.on('connection', async (socket) => {
    const { role, gameId, live } = socket.data;

    socket.on('ping:app', (payload, ack) => {
      if (typeof ack === 'function') {
        ack({ t0: payload?.t0 ?? null, serverNow: Date.now() });
      }
    });

    if (role === 'host') {
      socket.join(gameRoom(gameId));
      socket.join(hostRoom(gameId));

      const wasPausedByDisconnect =
        live.paused && live.pauseReason === 'HOST_DISCONNECTED';
      live.addHostSocket(socket.id);
      if (wasPausedByDisconnect) {
        Game.updateOne({ _id: gameId }, { $set: { paused: false } }).catch(() => {});
      }

      socket.emit('host:state', live.hostSnapshot());
      registerHostHandlers(io, socket, live);
      return;
    }

    const { playerId, nickname } = socket.data;

    // Last socket wins for a player (two tabs / two phones with the same token).
    const existing = await io.in(playerRoom(playerId)).fetchSockets();
    existing.forEach((oldSocket) => {
      oldSocket.emit('session:replaced', { reason: 'NEW_CONNECTION' });
      oldSocket.disconnect(true);
    });

    socket.join(gameRoom(gameId));
    socket.join(playerRoom(playerId));
    live.setConnected(playerId, true);
    Player.updateOne({ _id: playerId }, { $set: { connected: true } }).catch(() => {});

    try {
      socket.emit('player:state', live.playerSnapshot(playerId));
    } catch (error) {
      logger.warn(`Could not send player snapshot to ${nickname}: ${error.message}`);
    }

    registerPlayerHandlers(io, socket, live, playerId);

    socket.on('disconnect', () => {
      live.setConnected(playerId, false);
      Player.updateOne({ _id: playerId }, { $set: { connected: false } }).catch(() => {});
    });
  });

  return io;
};
