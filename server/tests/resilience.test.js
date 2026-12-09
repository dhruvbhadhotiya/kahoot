import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Game } from '../src/models/game.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { User } from '../src/models/user.model.js';
import { cleanupStaleGames } from '../src/services/game.service.js';
import * as registry from '../src/realtime/registry.js';
import { nicknameIssues, suggestNicknames } from '../src/utils/nickname.js';

const questions = [
  {
    type: 'MCQ',
    text: 'Probe question',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'Right', isCorrect: true },
      { id: 'b', text: 'Wrong', isCorrect: false },
    ],
  },
];

beforeAll(async () => {
  await connectDB();
  registry.clear();
});

afterAll(async () => {
  await Promise.all([User.deleteMany({}), Quiz.deleteMany({}), Game.deleteMany({})]);
  registry.clear();
  await disconnectDB();
});

describe('boot cleanup', () => {
  it('closes stale LOBBY/LIVE games and frees their PINs', async () => {
    await Promise.all([Game.deleteMany({}), Quiz.deleteMany({})]);
    const hostId = new mongoose.Types.ObjectId();
    const quiz = await Quiz.create({
      ownerId: hostId,
      title: 'Stale game quiz',
      questions,
    });

    const lobby = await Game.create({
      quizId: quiz._id,
      hostId,
      pin: '111111',
      activePin: '111111',
      quizTitle: quiz.title,
      quizSnapshot: questions,
      status: 'LOBBY',
      phase: 'LOBBY',
    });
    const live = await Game.create({
      quizId: quiz._id,
      hostId,
      pin: '222222',
      activePin: '222222',
      quizTitle: quiz.title,
      quizSnapshot: questions,
      status: 'LIVE',
      phase: 'QUESTION',
    });

    await cleanupStaleGames();

    for (const id of [lobby._id, live._id]) {
      const game = await Game.findById(id).select('+activePin');
      expect(game.status).toBe('ENDED');
      expect(game.phase).toBe('ENDED');
      expect(game.aborted).toBe(true);
      expect(game.activePin).toBeUndefined();
      expect(game.endedAt).toBeTruthy();
    }
  });
});

describe('nickname rules', () => {
  it('rejects short, invalid and profane nicknames', () => {
    expect(nicknameIssues('A').length).toBeGreaterThan(0);
    expect(nicknameIssues('has<brackets>').length).toBeGreaterThan(0);
    expect(nicknameIssues('fuck').length).toBeGreaterThan(0);
  });

  it('accepts classroom-safe nicknames', () => {
    expect(nicknameIssues('Aditya_7')).toEqual([]);
    expect(nicknameIssues('  Meera   K ')).toEqual([]);
  });

  it('suggests alternatives that fit the 15-character limit', () => {
    const suggestions = suggestNicknames('Aditya', 3);
    expect(suggestions).toHaveLength(3);
    suggestions.forEach((name) => expect(name.length).toBeLessThanOrEqual(15));
  });
});
