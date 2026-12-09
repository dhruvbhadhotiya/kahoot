import { describe, expect, it } from 'vitest';
import {
  computeAnswerResult,
  computeQuestionStat,
  computeResponseMs,
  isCorrectAnswer,
  normalizeText,
  rankPlayers,
  computeTeamScores as teamScores,
} from '../src/services/scoring.service.js';

const mcq = {
  type: 'MCQ',
  timeLimitSec: 20,
  pointsMultiplier: 1,
  options: [
    { id: 'a', text: 'Right', isCorrect: true },
    { id: 'b', text: 'Wrong', isCorrect: false },
  ],
};

const multi = {
  type: 'MULTI',
  timeLimitSec: 20,
  pointsMultiplier: 1,
  options: [
    { id: 'a', text: 'One', isCorrect: true },
    { id: 'b', text: 'Two', isCorrect: true },
    { id: 'c', text: 'Three', isCorrect: false },
  ],
};

const typeAnswer = {
  type: 'TYPE_ANSWER',
  timeLimitSec: 20,
  pointsMultiplier: 1,
  acceptedAnswers: ['Dead Lock', 'deadlock'],
};

const slider = {
  type: 'SLIDER',
  timeLimitSec: 20,
  pointsMultiplier: 1,
  slider: { min: 0, max: 100, step: 1, correctValue: 50, tolerance: 5 },
};

const poll = {
  type: 'POLL',
  timeLimitSec: 20,
  pointsMultiplier: 0,
  options: [
    { id: 'a', text: 'A', isCorrect: false },
    { id: 'b', text: 'B', isCorrect: false },
  ],
};

describe('speed scoring', () => {
  it('matches the spec examples (895 for 4.2s, 700 for 12s)', () => {
    const fast = computeAnswerResult({
      question: mcq,
      answer: { optionIds: ['a'] },
      responseMs: 4200,
      streak: 0,
    });
    expect(fast.points).toBe(895);

    const slow = computeAnswerResult({
      question: mcq,
      answer: { optionIds: ['a'] },
      responseMs: 12000,
      streak: 0,
    });
    expect(slow.points).toBe(700);
  });

  it('gives 1000 at 0s and 500 at the limit for a 1x question', () => {
    expect(
      computeAnswerResult({ question: mcq, answer: { optionIds: ['a'] }, responseMs: 0 }).points,
    ).toBe(1000);
    expect(
      computeAnswerResult({ question: mcq, answer: { optionIds: ['a'] }, responseMs: 20000 })
        .points,
    ).toBe(500);
  });

  it('doubles base points for a 2x question', () => {
    const twoX = { ...mcq, pointsMultiplier: 2 };
    const result = computeAnswerResult({
      question: twoX,
      answer: { optionIds: ['a'] },
      responseMs: 10000,
    });
    expect(result.points).toBe(1500);
  });

  it('awards the streak bonus from the second correct answer', () => {
    const result = computeAnswerResult({
      question: mcq,
      answer: { optionIds: ['a'] },
      responseMs: 0,
      streak: 1,
    });
    expect(result.streak).toBe(2);
    expect(result.streakBonus).toBe(100);
    expect(result.points).toBe(1100);
  });

  it('caps the streak bonus at 500', () => {
    const result = computeAnswerResult({
      question: mcq,
      answer: { optionIds: ['a'] },
      responseMs: 0,
      streak: 8,
    });
    expect(result.streakBonus).toBe(500);
  });

  it('resets the streak on a wrong answer', () => {
    const result = computeAnswerResult({
      question: mcq,
      answer: { optionIds: ['b'] },
      responseMs: 1000,
      streak: 4,
    });
    expect(result.correct).toBe(false);
    expect(result.points).toBe(0);
    expect(result.streak).toBe(0);
  });

  it('applies latency compensation and clamps the response time', () => {
    expect(
      computeResponseMs({ releasedAt: 1000, receivedAt: 6000, rttMs: 1000, timeLimitMs: 20000 }),
    ).toBe(4500);
    expect(
      computeResponseMs({ releasedAt: 1000, receivedAt: 30000, rttMs: 0, timeLimitMs: 20000 }),
    ).toBe(20000);
  });
});

describe('question types', () => {
  it('scores MULTI proportionally and only marks an exact match correct', () => {
    const exact = computeAnswerResult({ question: multi, answer: { optionIds: ['a', 'b'] }, responseMs: 0 });
    expect(exact.correct).toBe(true);
    expect(exact.ratio).toBe(1);
    expect(exact.points).toBe(1000);

    const half = computeAnswerResult({ question: multi, answer: { optionIds: ['a'] }, responseMs: 0 });
    expect(half.correct).toBe(false);
    expect(half.ratio).toBe(0.5);
    expect(half.points).toBe(500);

    const mixed = computeAnswerResult({
      question: multi,
      answer: { optionIds: ['a', 'c'] },
      responseMs: 0,
    });
    expect(mixed.points).toBe(0);
  });

  it('normalises type answers', () => {
    expect(normalizeText('  Dead   LOCK ')).toBe('dead lock');
    expect(isCorrectAnswer(typeAnswer, { text: '  DEAD   lock ' })).toBe(true);
    expect(isCorrectAnswer(typeAnswer, { text: 'deadlocks' })).toBe(false);
  });

  it('scores sliders using tolerance', () => {
    expect(isCorrectAnswer(slider, { sliderValue: 54 })).toBe(true);
    expect(isCorrectAnswer(slider, { sliderValue: 56 })).toBe(false);
  });

  it('never scores polls and never breaks a streak', () => {
    const result = computeAnswerResult({
      question: poll,
      answer: { optionIds: ['a'] },
      responseMs: 0,
      streak: 3,
    });
    expect(result.correct).toBeNull();
    expect(result.points).toBe(0);
    expect(result.streak).toBe(3);
  });
});

describe('stats and rankings', () => {
  it('builds option distribution and accuracy', () => {
    const stat = computeQuestionStat({
      question: mcq,
      answers: [
        { optionIds: ['a'], correct: true, responseMs: 1000 },
        { optionIds: ['a'], correct: true, responseMs: 3000 },
        { optionIds: ['b'], correct: false, responseMs: 2000 },
      ],
    });
    expect(stat.answeredCount).toBe(3);
    expect(stat.correctCount).toBe(2);
    expect(stat.accuracy).toBeCloseTo(2 / 3);
    expect(stat.avgResponseMs).toBe(2000);
    expect(stat.distribution).toEqual([
      { key: 'a', count: 2, isCorrect: true },
      { key: 'b', count: 1, isCorrect: false },
    ]);
  });

  it('marks polls as accuracy null', () => {
    const stat = computeQuestionStat({
      question: poll,
      answers: [{ optionIds: ['a'], correct: null, responseMs: 1000 }],
    });
    expect(stat.accuracy).toBeNull();
  });

  it('ranks by score then response time then join time', () => {
    const ranked = rankPlayers([
      { playerId: 'a', score: 500, totalResponseMs: 5000, joinedAt: '2026-01-01T00:00:03Z' },
      { playerId: 'b', score: 500, totalResponseMs: 4000, joinedAt: '2026-01-01T00:00:02Z' },
      { playerId: 'c', score: 700, totalResponseMs: 9000, joinedAt: '2026-01-01T00:00:01Z' },
    ]);
    expect(ranked.map((player) => player.playerId)).toEqual(['c', 'b', 'a']);
    expect(ranked.map((player) => player.rank)).toEqual([1, 2, 3]);
  });

  it('averages team scores by member', () => {
    const teams = [
      { id: 'red', name: 'Red', color: '#E21B3C' },
      { id: 'blue', name: 'Blue', color: '#1368CE' },
    ];
    const scores = teamScores(
      [
        { teamId: 'red', score: 1000 },
        { teamId: 'red', score: 500 },
        { teamId: 'blue', score: 900 },
        { teamId: 'blue', score: 400 },
      ],
      teams,
    );
    expect(scores[0]).toMatchObject({ teamId: 'red', score: 750, memberCount: 2 });
    expect(scores[1]).toMatchObject({ teamId: 'blue', score: 650, memberCount: 2 });
  });
});
