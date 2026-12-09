import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let dbMode = 'unknown';
let memoryServer = null;

export const getDbMode = () => dbMode;

const tryConnect = async (uri, mode) => {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: env.dbConnectTimeoutMs,
    dbName: env.mongoDbName,
  });
  dbMode = mode;
  logger.info(`MongoDB connected (${mode})`);
};

const startMemoryDb = async () => {
  logger.warn('No MongoDB reachable — starting an in-memory MongoDB (data resets on restart).');
  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri(env.mongoDbName);
  await mongoose.connect(uri, { dbName: env.mongoDbName });
  dbMode = 'memory';
  logger.info('In-memory MongoDB ready');
};

/**
 * Connection order:
 *   1. USE_MEMORY_DB=true -> memory
 *   2. MONGO_URI (Atlas/remote) -> on failure continue
 *   3. mongodb://127.0.0.1:27017 -> on failure continue
 *   4. memory fallback
 */
export const connectDB = async () => {
  mongoose.set('strictQuery', true);
  // Note: mongoose's global sanitizeFilter is intentionally NOT enabled — it
  // rewrites legitimate operators like $in. Request input is sanitised by
  // express-mongo-sanitize, and all filters are built from validated values.

  if (env.useMemoryDb) {
    await startMemoryDb();
    return dbMode;
  }

  const candidates = [];
  if (env.mongoUri) {
    const isLocal = /mongodb:\/\/(127\.0\.0\.1|localhost)/.test(env.mongoUri);
    candidates.push({ uri: env.mongoUri, mode: isLocal ? 'local' : 'mongo' });
  } else {
    candidates.push({
      uri: `mongodb://127.0.0.1:27017/${env.mongoDbName}`,
      mode: 'local',
    });
  }

  for (const candidate of candidates) {
    try {
      await tryConnect(candidate.uri, candidate.mode);
      return dbMode;
    } catch (error) {
      logger.warn(`MongoDB connection failed (${candidate.mode}): ${error.message}`);
      await mongoose.disconnect().catch(() => {});
    }
  }

  await startMemoryDb();
  return dbMode;
};

export const disconnectDB = async () => {
  await mongoose.disconnect().catch(() => {});
  if (memoryServer) {
    await memoryServer.stop().catch(() => {});
    memoryServer = null;
  }
  dbMode = 'disconnected';
};
