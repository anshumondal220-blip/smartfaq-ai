import { defineConfig } from '@playwright/test';

const PORT = 4100;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const E2E_PASSWORD = 'e2e-admin-password-123';
const E2E_JWT_SECRET = 'e2e-jwt-secret-that-is-long-enough-0123456789';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge',
    headless: true,
    viewport: { width: 1366, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run start -w server',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(PORT),
      ADMIN_PASSWORD: E2E_PASSWORD,
      JWT_SECRET: E2E_JWT_SECRET,
      DATA_FILE: './data/e2e-db.json',
      CLIENT_DIST: '../client/dist',
      RATE_LIMIT_ENABLED: 'false',
      GEMINI_API_KEY: '',
    },
  },
});
