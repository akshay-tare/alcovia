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

test('mock payments opens the standalone Razorpay payment page and mock inbox channels', async ({ page }) => {
  await page.goto('http://localhost:5175/');
  await expect(page.getByRole('heading', { name: 'Payments' })).toBeVisible();
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: /Open Razorpay payment page/ }).click();
  const paymentPage = await popupPromise;
  await expect(paymentPage).toHaveURL(/\/razorpay$/);
  await expect(paymentPage.getByRole('heading', { name: 'Alcovia Launchpad' })).toBeVisible();
  await paymentPage.close();

  await page.locator('.mock-nav').getByRole('button', { name: /SMS/ }).click();
  await expect(page.getByRole('heading', { name: 'SMS inbox', exact: true })).toBeVisible();
});

test('mock receiver inboxes fill the viewport and show persisted unread counts and named accounts', async ({
  page,
}) => {
  const labels = {
    email: { channel: 'Email', name: 'Anjali Singh', address: 'anjali.singh@example.com' },
    sms: { channel: 'SMS', name: 'Pooja Khanna', address: '+919614283750' },
    whatsapp: { channel: 'WhatsApp', name: 'Meera Sharma', address: '+919820146735' },
  };
  const unread = { email: true, sms: true, whatsapp: true };
  const messages = Object.fromEntries(
    Object.entries(labels).map(([key, account]) => [
      key,
      [
        {
          _id: `${key}-message-1`,
          accountId: `${key}-account`,
          channel: key,
          from: 'Alcovia Launchpad',
          subject: 'Welcome to Alcovia',
          body: 'Your next step is ready. Continue securely when you are ready.',
          createdAt: new Date().toISOString(),
          isRead: false,
        },
      ],
    ]),
  );

  await page.route('**/api/mock/accounts**', (route) => {
    const channel = new URL(route.request().url()).searchParams.get('channel');
    const account = labels[channel];
    return route.fulfill({
      json: account
        ? [
            {
              _id: `${channel}-account`,
              channel,
              address: account.address,
              displayName: account.name,
              unreadCount: unread[channel] ? 1 : 0,
            },
          ]
        : [],
    });
  });
  await page.route('**/api/mock/inbox/*/read**', async (route) => {
    const url = new URL(route.request().url());
    const channel = url.pathname.split('/')[4];
    const body = route.request().postDataJSON();
    unread[channel] = false;
    for (const message of messages[channel] || [])
      if (!body.messageIds?.length || body.messageIds.includes(message._id)) message.isRead = true;
    await route.fulfill({ json: { updated: 1 } });
  });
  await page.route('**/api/mock/inbox/*?**', (route) => {
    const channel = new URL(route.request().url()).pathname.split('/')[4];
    return route.fulfill({
      json: {
        account: null,
        messages: (messages[channel] || []).map((message) => ({ ...message })),
      },
    });
  });

  await page.goto('http://localhost:5175/');
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const [channel, account] of Object.entries(labels)) {
      unread[channel] = true;
      for (const message of messages[channel]) message.isRead = false;
      const navigation = page
        .locator('.mock-nav > button')
        .filter({ hasText: account.channel })
        .first();
      if (viewport.width > 850) await expect(navigation.locator('i')).toHaveText('1');
      await navigation.click();
      await expect(
        page.getByRole('heading', { name: `${account.channel} inbox`, exact: true }),
      ).toBeVisible();
      // "All accounts" is the intentional default; still ensure the named account is selectable.
      await expect(
        page.locator('.account-bar select option').filter({ hasText: `${account.name} · ${account.address}` }),
      ).toHaveCount(1);

      const viewportHeight = await page.evaluate(() => document.documentElement.clientHeight);
      const foot = await page.locator('.inbox-foot').boundingBox();
      const card = await page.locator('.inbox-card').boundingBox();
      expect(foot.y + foot.height).toBeGreaterThan(viewportHeight - 24);
      expect(card.y + card.height).toBeGreaterThan(viewportHeight - 100);

      if (channel === 'email') await page.locator('.gmail-inbox-row').first().click();
      if (viewport.width > 850) await expect(navigation.locator('i')).toHaveCount(0);
    }
  }
});
