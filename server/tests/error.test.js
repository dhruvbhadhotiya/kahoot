import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('request body error handling', () => {
  it('returns 400 JSON for malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Request body is not valid JSON.',
      },
    });
  });

  it('returns 413 JSON for oversized JSON bodies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: `${'a'.repeat(2_300_000)}@example.test`, password: 'x' }));

    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body is too large.',
      },
    });
  });
});
