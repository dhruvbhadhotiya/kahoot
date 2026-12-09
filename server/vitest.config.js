import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: 'test',
      USE_MEMORY_DB: 'true',
      JWT_SECRET: 'test-secret-quizblitz',
      ANSWER_GRACE_MS: '500',
      MAX_PLAYERS_PER_GAME: '300',
    },
  },
});
