import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3000/api/demo/status',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      STUDY_BUDDY_DEMO_MODE: 'true',
      NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE: 'true',
      ALLOW_DEMO_MODE_IN_PREVIEW: 'true',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
});
