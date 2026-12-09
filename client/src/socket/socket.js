import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

export function createGameSocket(auth) {
  return io(SOCKET_URL, {
    auth,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
    timeout: 10_000,
  });
}

/** Socket.io handshake errors carry a JSON message from our server. */
export function parseSocketError(error) {
  try {
    return JSON.parse(error?.message || '');
  } catch {
    return {
      code: 'SOCKET_ERROR',
      message: error?.message || 'Could not connect to the game server.',
    };
  }
}
