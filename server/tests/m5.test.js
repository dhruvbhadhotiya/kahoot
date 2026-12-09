import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { AiJob } from '../src/models/aijob.model.js';
import { Game } from '../src/models/game.model.js';
import { Player } from '../src/models/player.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { User } from '../src/models/user.model.js';
import { flushGameWrites } from '../src/realtime/persistence.js';
import * as registry from '../src/realtime/registry.js';

const mcq = {
  type: 'MCQ',
  text: 'Report question?',
  timeLimitSec: 20,
  pointsMultiplier: 1,
  options: [
    { id: 'a', text: 'Right', isCorrect: true },
    { id: 'b', text: 'Wrong', isCorrect: false },
  ],
};

async function registerUser(email, name = 'Test Host') {
  const response = await request(app)
    .post('/api/v1/auth/register')
    .send({ name, email, password: 'Passw0rd!' })
    .expect(201);
  return {
    token: response.body.data.token,
    auth: `Bearer ${response.body.data.token}`,
    user: response.body.data.user,
  };
}

async function createQuiz(auth, overrides = {}) {
  const response = await request(app)
    .post('/api/v1/quizzes')
    .set('Authorization', auth)
    .send({
      title: `M5 quiz ${Date.now()}`,
      subject: 'Testing',
      visibility: 'PRIVATE',
      questions: [mcq],
      ...overrides,
    })
    .expect(201);
  return response.body.data.quiz;
}

async function createGame(auth, quizId) {
  const response = await request(app)
    .post('/api/v1/games')
    .set('Authorization', auth)
    .send({ quizId })
    .expect(201);
  return response.body.data;
}

let host1;
let host2;
let admin;

beforeAll(async () => {
  await connectDB();
  await Promise.all([
    User.deleteMany({}),
    Quiz.deleteMany({}),
    Game.deleteMany({}),
    Player.deleteMany({}),
    AiJob.deleteMany({}),
  ]);
  host1 = await registerUser('m5.host1@example.com', 'Host One');
  host2 = await registerUser('m5.host2@example.com', 'Host Two');
  admin = await registerUser('m5.admin@example.com', 'Admin User');
  await User.updateOne({ email: 'm5.admin@example.com' }, { role: 'ADMIN' });
});

beforeEach(async () => {
  await Promise.all([Quiz.deleteMany({}), Game.deleteMany({}), Player.deleteMany({})]);
  registry.clear();
});

afterAll(async () => {
  await Promise.all([
    User.deleteMany({}),
    Quiz.deleteMany({}),
    Game.deleteMany({}),
    Player.deleteMany({}),
    AiJob.deleteMany({}),
  ]);
  registry.clear();
  await disconnectDB();
});

describe('AI generation (mock provider)', () => {
  it('generates validated drafts without saving a quiz', async () => {
    const response = await request(app)
      .post('/api/v1/ai/generate')
      .set('Authorization', host1.auth)
      .send({
        topic: 'Photosynthesis',
        count: 3,
        types: ['MCQ', 'TRUE_FALSE', 'POLL'],
        difficulty: 'EASY',
      })
      .expect(201);

    expect(response.body.data.provider).toBe('mock');
    expect(response.body.data.questions).toHaveLength(3);
    const types = response.body.data.questions.map((question) => question.type);
    expect(new Set(types)).toEqual(new Set(['MCQ', 'TRUE_FALSE', 'POLL']));
    expect(response.body.data.questions.every((question) => question.text.length > 0)).toBe(true);

    const quizCount = await Quiz.countDocuments({});
    expect(quizCount).toBe(0);

    const job = await request(app)
      .get(`/api/v1/ai/jobs/${response.body.data.aiJobId}`)
      .set('Authorization', host1.auth)
      .expect(200);
    expect(job.body.data.job.draftQuestions).toHaveLength(3);
  });

  it('regenerates a single draft', async () => {
    const response = await request(app)
      .post('/api/v1/ai/regenerate')
      .set('Authorization', host1.auth)
      .send({
        question: { type: 'MCQ', text: 'Old question' },
        type: 'MCQ',
        difficulty: 'MEDIUM',
      })
      .expect(200);
    expect(response.body.data.question.type).toBe('MCQ');
    expect(response.body.data.question.text.length).toBeGreaterThan(0);
  });

  it('validates the request and blocks admins', async () => {
    await request(app)
      .post('/api/v1/ai/generate')
      .set('Authorization', host1.auth)
      .send({ topic: 'X', count: 0, types: ['MCQ'] })
      .expect(400);

    await request(app)
      .post('/api/v1/ai/generate')
      .set('Authorization', host1.auth)
      .send({ count: 3, types: ['MCQ'] })
      .expect(400);

    await request(app)
      .post('/api/v1/ai/generate')
      .set('Authorization', admin.auth)
      .send({ topic: 'X', count: 3, types: ['MCQ'] })
      .expect(403);
  });

  it('rejects a non-PDF upload', async () => {
    await request(app)
      .post('/api/v1/ai/generate')
      .set('Authorization', host1.auth)
      .field('topic', 'Test')
      .field('count', '2')
      .field('types', JSON.stringify(['MCQ']))
      .attach('pdf', Buffer.from('not a pdf'), {
        filename: 'fake.txt',
        contentType: 'text/plain',
      })
      .expect(400);
  });
});

describe('reports', () => {
  it('builds JSON + CSV from the played snapshot and enforces ownership', async () => {
    const quiz = await createQuiz(host1.auth);
    const game = await createGame(host1.auth, quiz.id);

    const joinedOne = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Aditya' })
      .expect(201);
    const joinedTwo = await request(app)
      .post(`/api/v1/games/${game.pin}/join`)
      .send({ nickname: 'Meera' })
      .expect(201);

    const live = registry.getById(game.gameId);
    live.start();
    live.submitAnswer(
      joinedOne.body.data.playerId,
      { optionIds: ['a'] },
      { receivedAt: live.releasedAt + 1000 },
    );
    live.submitAnswer(
      joinedTwo.body.data.playerId,
      { optionIds: ['b'] },
      { receivedAt: live.releasedAt + 1000 },
    );
    expect(live.phase).toBe('REVEAL');
    live.next();
    await flushGameWrites(game.gameId);

    const report = await request(app)
      .get(`/api/v1/games/${game.gameId}/report`)
      .set('Authorization', host1.auth)
      .expect(200);

    expect(report.body.data.summary.players).toBe(2);
    expect(report.body.data.summary.questions).toBe(1);
    expect(report.body.data.players[0].nickname).toBe('Aditya');
    expect(report.body.data.players[0].score).toBe(975);
    expect(report.body.data.hardest).toHaveLength(1);
    expect(report.body.data.hardest[0].accuracy).toBeCloseTo(0.5);

    const csv = await request(app)
      .get(`/api/v1/games/${game.gameId}/report.csv`)
      .set('Authorization', host1.auth)
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('Aditya');
    expect(csv.text).toContain('Meera');

    await request(app)
      .get(`/api/v1/games/${game.gameId}/report`)
      .set('Authorization', host2.auth)
      .expect(403);
  });

  it('refuses a report before the podium', async () => {
    const quiz = await createQuiz(host1.auth);
    const game = await createGame(host1.auth, quiz.id);

    const response = await request(app)
      .get(`/api/v1/games/${game.gameId}/report`)
      .set('Authorization', host1.auth)
      .expect(409);
    expect(response.body.error.code).toBe('GAME_NOT_FINISHED');
  });
});

describe('admin', () => {
  it('returns platform metrics and blocks non-admins', async () => {
    const metrics = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', admin.auth)
      .expect(200);
    expect(metrics.body.data.totalUsers).toBeGreaterThanOrEqual(3);
    expect(metrics.body.data.liveGames).toBe(0);

    await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', host1.auth)
      .expect(403);
  });

  it('lists users and protects self / last-admin operations', async () => {
    const users = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', admin.auth)
      .expect(200);
    expect(users.body.data.total).toBeGreaterThanOrEqual(3);

    await request(app)
      .patch(`/api/v1/admin/users/${admin.user.id}`)
      .set('Authorization', admin.auth)
      .send({ isActive: false })
      .expect(400);

    const demote = await request(app)
      .patch(`/api/v1/admin/users/${admin.user.id}`)
      .set('Authorization', admin.auth)
      .send({ role: 'HOST' })
      .expect(409);
    expect(demote.body.error.code).toBe('LAST_ADMIN');
  });

  it('moderates public quizzes', async () => {
    const publicQuiz = await createQuiz(host2.auth, {
      title: 'Public moderation target',
      visibility: 'PUBLIC',
    });

    const list = await request(app)
      .get('/api/v1/admin/quizzes?visibility=PUBLIC')
      .set('Authorization', admin.auth)
      .expect(200);
    expect(list.body.data.total).toBe(1);

    await request(app)
      .patch(`/api/v1/admin/quizzes/${publicQuiz.id}`)
      .set('Authorization', admin.auth)
      .send({ visibility: 'PRIVATE' })
      .expect(200);

    const after = await request(app)
      .get('/api/v1/admin/quizzes?visibility=PUBLIC')
      .set('Authorization', admin.auth)
      .expect(200);
    expect(after.body.data.total).toBe(0);

    await request(app)
      .delete(`/api/v1/admin/quizzes/${publicQuiz.id}`)
      .set('Authorization', admin.auth)
      .expect(200);
  });

  it('deactivates a host and blocks their login', async () => {
    const host = await registerUser('m5.deactivate@example.com', 'Deactivate Me');

    await request(app)
      .patch(`/api/v1/admin/users/${host.user.id}`)
      .set('Authorization', admin.auth)
      .send({ isActive: false })
      .expect(200);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'm5.deactivate@example.com', password: 'Passw0rd!' })
      .expect(403);
    expect(login.body.error.code).toBe('ACCOUNT_DISABLED');
  });
});
