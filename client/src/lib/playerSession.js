const LAST_KEY = 'quizblitz.player.last';
const DEVICE_KEY = 'quizblitz.deviceId';

export function getDeviceId() {
  try {
    let value = window.localStorage.getItem(DEVICE_KEY);
    if (!value) {
      value =
        globalThis.crypto?.randomUUID?.() ||
        `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_KEY, value);
    }
    return value;
  } catch {
    return '';
  }
}

export function savePlayerSession(session) {
  try {
    window.localStorage.setItem(LAST_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable in private mode; the socket still works for this tab.
  }
}

export function readLastSession() {
  try {
    const raw = window.localStorage.getItem(LAST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.gameId || !parsed?.playerToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPlayerSession() {
  try {
    window.localStorage.removeItem(LAST_KEY);
  } catch {
    // ignore
  }
}
