import { NICKNAME_MAX, NICKNAME_MIN } from '../config/constants.js';

// Small, deliberately conservative list. The goal is classroom-safe nicknames,
// not a complete moderation engine.
const PROFANITY = [
  'fuck',
  'shit',
  'bitch',
  'bastard',
  'asshole',
  'dick',
  'cunt',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'faggot',
  'retard',
];

const ALLOWED = /^[A-Za-z0-9 _-]+$/;

export const normalizeNickname = (raw) =>
  String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .replace(/\s+/g, ' ');

export const nicknameKey = (raw) => normalizeNickname(raw).toLowerCase();

const containsProfanity = (value) => {
  const words = value
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  return words.some((word) => PROFANITY.includes(word));
};

/**
 * @returns {string[]} list of human-readable problems (empty when valid)
 */
export const nicknameIssues = (raw) => {
  const value = normalizeNickname(raw);
  const issues = [];

  if (value.length < NICKNAME_MIN || value.length > NICKNAME_MAX) {
    issues.push(`Nickname must be ${NICKNAME_MIN}–${NICKNAME_MAX} characters.`);
  }
  if (value && !ALLOWED.test(value)) {
    issues.push('Use letters, numbers, spaces, hyphens or underscores only.');
  }
  if (containsProfanity(value)) {
    issues.push('That nickname is not classroom-friendly. Pick another.');
  }
  return issues;
};

export const isNicknameValid = (raw) => nicknameIssues(raw).length === 0;

/** Suggest available-looking alternatives, e.g. Aditya -> Aditya2, Aditya_7. */
export const suggestNicknames = (raw, count = 3) => {
  const base = normalizeNickname(raw).replace(/[^A-Za-z0-9_-]/g, '').slice(0, NICKNAME_MAX - 3) || 'Player';
  const suggestions = [];
  for (let i = 0; i < count; i += 1) {
    const suffix = Math.floor(2 + Math.random() * 97);
    suggestions.push(`${base}${suffix}`.slice(0, NICKNAME_MAX));
  }
  return [...new Set(suggestions)];
};
