import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/user.model.js';

const VALID_USER = {
  name: 'Test Host',
  email: 'test.host@example.com',
  password: 'Passw0rd!',
};

beforeAll(async () => {
  await connectDB();
});

beforeEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await User.deleteMany({});
  await disconnectDB();
});

describe('GET /api/v1/health', () => {
  it('reports the active database mode', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.db).toBe('memory');
  });
});

describe('POST /api/v1/auth/register', () => {
  it('creates a host and returns a token without the password hash', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send(VALID_USER)
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(typeof response.body.data.token).toBe('string');
    expect(response.body.data.user).toMatchObject({
      name: VALID_USER.name,
      email: VALID_USER.email,
      role: 'HOST',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.user.id).toBeTruthy();
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/v1/auth/register').send(VALID_USER).expect(201);

    const response = await request(app)
      .post('/api/v1/auth/register')
      .send(VALID_USER)
      .expect(409);

    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates weak input and returns field details', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(3);
    expect(response.body.error.details.map((item) => item.field)).toEqual(
      expect.arrayContaining(['name', 'email', 'password']),
    );
  });

  it('never allows a caller to self-assign ADMIN', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ ...VALID_USER, role: 'ADMIN' })
      .expect(400);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with the right password', async () => {
    await request(app).post('/api/v1/auth/register').send(VALID_USER).expect(201);

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: VALID_USER.email, password: VALID_USER.password })
      .expect(200);

    expect(response.body.data.user.email).toBe(VALID_USER.email);
    expect(typeof response.body.data.token).toBe('string');
  });

  it('rejects the wrong password with 401', async () => {
    await request(app).post('/api/v1/auth/register').send(VALID_USER).expect(201);

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: VALID_USER.email, password: 'WrongPass1' })
      .expect(401);

    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects a disabled account with 403', async () => {
    await request(app).post('/api/v1/auth/register').send(VALID_USER).expect(201);
    await User.updateOne({ email: VALID_USER.email }, { isActive: false });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: VALID_USER.email, password: VALID_USER.password })
      .expect(403);

    expect(response.body.error.code).toBe('ACCOUNT_DISABLED');
  });
});

describe('GET /api/v1/auth/me', () => {
  it('returns the signed-in user', async () => {
    const register = await request(app)
      .post('/api/v1/auth/register')
      .send(VALID_USER)
      .expect(201);

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${register.body.data.token}`)
      .expect(200);

    expect(response.body.data.user.email).toBe(VALID_USER.email);
  });

  it('returns 401 without a token', async () => {
    const response = await request(app).get('/api/v1/auth/me').expect(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 401 for a malformed token', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);

    expect(response.body.error.code).toBe('TOKEN_INVALID');
  });
});
