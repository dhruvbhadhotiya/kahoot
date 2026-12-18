import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './client.js';
import { readAuth, writeAuth } from './storage.js';

const jsonResponse = (payload, { ok = true, status = 200 } = {}) => ({
  ok,
  status,
  json: vi.fn().mockResolvedValue(payload),
});

const ok = (data) => jsonResponse({ success: true, data });

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('api client', () => {
  it('performs GET requests and unwraps data', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok([{ id: 'q1' }]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('/quizzes')).resolves.toEqual([{ id: 'q1' }]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/quizzes$/);
    expect(init).toMatchObject({
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    expect(init.headers.Authorization).toBeUndefined();
    expect(init.headers['Content-Type']).toBeUndefined();
  });

  it('sends JSON bodies with the auth token when logged in', async () => {
    writeAuth({ token: 'jwt-123', user: { id: 'u1' } });
    const fetchMock = vi.fn().mockResolvedValue(ok({ id: 'q2' }));
    vi.stubGlobal('fetch', fetchMock);

    await api.post('/quizzes', { title: 'New quiz' });
    await api.patch('/quizzes/q2', { title: 'Renamed' });
    await api.put('/quizzes/q2', { title: 'Replaced' });
    await api.delete('/quizzes/q2');

    const [postUrl, postInit] = fetchMock.mock.calls[0];
    expect(postUrl).toMatch(/\/api\/v1\/quizzes$/);
    expect(postInit).toMatchObject({ method: 'POST', body: JSON.stringify({ title: 'New quiz' }) });
    expect(postInit.headers).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer jwt-123',
    });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PATCH' });
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: 'PUT' });
    expect(fetchMock.mock.calls[3][1]).toMatchObject({ method: 'DELETE', body: undefined });
  });

  it('uploads FormData without forcing a JSON content type', async () => {
    writeAuth({ token: 'jwt-123', user: { id: 'u1' } });
    const fetchMock = vi.fn().mockResolvedValue(ok({ url: '/uploads/a.png' }));
    vi.stubGlobal('fetch', fetchMock);

    const formData = new FormData();
    formData.append('file', new File(['hello'], 'a.txt', { type: 'text/plain' }));

    await expect(api.upload('/uploads/image', formData)).resolves.toEqual({
      url: '/uploads/a.png',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/uploads\/image$/);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(formData);
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer jwt-123');
  });

  it('throws ApiError with server details on failure responses', async () => {
    const details = [{ field: 'title', message: 'Title is required' }];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details },
          },
          { ok: false, status: 422 },
        ),
      ),
    );

    await expect(api.post('/quizzes', {})).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Invalid input',
      code: 'VALIDATION_ERROR',
      status: 422,
      details,
    });
  });

  it('throws when a 200 response reports success: false', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ success: false, error: { code: 'NOPE', message: 'Nope' } }),
      ),
    );
    await expect(api.get('/quizzes')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NOPE',
      status: 200,
    });
  });

  it('falls back to a generic message for non-JSON error responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: vi.fn().mockRejectedValue(new SyntaxError('Unexpected token <')),
      }),
    );

    await expect(api.get('/quizzes')).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Request failed (502).',
      code: 'REQUEST_FAILED',
      status: 502,
    });
  });

  it('clears auth and emits unauthorized on protected 401 responses', async () => {
    writeAuth({ token: 'expired', user: { id: 'u1' } });
    const listener = vi.fn();
    window.addEventListener('quizblitz:unauthorized', listener);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          { success: false, error: { code: 'UNAUTHENTICATED', message: 'Session expired' } },
          { ok: false, status: 401 },
        ),
      ),
    );

    const promise = api.get('/quizzes');
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    window.removeEventListener('quizblitz:unauthorized', listener);

    expect(readAuth()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not emit unauthorized for failed login or registration attempts', async () => {
    writeAuth({ token: 'existing', user: { id: 'u1' } });
    const listener = vi.fn();
    window.addEventListener('quizblitz:unauthorized', listener);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Wrong password' } },
          { ok: false, status: 401 },
        ),
      ),
    );

    await expect(api.post('/auth/login', { email: 'a@b.c', password: 'x' })).rejects.toThrow(
      'Wrong password',
    );
    window.removeEventListener('quizblitz:unauthorized', listener);

    expect(readAuth()).toEqual({ token: 'existing', user: { id: 'u1' } });
    expect(listener).not.toHaveBeenCalled();
  });

  it('wraps network failures in a NETWORK_ERROR ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(api.get('/quizzes')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_ERROR',
      status: 0,
      message: 'Cannot reach the QuizBlitz server. Is it running?',
    });
  });

  it('rethrows abort errors untouched', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortError));

    const controller = new AbortController();
    await expect(api.get('/quizzes', { signal: controller.signal })).rejects.toBe(abortError);
  });
});
