import { defineConfig } from 'vitest/config';

// API tests: the real Express app and a real MySQL test database (see test/api/testDb.ts).
// Files run one after another: they share the database.
export default defineConfig({
  test: {
    include: ['test/api/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['test/api/globalSetup.ts'],
    setupFiles: ['test/api/setupEnv.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 120000,
  },
});
