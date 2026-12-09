import { Game } from '../models/game.model.js';
import { Player } from '../models/player.model.js';
import { Quiz } from '../models/quiz.model.js';
import { logger } from '../utils/logger.js';

const queues = new Map();

const enqueue = (gameId, task) => {
  const previous = queues.get(String(gameId)) || Promise.resolve();
  const next = previous
    .then(task)
    .catch((error) => logger.error(`[game ${gameId}] persistence failed:`, error));
  queues.set(String(gameId), next);
  return next;
};

export const flushGameWrites = (gameId) => queues.get(String(gameId)) || Promise.resolve();

/**
 * Serialised DB writes for one live game. The queue guarantees that a podium
 * write can never be overwritten by a late reveal write.
 */
export const buildHooks = ({ gameId, quizId }) => ({
  onPhaseChange({ phase, currentIndex }) {
    if (!['QUESTION', 'REVEAL', 'LEADERBOARD', 'PODIUM', 'ENDED', 'LOBBY'].includes(phase)) {
      return;
    }
    enqueue(gameId, () =>
      Game.updateOne(
        { _id: gameId },
        { $set: { phase, currentIndex: Math.max(0, currentIndex ?? 0) } },
      ),
    );
  },

  onReveal({ qIndex, stat, players }) {
    enqueue(gameId, async () => {
      const operations = players.map((player) => {
        const update = {
          $set: {
            score: player.score,
            streak: player.streak,
            bestStreak: player.bestStreak,
            totalResponseMs: player.totalResponseMs,
            connected: player.connected,
          },
        };
        if (player.answer) {
          update.$push = { answers: player.answer };
        }
        return {
          updateOne: {
            filter: { _id: player.playerId },
            update,
          },
        };
      });

      if (operations.length) await Player.bulkWrite(operations);

      await Game.updateOne(
        { _id: gameId },
        {
          $set: { phase: 'REVEAL', currentIndex: qIndex },
          $push: { stats: stat },
        },
      );
    });
  },

  onPodium({ players, podium }) {
    enqueue(gameId, async () => {
      const operations = players.map((player) => ({
        updateOne: {
          filter: { _id: player.playerId },
          update: {
            $set: {
              score: player.score,
              streak: player.streak,
              bestStreak: player.bestStreak,
              totalResponseMs: player.totalResponseMs,
              connected: player.connected,
            },
          },
        },
      }));
      if (operations.length) await Player.bulkWrite(operations);

      await Game.updateOne(
        { _id: gameId },
        {
          $set: {
            status: 'ENDED',
            phase: 'PODIUM',
            endedAt: new Date(),
            finalPlayerCount: podium.totalPlayers,
          },
          $unset: { activePin: 1 },
        },
      );

      await Quiz.updateOne({ _id: quizId }, { $inc: { timesPlayed: 1 } });
    });
  },

  onAbort() {
    enqueue(gameId, () =>
      Game.updateOne(
        { _id: gameId },
        {
          $set: { status: 'ENDED', phase: 'ENDED', endedAt: new Date(), paused: false },
          $unset: { activePin: 1 },
        },
      ),
    );
  },
});
