import crypto from 'node:crypto';

/** Generate a 6-digit PIN (100000–999999). */
export const generatePin = () => String(crypto.randomInt(100000, 1000000));

/** 482913 -> "482 913" for display. */
export const formatPin = (pin) => {
  const value = String(pin || '');
  return value.length === 6 ? `${value.slice(0, 3)} ${value.slice(3)}` : value;
};

/** Random URL-safe token used as the player secret. */
export const generatePlayerToken = () => crypto.randomBytes(32).toString('hex');

/** Store only the hash of a player token. */
export const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

/** Deterministic, non-reversible identifier (IP telemetry). */
export const hashIp = (ip) =>
  crypto
    .createHash('sha256')
    .update(`${ip || 'unknown'}:quizblitz`)
    .digest('hex')
    .slice(0, 32);
