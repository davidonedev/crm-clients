import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './tests/integration/test-url';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: ['tests/integration/global-setup.ts'],
    env: { DATABASE_URL: testDatabaseUrl() },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
