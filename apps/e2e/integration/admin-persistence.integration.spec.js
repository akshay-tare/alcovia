import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { runCompose } from './docker.js';

test('admin trial workflows and Mongo-backed sessions/data survive a backend container restart', async ({
  page,
}) => {
  const api = 'http://localhost:5300';
  await page.goto('http://localhost:5274/');
  await page.getByLabel('Username').fill('integration-admin');
  await page.getByLabel('Password').fill('integration-test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Templates', exact: true })).toBeVisible();
  const staffSession = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('alcovia:staff-session') || 'null'),
  );
  expect(staffSession?.token).toBeTruthy();
  const token = staffSession.token;
  const headers = { authorization: `Bearer ${token}` };

  const templateName = `Browser Template ${randomUUID().slice(0, 8)}`;
  await page.getByRole('button', { name: 'Templates', exact: true }).click();
  await page.getByRole('button', { name: /New Template/ }).click();
  await page.getByLabel('Template Name *').fill(templateName);
  await page
    .locator('.template-message-input')
    .fill('Hello {{parentName}}, browser workflow test.');
  await page.getByRole('button', { name: 'Save as New' }).click();
  await expect(page.getByText('Changes saved')).toBeVisible();
  await expect(page.locator('.template-list')).toContainText(templateName);

  await page.getByRole('button', { name: 'Simulator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Workflow simulator' })).toBeVisible();
  for (const action of ['Set 7:45 PM', 'Advance 4 hours', 'Reset clock']) {
    const actionResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/admin/simulator/') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: action }).click();
    expect((await actionResponse).ok()).toBeTruthy();
  }

  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: /Grant trial/ }).click();
  const trialForm = page.locator('.modal');
  await trialForm.getByPlaceholder('e.g. Aarav Sharma').fill('UI Trial Student');
  await trialForm.getByPlaceholder('e.g. Meera Sharma').fill('UI Trial Parent');
  await trialForm
    .getByPlaceholder('parent@example.com')
    .fill(`ui-trial-${randomUUID()}@example.test`);
  await trialForm.getByPlaceholder('+91 98765 43210').fill('+919876543215');
  const uiTrialResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/admin/students/trial') &&
      response.request().method() === 'POST',
  );
  await trialForm.getByRole('button', { name: /Create trial & start onboarding/ }).click();
  expect((await uiTrialResponse).status()).toBe(201);
  await expect(trialForm).toBeHidden();

  const idempotencyKey = `restart:${randomUUID()}`;
  const trialPayload = {
    idempotencyKey,
    parent: {
      name: 'Restart Journey Parent',
      email: `restart-${randomUUID()}@example.test`,
      phone: '+919876543210',
      city: 'Pune',
    },
    studentName: 'Restart Journey Student',
  };

  const firstTrial = await page.request.post(`${api}/api/admin/students/trial`, {
    headers,
    data: trialPayload,
  });
  expect(firstTrial.status()).toBe(201);
  const created = await firstTrial.json();
  expect(created.studentId).toBeTruthy();

  const duplicateTrial = await page.request.post(`${api}/api/admin/students/trial`, {
    headers,
    data: trialPayload,
  });
  expect(duplicateTrial.ok()).toBeTruthy();
  expect((await duplicateTrial.json()).duplicate).toBe(true);

  const resend = await page.request.post(`${api}/api/admin/students/${created.studentId}/resend`, {
    headers,
  });
  expect(resend.status()).toBe(202);

  const pause = await page.request.patch(
    `${api}/api/admin/students/${created.studentId}/automation`,
    {
      headers,
      data: { paused: true },
    },
  );
  expect(pause.ok()).toBeTruthy();

  runCompose(['restart', 'backend']);
  await expect
    .poll(
      async () => {
        try {
          const response = await page.request.get(`${api}/health`);
          const health = await response.json();
          return response.ok() && health.database === 'connected';
        } catch {
          return false;
        }
      },
      { timeout: 60000 },
    )
    .toBe(true);

  const sessionAfterRestart = await page.request.get(`${api}/api/admin/auth/me`, { headers });
  expect(sessionAfterRestart.ok()).toBeTruthy();
  expect((await sessionAfterRestart.json()).role).toBe('admin');

  const demoAfterRestart = await page.request.get(`${api}/api/demo`, { headers });
  expect(demoAfterRestart.ok()).toBeTruthy();
  const demo = await demoAfterRestart.json();
  const persistedStudent = demo.students.find((student) => student._id === created.studentId);
  expect(persistedStudent).toBeTruthy();
  expect(persistedStudent.automationPaused).toBe(true);
  expect(demo.students.filter((student) => student.paymentId === created.payment._id)).toHaveLength(
    1,
  );
});
