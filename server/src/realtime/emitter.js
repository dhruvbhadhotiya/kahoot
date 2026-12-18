import { gameRoom, hostRoom, playerRoom } from './rooms.js';

let ioRef = null;

export const setIo = (io) => {
  ioRef = io;
};

/**
 * Per-game emitter with the fan-out throttles from SPEC §7.4:
 *  - lobby list: at most every 500 ms
 *  - host answer counter: at most every 250 ms
 */
export const createGameEmitter = (gameId) => {
  const room = gameRoom(gameId);
  const host = hostRoom(gameId);

  let lobbyTimer = null;
  let pendingLobby = null;
  let countTimer = null;
  let pendingCount = null;

  const flushLobby = () => {
    if (ioRef && pendingLobby) ioRef.to(room).emit('lobby:players', pendingLobby);
    pendingLobby = null;
    lobbyTimer = null;
  };

  const flushCount = () => {
    if (ioRef && pendingCount) ioRef.to(host).emit('answer:count', pendingCount);
    pendingCount = null;
    countTimer = null;
  };

  return {
    emitToAll(event, payload) {
      if (event === 'lobby:players') {
        pendingLobby = payload;
        if (!lobbyTimer) lobbyTimer = setTimeout(flushLobby, 500);
        return;
      }
      ioRef?.to(room).emit(event, payload);
    },

    emitToPlayers(event, payload) {
      ioRef?.to(room).except(host).emit(event, payload);
    },

    emitToHost(event, payload) {
      if (event === 'answer:count') {
        pendingCount = payload;
        if (!countTimer) countTimer = setTimeout(flushCount, 250);
        return;
      }
      ioRef?.to(host).emit(event, payload);
    },

    emitToPlayer(playerId, event, payload) {
      ioRef?.to(playerRoom(playerId)).emit(event, payload);
    },
  };
};
