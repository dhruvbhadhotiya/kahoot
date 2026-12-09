import { clearAuth, getToken } from './storage.js';

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { code = 'REQUEST_FAILED', status = 0, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const buildUrl = (path) => `${BASE_URL}/api/v1${path}`;

async function request(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  let response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(isFormData || body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the QuizBlitz server. Is it running?', {
      code: 'NETWORK_ERROR',
    });
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // non-JSON response (proxy error page, etc.)
  }

  if (!response.ok || payload?.success === false) {
    const apiError = new ApiError(payload?.error?.message || `Request failed (${response.status}).`, {
      code: payload?.error?.code || 'REQUEST_FAILED',
      status: response.status,
      details: payload?.error?.details,
    });

    if (
      response.status === 401 &&
      !path.startsWith('/auth/login') &&
      !path.startsWith('/auth/register')
    ) {
      clearAuth();
      window.dispatchEvent(new Event('quizblitz:unauthorized'));
    }

    throw apiError;
  }

  return payload?.data;
}

export const api = {
  get: (path, options) => request(path, options),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  upload: (path, formData, options) =>
    request(path, { ...options, method: 'POST', body: formData }),
};
