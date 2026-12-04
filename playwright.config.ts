import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:4050',
    channel: 'chrome',
    headless: true,
  },
  webServer: {
    command: 'node dist/server/index.js',
    url: 'http://127.0.0.1:4050/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
    env: {
      NODE_ENV: 'production',
      PORT: '4050',
      MONGODB_URI: 'mongodb://127.0.0.1:29998/portfopilot_e2e',
      USE_MEMORY_DB_FALLBACK: 'true',
      SIMULATION_SEED: '20260401',
    },
  },
});
