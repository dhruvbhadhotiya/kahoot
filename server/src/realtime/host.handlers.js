import { Game } from '../models/game.model.js';
import { Player } from '../models/player.model.js';
import { playerRoom } from '../realtime/rooms.js';
import { flushGameWrites } from '../realtime/persistence.js';
import * as registry from '../realtime/registry.js';
import { logger } from '../utils/logger.js';

const fail = (ack, error) => {
  ack?.({
    ok: false,
    code: error.code || 'ACTION_FAILED',
    message: error.message || 'That action could not be completed.',
  });
};

const run = async (ack, task) => {
  try {
    const data = await task();
    ack?.({ ok: true, data });
  } catch (error) {
    fail(ack, error);
  }
};

export const registerHostHandlers = (io, socket, live) => {
  socket.on('host:sync', (payload, ack) => {
    void payload;
    ack?.({ ok: true, data: live.hostSnapshot() });
  });

  socket.on('host:start', (_payload, ack) =>
    run(ack, async () => {
      if (live.phase !== 'LOBBY') {
        const error = new Error('This game has already started.');
        error.code = 'INVALID_PHASE';
        throw error;
      }
      if (live.activePlayers().length < 1) {
        const error = new Error('At least one player must join before starting.');
        error.code = 'CANNOT_START';
        throw error;
      }
      await Game.updateOne(
        { _id: live.id },
        { $set: { status: 'LIVE', startedAt: new Date(), phase: 'QUESTION', currentIndex: 0 } },
      );
      live.start();
      return { phase: live.phase, index: live.currentIndex };
    }),
  );

  socket.on('host:next', (_payload, ack) =>
    run(ack, async () => {
      const result = live.next();
      return { phase: live.phase, index: live.currentIndex, result };
    }),
  );

  socket.on('host:skip', (_payload, ack) =>
    run(ack, async () => {
      live.skip();
      return { phase: live.phase, index: live.currentIndex };
    }),
  );

  socket.on('host:lock', (payload, ack) =>
    run(ack, async () => {
      const locked = live.setLocked(payload?.locked ?? !live.locked);
      await Game.updateOne({ _id: live.id }, { $set: { locked } });
      return { locked };
    }),
  );

  socket.on('host:set-question-visibility', (payload, ack) =>
    run(ack, async () => {
      if (typeof payload?.showQuestionToPlayers !== 'boolean') {
        const error = new Error('Provide a boolean showQuestionToPlayers value.');
        error.code = 'INVALID_PAYLOAD';
        throw error;
      }
      const showQuestionToPlayers = live.setShowQuestionToPlayers(payload.showQuestionToPlayers);
      await Game.updateOne({ _id: live.id }, { $set: { showQuestionToPlayers } });
      return { showQuestionToPlayers };
    }),
  );

  socket.on('host:kick', (payload, ack) =>
    run(ack, async () => {
      const playerId = payload?.playerId;
      if (!playerId) {
        const error = new Error('Choose a player to remove.');
        error.code = 'PLAYER_REQUIRED';
        throw error;
      }
      const result = live.kick(playerId);
      await Player.updateOne(
        { _id: playerId },
        { $set: { kicked: true, connected: false } },
      );
      io.in(playerRoom(playerId)).disconnectSockets(true);
      return result;
    }),
  );

  socket.on('host:pause', (_payload, ack) =>
    run(ack, async () => {
      const paused = live.pause('HOST_PAUSED');
      await Game.updateOne({ _id: live.id }, { $set: { paused } });
      return { paused, phase: live.phase };
    }),
  );

  socket.on('host:resume', (_payload, ack) =>
    run(ack, async () => {
      const resumed = live.resume();
      await Game.updateOne({ _id: live.id }, { $set: { paused: false } });
      return { resumed, phase: live.phase };
    }),
  );

  socket.on('host:end', (_payload, ack) =>
    run(ack, async () => {
      const wasLobby = live.phase === 'LOBBY';
      live.end();
      await flushGameWrites(live.id);
      await Game.updateOne({ _id: live.id }, { $set: { phase: 'ENDED', paused: false } });
      const gameId = live.id;
      setTimeout(() => registry.remove(gameId), 500);
      return { phase: 'ENDED', wasLobby };
    }),
  );

  socket.on('disconnect', () => {
    live.removeHostSocket(socket.id);
    Game.updateOne({ _id: live.id }, { $set: { paused: live.paused } }).catch((error) => {
      logger.error('Could not persist host pause state:', error);
    });
  });
};
