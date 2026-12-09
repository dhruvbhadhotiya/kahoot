import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Game } from '../src/models/game.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { User } from '../src/models/user.model.js';

const uploadsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'uploads',
);

const validQuestions = [
  {
    type: 'MCQ',
    text: 'What is a deadlock?',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'A waiting cycle', isCorrect: true },
      { id: 'b', text: 'A cache miss', isCorrect: false },
      { id: 'c', text: 'A page fault', isCorrect: false },
    ],
  },
  {
    type: 'MULTI',
    text: 'Which conditions are needed?',
    timeLimitSec: 30,
    pointsMultiplier: 2,
    options: [
      { id: 'a', text: 'Mutual exclusion', isCorrect: true },
      { id: 'b', text: 'Circular wait', isCorrect: true },
      { id: 'c', text: 'Preemption', isCorrect: false },
    ],
  },
  {
    type: 'TRUE_FALSE',
    text: 'Resource ordering can prevent deadlocks.',
    timeLimitSec: 15,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'True', isCorrect: true },
      { id: 'b', text: 'False', isCorrect: false },
    ],
  },
  {
    type: 'TYPE_ANSWER',
    text: 'Name the permanent waiting state.',
    timeLimitSec: 25,
    pointsMultiplier: 1,
    acceptedAnswers: ['deadlock', 'dead lock'],
  },
  {
    type: 'POLL',
    text: 'What should we revise next?',
    timeLimitSec: 10,
    pointsMultiplier: 0,
    options: [
      { id: 'a', text: 'Scheduling', isCorrect: false },
      { id: 'b', text: 'Memory', isCorrect: false },
    ],
  },
  {
    type: 'SLIDER',
    text: 'What percentage of CPU time is wasted?',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    slider: { min: 0, max: 100, step: 1, correctValue: 50, tolerance: 5, unit: '%' },
  },
];

const quizPayload = (overrides = {}) => ({
  title: 'Deadlocks and resources',
  description: 'A quiz used by the test suite.',
  subject: 'Computer Science',
  visibility: 'PRIVATE',
  questions: validQuestions,
  ...overrides,
});

async function registerUser(email) {
  const response = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Test Host', email, password: 'Passw0rd!' })
    .expect(201);
  return {
    token: response.body.data.token,
    auth: `Bearer ${response.body.data.token}`,
    user: response.body.data.user,
  };
}

async function createQuiz(auth, overrides) {
  const response = await request(app)
    .post('/api/v1/quizzes')
    .set('Authorization', auth)
    .send(quizPayload(overrides))
    .expect(201);
  return response.body.data.quiz;
}

let host1;
let host2;
let admin;

beforeAll(async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Quiz.deleteMany({}), Game.deleteMany({})]);
  host1 = await registerUser('quiz.host1@example.com');
  host2 = await registerUser('quiz.host2@example.com');
  admin = await registerUser('quiz.admin@example.com');
  await User.updateOne({ email: 'quiz.admin@example.com' }, { role: 'ADMIN' });
});

beforeEach(async () => {
  await Promise.all([Quiz.deleteMany({}), Game.deleteMany({})]);
});

afterAll(async () => {
  await Promise.all([User.deleteMany({}), Quiz.deleteMany({}), Game.deleteMany({})]);
  await disconnectDB();
});

describe('quiz CRUD', () => {
  it('creates a quiz with every question type and normalises order', async () => {
    const quiz = await createQuiz(host1.auth);

    expect(quiz.title).toBe('Deadlocks and resources');
    expect(quiz.questions).toHaveLength(6);
    expect(quiz.questions.map((question) => question.order)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(quiz.questions[5].slider).toMatchObject({ correctValue: 50, tolerance: 5 });
    expect(quiz.ownerId).toBe(host1.user.id);
  });

  it('rejects an MCQ with two correct options', async () => {
    const broken = quizPayload({
      questions: [
        {
          type: 'MCQ',
          text: 'Broken',
          timeLimitSec: 20,
          pointsMultiplier: 1,
          options: [
            { id: 'a', text: 'One', isCorrect: true },
            { id: 'b', text: 'Two', isCorrect: true },
          ],
        },
      ],
    });

    const response = await request(app)
      .post('/api/v1/quizzes')
      .set('Authorization', host1.auth)
      .send(broken)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a TYPE_ANSWER question without accepted answers', async () => {
    const broken = quizPayload({
      questions: [
        {
          type: 'TYPE_ANSWER',
          text: 'Missing answers',
          timeLimitSec: 20,
          pointsMultiplier: 1,
          acceptedAnswers: [],
        },
      ],
    });

    await request(app)
      .post('/api/v1/quizzes')
      .set('Authorization', host1.auth)
      .send(broken)
      .expect(400);
  });

  it('lists, searches and updates an owned quiz', async () => {
    const quiz = await createQuiz(host1.auth);

    const list = await request(app)
      .get('/api/v1/quizzes?search=deadlock')
      .set('Authorization', host1.auth)
      .expect(200);
    expect(list.body.data.total).toBe(1);

    const updated = await request(app)
      .patch(`/api/v1/quizzes/${quiz.id}`)
      .set('Authorization', host1.auth)
      .send({ title: 'Updated title', visibility: 'PUBLIC' })
      .expect(200);
    expect(updated.body.data.quiz.title).toBe('Updated title');
    expect(updated.body.data.quiz.visibility).toBe('PUBLIC');
  });

  it('forbids another host from reading or editing a private quiz', async () => {
    const quiz = await createQuiz(host1.auth);

    await request(app)
      .get(`/api/v1/quizzes/${quiz.id}`)
      .set('Authorization', host2.auth)
      .expect(403);

    await request(app)
      .patch(`/api/v1/quizzes/${quiz.id}`)
      .set('Authorization', host2.auth)
      .send({ title: 'Hijacked' })
      .expect(403);
  });

  it('does not allow admins to create quizzes', async () => {
    await request(app)
      .post('/api/v1/quizzes')
      .set('Authorization', admin.auth)
      .send(quizPayload())
      .expect(403);
  });

  it('refuses to delete a quiz used by an active game', async () => {
    const quiz = await createQuiz(host1.auth);

    await Game.create({
      quizId: quiz.id,
      hostId: host1.user.id,
      pin: '482913',
      activePin: '482913',
      status: 'LOBBY',
      phase: 'LOBBY',
      quizTitle: quiz.title,
      quizSnapshot: validQuestions,
    });

    const response = await request(app)
      .delete(`/api/v1/quizzes/${quiz.id}`)
      .set('Authorization', host1.auth)
      .expect(409);

    expect(response.body.error.code).toBe('GAME_IN_PROGRESS');
  });
});

describe('public library', () => {
  it('lists only public quizzes with owner names and subjects', async () => {
    const privateQuiz = await createQuiz(host1.auth);
    const publicQuiz = await createQuiz(host1.auth, {
      title: 'Public capitals',
      subject: 'Geography',
      visibility: 'PUBLIC',
    });

    const list = await request(app)
      .get('/api/v1/library')
      .set('Authorization', host2.auth)
      .expect(200);

    expect(list.body.data.total).toBe(1);
    expect(list.body.data.items[0].id).toBe(publicQuiz.id);
    expect(list.body.data.items[0].ownerId.name).toBe('Test Host');
    expect(list.body.data.items[0].id).not.toBe(privateQuiz.id);

    const subjects = await request(app)
      .get('/api/v1/library/subjects')
      .set('Authorization', host2.auth)
      .expect(200);
    expect(subjects.body.data.subjects).toContain('Geography');
  });

  it('lets a host copy a public quiz but not a private one', async () => {
    const publicQuiz = await createQuiz(host1.auth, {
      title: 'Public capitals',
      visibility: 'PUBLIC',
    });
    const privateQuiz = await createQuiz(host1.auth, { title: 'Private notes' });

    const copy = await request(app)
      .post(`/api/v1/quizzes/${publicQuiz.id}/duplicate`)
      .set('Authorization', host2.auth)
      .expect(201);

    expect(copy.body.data.quiz.ownerId).toBe(host2.user.id);
    expect(copy.body.data.quiz.title).toContain('(copy)');
    expect(copy.body.data.quiz.visibility).toBe('PRIVATE');

    await request(app)
      .post(`/api/v1/quizzes/${privateQuiz.id}/duplicate`)
      .set('Authorization', host2.auth)
      .expect(403);
  });
});

describe('uploads', () => {
  it('accepts a png and rejects a text file', async () => {
    const before = new Set(fs.readdirSync(uploadsDir));
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z6u8AAAAASUVORK5CYII=',
      'base64',
    );

    const response = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', host1.auth)
      .attach('file', png, { filename: 'pixel.png', contentType: 'image/png' })
      .expect(201);

    expect(response.body.data.url).toMatch(/\/uploads\/.+\.png$/);

    const after = fs.readdirSync(uploadsDir);
    after
      .filter((file) => !before.has(file))
      .forEach((file) => fs.unlinkSync(path.join(uploadsDir, file)));

    const rejected = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', host1.auth)
      .attach('file', Buffer.from('not an image'), {
        filename: 'bad.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    expect(rejected.body.error.code).toBe('INVALID_FILE_TYPE');
  });
});
