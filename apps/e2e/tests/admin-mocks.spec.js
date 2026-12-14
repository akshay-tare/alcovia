/**
 * Admin and Mocks Journeys — browser tests
 *
 * Verify that Admin-triggered actions appear in the simulated payment and notification receiver apps.
 */

import { test, expect } from '@playwright/test';

test('admin sign-in screen exposes admin and CRO login workflows', async ({ page }) => {
  await page.goto('http://localhost:5174/');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByLabel('Username')).toBeVisible();
  await page.getByRole('button', { name: 'CRO', exact: true }).click();
  await expect(page.getByLabel('Work email')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send sign-in code' })).toBeVisible();
});

test('mock payments opens the standalone sales page and mock inbox channels', async ({ page }) => {
  await page.goto('http://localhost:5175/');
  await expect(page.getByRole('heading', { name: 'Payments' })).toBeVisible();
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: /Open Razorpay sales page/ }).click();
  const salesPage = await popupPromise;
  await expect(salesPage).toHaveURL(/\/sales$/);
  await expect(salesPage.getByRole('heading', { name: 'Alcovia Launchpad' })).toBeVisible();
  await salesPage.close();

  await page.getByRole('button', { name: 'SMS', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'SMS inbox', exact: true })).toBeVisible();
});
