import { describe, expect, it } from 'vitest';
import { AUTH_KEY, clearAuth, getToken, readAuth, writeAuth } from './storage.js';

const auth = { token: 'jwt-token', user: { id: 'u1', email: 'ada@example.com' } };

describe('auth storage', () => {
  it('writes, reads and clears auth', () => {
    writeAuth(auth);
    expect(window.localStorage.getItem(AUTH_KEY)).toBe(JSON.stringify(auth));
    expect(readAuth()).toEqual(auth);
    expect(getToken()).toBe('jwt-token');

    clearAuth();
    expect(readAuth()).toBeNull();
    expect(getToken()).toBeNull();
  });

  it('returns null when nothing is stored', () => {
    expect(readAuth()).toBeNull();
    expect(getToken()).toBeNull();
  });

  it('returns null for malformed or incomplete auth payloads', () => {
    window.localStorage.setItem(AUTH_KEY, '{broken');
    expect(readAuth()).toBeNull();

    window.localStorage.setItem(AUTH_KEY, JSON.stringify({ token: 'only-token' }));
    expect(readAuth()).toBeNull();

    window.localStorage.setItem(AUTH_KEY, JSON.stringify({ user: { id: 'u1' } }));
    expect(readAuth()).toBeNull();
  });

  it('returns null when storage access throws', () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('blocked');
    };
    try {
      expect(readAuth()).toBeNull();
      expect(getToken()).toBeNull();
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});
