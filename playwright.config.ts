import { defineConfig, devices } from '@playwright/test';
import { testDatabaseUrl } from './tests/integration/test-url';

const PORT = 3200;
process.env.DATABASE_URL = testDatabaseUrl();

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/integration/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', locale: 'pt-BR' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm start -p ${PORT}`,
    url: `http://localhost:${PORT}/importar`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { NEXT_DIST_DIR: '.next-e2e', DATABASE_URL: testDatabaseUrl() },
  },
});
