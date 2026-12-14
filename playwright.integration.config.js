/**
 * Playwright Integration Config — Playwright test configuration.
 *
 * Keeping browser targets and lifecycle settings centralized makes local and CI journeys run against the intended services.
 */

import { defineConfig, devices } from '@playwright/test';
import { mocksUrl } from './apps/e2e/integration/urls.js';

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
    baseURL: mocksUrl,
    trace: 'retain-on-failure',
  },
});
