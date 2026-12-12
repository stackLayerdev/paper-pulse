import { defineConfig, devices } from '@playwright/test';

const TEST_ENCRYPTION_KEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /phase[2-8].*\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node tests/e2e/helpers/mock-gemini-server.mjs',
      url: 'http://127.0.0.1:4010/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'pnpm next dev -p 3001',
      url: 'http://localhost:3001/api/health',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        NEXT_PUBLIC_USE_FIREBASE_EMULATOR: 'true',
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'paperpilot-emulator',
        NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
        NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'localhost',
        NEXT_PUBLIC_FIREBASE_APP_ID: '1:123456:web:abcdef',
        FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
        FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
        GEMINI_API_BASE_URL: 'http://127.0.0.1:4010',
        GOOGLE_OAUTH_CLIENT_ID: 'mock-google-client-id',
        GOOGLE_OAUTH_CLIENT_SECRET: 'mock-google-client-secret',
        GOOGLE_OAUTH_REDIRECT_URI: 'http://localhost:3001/api/google/drive/callback',
        GOOGLE_OAUTH_AUTH_URL: 'http://127.0.0.1:4010/o/oauth2/v2/auth',
        GOOGLE_OAUTH_TOKEN_URL: 'http://127.0.0.1:4010/oauth2/token',
        GOOGLE_OAUTH_REVOKE_URL: 'http://127.0.0.1:4010/oauth2/revoke',
        GOOGLE_DRIVE_API_URL: 'http://127.0.0.1:4010',
        SECRETS_ENCRYPTION_KEY: TEST_ENCRYPTION_KEY,
        CRON_SECRET: 'test-cron-secret-0123456789abcdef',
        INTERNAL_SIGNING_SECRET: 'test-internal-secret-0123456789abcdef',
        FEATURE_BOT_BUILDER: 'false',
        NEXT_PUBLIC_FEATURE_BOT_BUILDER: 'false',
      },
    },
  ],
});
