import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './apps/e2e/integration',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  globalSetup: './apps/e2e/integration/global-setup.js',
  globalTeardown: './apps/e2e/integration/global-teardown.js',
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    ...devices['Desktop Chrome'],
    headless: true,
    baseURL: 'http://localhost:5275',
    trace: 'retain-on-failure',
  },
});
