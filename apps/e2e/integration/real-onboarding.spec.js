/**
 * Real Onboarding Journey — integration tests
 *
 * Follow payment through recipient verification and app access to protect the multi-step workflow across real services.
 */

import { test, expect } from '@playwright/test';
import { apiUrl, clientUrl } from './urls.js';

test('mock checkout delivers a secure onboarding link and real OTP through to parent web app', async ({
  page,
}) => {
  const parentName = `API Test Parent ${Date.now()}`;
  const email = `api-test-${Date.now()}@example.test`;
  const parentPhone = `+91${`9${Date.now().toString().slice(-9)}`}`;
  const studentPhone = `+91${`8${Date.now().toString().slice(-9)}`}`;

  await page.goto('/razorpay');
  const fields = page.locator('.pay-card input');
  await fields.nth(0).fill(parentName);
  await fields.nth(1).fill(email);
  await fields.nth(2).fill(parentPhone.slice(3));
  await fields.nth(3).fill('Pune');
  await page.getByRole('button', { name: 'Pay ₹25,000.00', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose a payment method' })).toBeVisible();
  await page.getByRole('button', { name: 'Simulate success' }).click();
  await expect(page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
  await expect(page.getByText('Parent onboarding link sent')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  const inbox = await page.context().newPage();
  await inbox.goto('/');
  await inbox.getByRole('button', { name: 'SMS', exact: true }).click();
  // All accounts is the default receiver view; scope this journey to the
  // account created by this checkout so seeded messages cannot match its link.
  await inbox.locator('.account-bar select').selectOption(parentPhone);
  const secureLink = inbox.getByRole('link', { name: 'Continue securely' });
  await expect(secureLink).toBeVisible();
  const onboardingUrl = await secureLink.getAttribute('href');
  const parsedOnboardingUrl = new URL(onboardingUrl);
  expect(parsedOnboardingUrl.origin).toBe(new URL(clientUrl).origin);
  expect(parsedOnboardingUrl.pathname).toBe('/parent-onboarding/');
  expect(parsedOnboardingUrl.searchParams.get('token')).toBeTruthy();

  const client = await page.context().newPage();
  await client.goto(onboardingUrl);
  await expect(client.getByRole('heading', { name: 'Verify your mobile' })).toBeVisible();
  // The receiver app is a separate live inbox, so refresh it after the OTP dispatch.
  await inbox.getByRole('button', { name: 'Refresh' }).click();
  const otpMessage = inbox.getByText(/Your Alcovia sign-in code is \d{6}/i);
  await expect(otpMessage).toBeVisible({ timeout: 20000 });
  const otpText = await otpMessage.innerText();
  const otp = otpText.match(/code is (\d{6})/i)?.[1];
  expect(otp).toMatch(/^\d{6}$/);

  await inbox
    .getByRole('complementary')
    .getByRole('button', { name: /WhatsApp/ })
    .click();
  await expect(inbox.getByText(new RegExp(`code is ${otp}`, 'i'))).toBeVisible();

  for (let index = 1; index <= 6; index += 1)
    await client.getByRole('textbox', { name: `Parent OTP digit ${index}` }).fill(otp[index - 1]);
  await client.getByRole('button', { name: /Verify & continue/ }).click();
  await expect(client.getByRole('heading', { name: 'Parent information' })).toBeVisible();
  await client.getByLabel(/Relationship/).selectOption('Mother');
  await client.getByRole('button', { name: /Continue/ }).click();
  await client.getByLabel('Full Name *').fill('API Integration Student');
  await client.getByLabel('Grade / Year *').selectOption('Grade 8');
  await client.locator('.parent-form input[type="tel"]').fill(studentPhone.slice(3));
  await client.getByLabel(/I confirm that I am the parent/).check();
  await client.getByRole('button', { name: /Submit/ }).click();
  await expect(client.getByRole('heading', { name: 'Form Submitted!' })).toBeVisible();

  const readSmsMessages = async (address) => {
    const response = await page.request.get(
      `${apiUrl}/api/mock/inbox/sms?address=${encodeURIComponent(address)}`,
    );
    return (await response.json()).messages || [];
  };
  await expect
    .poll(async () =>
      (await readSmsMessages(parentPhone)).some((message) =>
        message.actionUrl?.includes('/app-access/?token='),
      ),
    )
    .toBe(true);
  await expect
    .poll(async () =>
      (await readSmsMessages(studentPhone)).some((message) =>
        message.actionUrl?.includes('/app-access/?token='),
      ),
    )
    .toBe(true);
  const parentAppLink = (await readSmsMessages(parentPhone)).find((message) =>
    message.actionUrl?.includes('/app-access/?token='),
  );
  const studentAppLink = (await readSmsMessages(studentPhone)).find((message) =>
    message.actionUrl?.includes('/app-access/?token='),
  );
  expect(parentAppLink.actionUrl).not.toContain('/student-onboarding/');
  expect(studentAppLink.actionUrl).not.toContain('/student-onboarding/');

  await client.getByRole('button', { name: /Continue on web/ }).click();
  await expect(
    client.getByRole('heading', { name: `Welcome, ${parentName.split(' ')[0]}` }),
  ).toBeVisible();
  await expect(client.getByText('API Integration Student', { exact: true })).toBeVisible();
});
