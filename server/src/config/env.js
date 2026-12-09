import dotenv from 'dotenv';
import crypto from 'node:crypto';

dotenv.config();

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBool = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

let jwtSecret = (process.env.JWT_SECRET || '').trim();
if (!jwtSecret || jwtSecret === 'change_me') {
  if (isProduction) {
    throw new Error('JWT_SECRET must be set to a strong value in production.');
  }
  jwtSecret = crypto.randomBytes(32).toString('hex');
  // eslint-disable-next-line no-console
  console.warn('[env] JWT_SECRET missing — using a temporary development secret.');
}

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  nodeEnv,
  isProduction,
  port: toInt(process.env.PORT, 5000),

  mongoUri: (process.env.MONGO_URI || '').trim(),
  mongoDbName: (process.env.MONGO_DB_NAME || 'quizblitz').trim(),
  dbConnectTimeoutMs: toInt(process.env.DB_CONNECT_TIMEOUT_MS, 3000),
  useMemoryDb: toBool(process.env.USE_MEMORY_DB, false),

  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  clientUrls,

  aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
  aiBaseUrl: (process.env.AI_BASE_URL || '').trim().replace(/\/+$/, ''),
  aiApiKey: (process.env.AI_API_KEY || process.env.GEMINI_API_KEY || '').trim(),
  aiModel: process.env.AI_MODEL || 'gemini-3.5-flash-lite',

  cloudinaryUrl: (process.env.CLOUDINARY_URL || '').trim(),

  answerGraceMs: toInt(process.env.ANSWER_GRACE_MS, 500),
  maxPlayersPerGame: toInt(process.env.MAX_PLAYERS_PER_GAME, 300),
  hostDisconnectGraceMs: toInt(process.env.HOST_DISCONNECT_GRACE_MS, 60000),
  questionPreviewMs: toInt(process.env.QUESTION_PREVIEW_MS, 900),
  revealAutoAdvanceMs: toInt(process.env.REVEAL_AUTO_ADVANCE_MS, 5000),

  maxImageMb: toInt(process.env.MAX_IMAGE_MB, 5),
  maxPdfMb: toInt(process.env.MAX_PDF_MB, 10),
};
