import { describe, expect, it, vi } from 'vitest';
import {
  clearPlayerSession,
  getDeviceId,
  readLastSession,
  savePlayerSession,
} from './playerSession.js';

describe('playerSession', () => {
  it('creates and persists a device id', () => {
    const first = getDeviceId();
    expect(first).toBeTruthy();
    expect(window.localStorage.getItem('quizblitz.deviceId')).toBe(first);
    expect(getDeviceId()).toBe(first);
  });

  it('returns an empty device id when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(getDeviceId()).toBe('');
  });

  it('saves, reads and clears a player session', () => {
    const session = { gameId: 'g1', playerToken: 'secret', nickname: 'Ada' };
    savePlayerSession(session);
    expect(readLastSession()).toEqual(session);

    clearPlayerSession();
    expect(readLastSession()).toBeNull();
    expect(window.localStorage.getItem('quizblitz.player.last')).toBeNull();
  });

  it('rejects incomplete or malformed saved sessions', () => {
    window.localStorage.setItem('quizblitz.player.last', '{not json');
    expect(readLastSession()).toBeNull();

    window.localStorage.setItem('quizblitz.player.last', JSON.stringify({ gameId: 'g1' }));
    expect(readLastSession()).toBeNull();

    window.localStorage.setItem(
      'quizblitz.player.last',
      JSON.stringify({ playerToken: 'token-only' }),
    );
    expect(readLastSession()).toBeNull();
  });

  it('ignores storage failures when saving or clearing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => savePlayerSession({ gameId: 'g', playerToken: 't' })).not.toThrow();
    expect(() => clearPlayerSession()).not.toThrow();
  });
});
