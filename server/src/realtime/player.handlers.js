import { AppError } from '../utils/AppError.js';

export const registerPlayerHandlers = (_io, socket, live, playerId) => {
  const recentAnswers = [];

  const snapshot = (ack) => {
    try {
      ack?.({ ok: true, data: live.playerSnapshot(playerId) });
    } catch (error) {
      ack?.({
        ok: false,
        code: error.code || 'PLAYER_STATE_FAILED',
        message: error.message || 'Could not load your game state.',
      });
    }
  };

  socket.on('player:connect', (_payload, ack) => snapshot(ack));
  socket.on('player:sync', (_payload, ack) => snapshot(ack));

  socket.on('answer:submit', (payload, ack) => {
    try {
      const now = Date.now();
      recentAnswers.push(now);
      while (recentAnswers.length && recentAnswers[0] < now - 1000) recentAnswers.shift();
      if (recentAnswers.length > 10) {
        throw new AppError(429, 'RATE_LIMITED', 'Slow down and try again.');
      }
      if (!payload || typeof payload !== 'object') {
        throw new AppError(400, 'INVALID_ANSWER', 'That answer could not be read.');
      }

      live.submitAnswer(
        playerId,
        {
          optionIds: payload.optionIds,
          text: payload.text,
          sliderValue: payload.sliderValue,
        },
        {
          receivedAt: Date.now(),
          rttMs: Number(payload.rttMs) || 0,
          questionIndex: payload.questionIndex,
        },
      );

      ack?.({ accepted: true });
    } catch (error) {
      ack?.({
        accepted: false,
        code: error.code || 'ANSWER_FAILED',
        message: error.message || 'Your answer was not accepted.',
      });
    }
  });
};
