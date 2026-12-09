import { logger } from '../utils/logger.js';

const byGameId = new Map();
const byPin = new Map();

export const register = (live) => {
  byGameId.set(live.id, live);
  byPin.set(live.pin, live);
  return live;
};

export const getById = (gameId) => byGameId.get(String(gameId)) || null;

export const getByPin = (pin) => byPin.get(String(pin)) || null;

export const remove = (gameId) => {
  const live = byGameId.get(String(gameId));
  if (!live) return false;
  byGameId.delete(String(gameId));
  if (byPin.get(live.pin)?.id === live.id) byPin.delete(live.pin);
  logger.debug(`Live game ${live.pin} removed from registry`);
  return true;
};

export const all = () => [...byGameId.values()];

export const metrics = () => {
  const games = all();
  const liveGames = games.filter((game) => ['LOBBY', 'LIVE'].includes(game.status));
  return {
    liveGames: liveGames.length,
    playersOnline: liveGames.reduce(
      (total, game) => total + game.connectedPlayers().length,
      0,
    ),
    games: liveGames.map((game) => ({
      gameId: game.id,
      pin: game.pin,
      quizTitle: game.quizTitle,
      phase: game.phase,
      playerCount: game.activePlayers().length,
      connected: game.connectedPlayers().length,
      paused: game.paused,
      hostId: game.hostId,
    })),
  };
};

export const clear = () => {
  byGameId.clear();
  byPin.clear();
};
