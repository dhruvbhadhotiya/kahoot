import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB, getDbMode } from './config/db.js';
import { seed } from '../scripts/seed.js';
import { cleanupStaleGames } from './services/game.service.js';
import { initSocket } from './realtime/index.js';
import { logger } from './utils/logger.js';

const bootstrap = async () => {
  const mode = await connectDB();

  await cleanupStaleGames();

  if (mode === 'memory') {
    logger.info('Seeding demo accounts for the in-memory database...');
    await seed({ quiet: true });
  }

  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    logger.info(`QuizBlitz API listening on http://localhost:${env.port} (db: ${getDbMode()})`);
  });

  const shutdown = (signal) => {
    logger.info(`${signal} received — shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  process.exit(1);
});

bootstrap().catch((error) => {
  logger.error('Failed to start server:', error);
  process.exit(1);
});
