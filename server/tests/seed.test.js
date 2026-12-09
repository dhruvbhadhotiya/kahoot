import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/user.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { Game } from '../src/models/game.model.js';
import { Player } from '../src/models/player.model.js';
import { seed } from '../scripts/seed.js';
import { buildReport } from '../src/services/report.service.js';

beforeAll(async () => {
  await connectDB();
});

afterAll(async () => {
  await Promise.all([User.deleteMany({}), Quiz.deleteMany({}), Game.deleteMany({}), Player.deleteMany({})]);
  await disconnectDB();
});

describe('demo seed', () => {
  it('creates the full demo set and is idempotent', async () => {
    await seed({ reset: true, quiet: true });

    const first = {
      users: await User.countDocuments({}),
      quizzes: await Quiz.countDocuments({}),
      games: await Game.countDocuments({}),
      players: await Player.countDocuments({}),
    };

    expect(first).toEqual({ users: 3, quizzes: 6, games: 3, players: 35 });

    await seed({ quiet: true });

    const second = {
      users: await User.countDocuments({}),
      quizzes: await Quiz.countDocuments({}),
      games: await Game.countDocuments({}),
      players: await Player.countDocuments({}),
    };
    expect(second).toEqual(first);
  });

  it('produces a usable report for a seeded game', async () => {
    const game = await Game.findOne({ pin: '900101' });
    const host = await User.findOne({ email: 'host1@demo.com' });
    const report = await buildReport(game._id, host);

    expect(report.summary.players).toBe(12);
    expect(report.questions).toHaveLength(5);
    expect(report.players[0].score).toBeGreaterThan(0);
    expect(report.hardest.length).toBeGreaterThan(0);
  });
});
