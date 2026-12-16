import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [{
    command: 'node postman/mocks/auth/default.js',
    url: 'http://127.0.0.1:18081/__mock/health',
    env: { PORT: '18081' },
    reuseExistingServer: false,
  }, {
    command: 'node node_modules/vite/bin/vite.js build --outDir .cache/e2e-dist && node node_modules/vite/bin/vite.js preview --outDir .cache/e2e-dist --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    env: {
      MYSHELF_API_TARGET: 'http://127.0.0.1:18081',
      VITE_AUTH_REFRESH_ENABLED: 'true',
      VITE_AUTH_SERVER_LOGOUT_ENABLED: 'true',
    },
  }],
});
