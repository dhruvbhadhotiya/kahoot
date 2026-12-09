import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Game } from '../src/models/game.model.js';
import { Player } from '../src/models/player.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { User } from '../src/models/user.model.js';
import * as registry from '../src/realtime/registry.js';

const questions = [
  {
    type: 'MCQ',
    text: 'What is a deadlock?',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'A waiting cycle', isCorrect: true },
      { id: 'b', text: 'A cache miss', isCorrect: false },
    ],
  },
];

async function registerUser(email) {
  const response = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Game Host', email, password: 'Passw0rd!' })
    .expect(201);
  return {
    token: response.body.data.token,
    auth: `Bearer ${response.body.data.token}`,
    user: response.body.data.user,
  };
}

async function createQuiz(auth) {
  const response = await request(app)
    .post('/api/v1/quizzes')
    .set('Authorization', auth)
    .send({
      title: 'Live game quiz',
      subject: 'Computer Science',
      visibility: 'PRIVATE',
      questions,
    })
    .expect(201);
  return response.body.data.quiz;
}

let host1;
let host2;
let quiz;

beforeAll(async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Quiz.deleteMany({}), Game.deleteMany({}), Player.deleteMany({})]);
  host1 = await registerUser('game.host1@example.com');
  host2 = await registerUser('game.host2@example.com');
  quiz = await createQuiz(host1.auth);
});

beforeEach(async () => {
  await Promise.all([Game.deleteMany({}), Player.deleteMany({})]);
  registry.clear();
});

afterEach(() => {
  registry.clear();
});

afterAll(async () => {
  await Promise.all([User.deleteMany({}), Quiz.deleteMany({}), Game.deleteMany({}), Player.deleteMany({})]);
  registry.clear();
  await disconnectDB();
});

const createGame = async (auth, overrides = {}) => {
  const response = await request(app)
    .post('/api/v1/games')
    .set('Authorization', auth)
    .send({ quizId: quiz.id, ...overrides })
    .expect(201);
  return response.body.data;
};

describe('game creation and joining', () => {
  it('creates a game with a 6-digit PIN and a live engine', async () => {
    const game = await createGame(host1.auth);
    expect(game.pin).toMatch(/^\d{6}$/);
    expect(game.gameId).toMatch(/^[0-9a-f]{24}$/);

    const live = registry.getById(game.gameId);
    expect(live).toBeTruthy();
    expect(live.phase).toBe('LOBBY');

    const info = await request(app).get(`/api/v1/games/${game.pin}/info`).expect(200);
    expect(info.body.data.quizTitle).toBe('Live game quiz');
    expect(info.body.data.playerCount).toBe(0);
  });

  it('forbids creating a game with another host quiz', async () => {
    const response = await request(app)
      .post('/api/v1/games')
      .set('Authorization', host2.auth)
      .send({ quizId: quiz.id })
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('joins a player with a token and rejects a duplicate nickname', async () => {
    const game = await createGame(host1.auth);

    const joined = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Aditya', deviceId: 'device-1' })
      .expect(201);

    expect(joined.body.data.playerToken).toHaveLength(64);
    expect(joined.body.data.gameId).toBe(game.gameId);

    const duplicate = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'aditya', deviceId: 'device-2' })
      .expect(409);
    expect(duplicate.body.error.code).toBe('NICKNAME_TAKEN');
    expect(duplicate.body.error.details.length).toBeGreaterThan(0);
  });

  it('validates nicknames', async () => {
    const game = await createGame(host1.auth);
    const response = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'x' })
      .expect(400);
    expect(response.body.error.code).toBe('INVALID_NICKNAME');
  });

  it('blocks joins when the lobby is locked', async () => {
    const game = await createGame(host1.auth);
    registry.getById(game.gameId).setLocked(true);

    const response = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Meera' })
      .expect(403);
    expect(response.body.error.code).toBe('LOBBY_LOCKED');
  });

  it('blocks joins once the game has started', async () => {
    const game = await createGame(host1.auth);
    await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Aditya' })
      .expect(201);

    registry.getById(game.gameId).start();

    const response = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Meera' })
      .expect(409);
    expect(response.body.error.code).toBe('GAME_ALREADY_STARTED');
  });

  it('assigns alternating teams in team mode', async () => {
    const game = await createGame(host1.auth, { teamMode: true });
    const first = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Aditya' })
      .expect(201);
    const second = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Meera' })
      .expect(201);

    expect(first.body.data.teamId).toBeTruthy();
    expect(second.body.data.teamId).toBeTruthy();
    expect(first.body.data.teamId).not.toBe(second.body.data.teamId);
  });

  it('returns a host snapshot only to the owner', async () => {
    const game = await createGame(host1.auth);
    await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Aditya' })
      .expect(201);

    const hostView = await request(app)
      .get(`/api/v1/games/${game.pin}/host`)
      .set('Authorization', host1.auth)
      .expect(200);
    expect(hostView.body.data.players).toHaveLength(1);
    expect(hostView.body.data.game.pin).toBe(game.pin);

    await request(app)
      .get(`/api/v1/games/${game.pin}/host`)
      .set('Authorization', host2.auth)
      .expect(403);
  });

  it('lists a host games for the report navigation', async () => {
    await createGame(host1.auth);
    const response = await request(app)
      .get('/api/v1/games?status=LOBBY')
      .set('Authorization', host1.auth)
      .expect(200);
    expect(response.body.data.total).toBe(1);
    expect(response.body.data.items[0].pin).toMatch(/^\d{6}$/);
    expect(response.body.data.items[0].quizSnapshot).toBeUndefined();
  });
});
