import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import healthRoutes from './routes/health.routes.js';
import quizRoutes from './routes/quiz.routes.js';
import libraryRoutes from './routes/library.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import gameRoutes from './routes/game.routes.js';
import aiRoutes from './routes/ai.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { errorHandler } from './middlewares/error.js';
import { notFound } from './middlewares/notFound.js';
import { AppError } from './utils/AppError.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(currentDir, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const app = express();

if (env.isProduction) {
  app.set('trust proxy', 1);
}
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

const PRIVATE_LAN_ORIGIN =
  /^https?:\/\/(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/;

const allowOrigin = (origin) => {
  if (!origin) return true; // curl, server-to-server, same-origin
  const normalized = origin.replace(/\/+$/, '');
  if (env.clientUrls.includes(normalized)) return true;
  if (env.nodeEnv !== 'production') {
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized);
    if (isLocalhost || PRIVATE_LAN_ORIGIN.test(normalized)) return true;
  }
  return false;
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (allowOrigin(origin)) return callback(null, true);
      return callback(new AppError(403, 'CORS_BLOCKED', 'This origin is not allowed.'));
    },
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  }),
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(mongoSanitize({ replaceWith: '_' }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', fallthrough: true }));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    data: {
      name: 'QuizBlitz API',
      version: 'v1',
      health: '/api/v1/health',
    },
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/quizzes', quizRoutes);
app.use('/api/v1/library', libraryRoutes);
app.use('/api/v1/uploads', uploadRoutes);
app.use('/api/v1/games', gameRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1', healthRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
