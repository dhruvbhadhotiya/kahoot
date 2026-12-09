export const ROLES = Object.freeze({
  HOST: 'HOST',
  ADMIN: 'ADMIN',
});

export const VISIBILITY = Object.freeze({
  PRIVATE: 'PRIVATE',
  PUBLIC: 'PUBLIC',
});

export const QUESTION_TYPES = Object.freeze([
  'MCQ',
  'MULTI',
  'TRUE_FALSE',
  'TYPE_ANSWER',
  'POLL',
  'SLIDER',
]);

export const DIFFICULTIES = Object.freeze(['EASY', 'MEDIUM', 'HARD']);

export const BLOOM_TAGS = Object.freeze([
  'Remember',
  'Understand',
  'Apply',
  'Analyze',
  'Evaluate',
  'Create',
]);

export const GAME_STATUS = Object.freeze({
  LOBBY: 'LOBBY',
  LIVE: 'LIVE',
  ENDED: 'ENDED',
});

export const GAME_PHASES = Object.freeze([
  'LOBBY',
  'QUESTION',
  'REVEAL',
  'LEADERBOARD',
  'PODIUM',
  'ENDED',
]);

export const TEAM_PRESETS = Object.freeze([
  { id: 'red', name: 'Red', color: '#E21B3C' },
  { id: 'blue', name: 'Blue', color: '#1368CE' },
  { id: 'yellow', name: 'Yellow', color: '#D89E00' },
  { id: 'green', name: 'Green', color: '#26890C' },
]);

export const ANSWER_COLORS = Object.freeze(['red', 'blue', 'yellow', 'green']);

export const PIN_LENGTH = 6;
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 15;
export const QUESTION_MIN = 1;
export const QUESTION_MAX = 100;
export const TIME_LIMIT_MIN = 5;
export const TIME_LIMIT_MAX = 120;
