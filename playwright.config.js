/**
 * Playwright Config — Playwright test configuration.
 *
 * Keeping browser targets and lifecycle settings centralized makes local and CI journeys run against the intended services.
 */

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './apps/e2e/tests',
  fullyParallel: true,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    headless: true,
    baseURL: process.env.CLIENT_BASE_URL || 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
});
