/**
 * Admin Persistence Journey — integration tests
 *
 * Exercise Admin edits across API and database boundaries to catch data that appears saved but is lost on reload or restart.
 */

import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { runCompose } from './docker.js';
import { seedActiveAdminStudent, seedAdminAttentionItems } from './admin-fixture.js';
import { adminUrl, apiUrl } from './urls.js';

test('admin trial workflows and Mongo-backed sessions/data survive a backend container restart', async ({
  page,
}) => {
  const api = apiUrl;
  await page.goto(`${adminUrl}/`);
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
  const activeStudent = {
    _id: randomUUID(),
    name: 'Admin UI Engagement Student',
    parentName: 'Admin UI Parent',
    parentEmail: `admin-ui-${randomUUID()}@example.test`,
    parentPhone: '+919876543217',
    studentPhone: '+919876543218',
    stage: 'Active',
    cro: 'Neha Iyer',
    parentCro: 'Neha Iyer',
    studentCro: 'Neha Iyer',
    source: 'payment',
    engagementMissedDays: 2,
    failedNotificationId: randomUUID().replaceAll('-', '').slice(0, 24),
  };
  seedActiveAdminStudent(activeStudent);

  const templateName = `Browser Template ${randomUUID().slice(0, 8)}`;
  await page.getByRole('button', { name: 'Templates', exact: true }).click();
  await page.getByRole('button', { name: /New Template/ }).click();
  await page.getByLabel('Template Name *').fill(templateName);
  await page
    .locator('.template-message-input')
    .fill('WhatsApp: Hello {{parentName}}, browser workflow test.');
  for (const channel of ['SMS', 'Email']) {
    await page.getByRole('tab', { name: channel, exact: true }).click();
    await page.locator('.template-message-input').fill(`${channel}: Hello {{parentName}}, browser workflow test.`);
  }
  await page.getByRole('button', { name: 'Save as New' }).click();
  await expect(page.getByRole('status')).toContainText('Template created');
  await expect(page.locator('.template-list')).toContainText(templateName);

  await page.getByRole('button', { name: 'Automation', exact: true }).click();
  const reminderSelect = page.getByRole('combobox', { name: 'Reminder interval' });
  await reminderSelect.selectOption('8');
  const settingsSave = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/admin/settings') && response.request().method() === 'PATCH',
  );
  await page.getByRole('button', { name: 'Save changes' }).click();
  expect((await settingsSave).ok()).toBeTruthy();
  await expect(page.getByRole('status')).toContainText('Settings saved');
  await reminderSelect.selectOption('4');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText('Settings saved');
  const emailToggle = page.getByRole('button', { name: 'Toggle Email' });
  await emailToggle.click();
  await expect(page.getByText('Messages held in queue')).toBeVisible();
  await emailToggle.click();
  await expect(page.getByText('Queue active').first()).toBeVisible();

  await page.getByRole('button', { name: 'Questions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Question Builder' })).toBeVisible();
  await page.getByRole('button', { name: /Add Question/ }).click();
  const questionSave = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/admin/questions') && response.request().method() === 'PUT',
  );
  await page.getByLabel('Question text *').fill(`Real UI question ${randomUUID().slice(0, 6)}`);
  expect((await questionSave).ok()).toBeTruthy();
  await expect(page.getByText('All changes saved')).toBeVisible();

  await page.getByRole('button', { name: 'Simulator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Simulator', exact: true })).toBeVisible();
  for (const action of ['Set 7:45 PM', 'Advance 4 hours', 'Reset clock']) {
    const actionResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/admin/simulator/') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: action }).click();
    expect((await actionResponse).ok()).toBeTruthy();
  }

  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: 'Onboard Student' }).click();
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
  await trialForm.getByRole('button', { name: 'Create trial' }).click();
  expect((await uiTrialResponse).status()).toBe(201);
  const uiTrial = await uiTrialResponse;
  const uiTrialResult = await uiTrial.json();
  await expect(trialForm).toBeHidden();
  const linkRequestId = randomUUID();
  const contactIssueId = randomUUID();
  seedAdminAttentionItems({
    linkRequestId,
    studentId: uiTrialResult.studentId,
    contactIssueId,
  });

  await page.getByRole('button', { name: 'Students', exact: true }).click();
  const pendingStudentRow = page.getByRole('row').filter({ hasText: 'UI Trial Student' });
  await expect(pendingStudentRow).toBeVisible();
  await pendingStudentRow.click();
  await expect(page.getByRole('heading', { name: 'UI Trial Student' })).toBeVisible();
  await page.getByRole('button', { name: 'Resend parent link' }).click();
  await expect(
    page.getByText('A fresh onboarding link has been queued for the parent.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Pause automation' }).click();
  await expect(page.getByRole('button', { name: 'Resume automation' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume automation' }).click();
  await expect(page.getByRole('button', { name: 'Pause automation' })).toBeVisible();

  await page.getByRole('button', { name: 'Parents', exact: true }).click();
  await expect(page.getByText('UI Trial Parent', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Needs attention/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Needs attention' })).toBeVisible();
  await expect(page.getByText(activeStudent.name)).toBeVisible();
  await page.getByRole('tab', { name: /Parent link requests/ }).click();
  const requestedLinkRow = page.getByRole('row').filter({ hasText: 'UI Trial Parent' });
  await expect(requestedLinkRow).toContainText('pending');
  await requestedLinkRow.getByRole('button', { name: 'Send link' }).click();
  await expect(requestedLinkRow).toContainText('sent');
  await page.getByRole('tab', { name: /Open issues/ }).click();
  const contactReview = page
    .locator('.attention-item')
    .filter({ hasText: 'Admin UI Contact Review' });
  await expect(contactReview).toBeVisible();
  await contactReview.getByRole('button', { name: 'Mark reviewed' }).click();
  await expect(contactReview).toHaveCount(0);
  await page.getByRole('button', { name: 'Notifications', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Notification outbox' })).toBeVisible();
  await page.getByLabel('Rows per page for notifications').selectOption('50');
  const failedRow = page
    .getByRole('row')
    .filter({ hasText: activeStudent.parentName })
    .filter({ hasText: 'admin-browser-retry-check' });
  await expect(failedRow).toBeVisible();
  await failedRow.locator('details summary').click();
  await expect(failedRow.getByRole('button', { name: 'Retry this' })).toBeVisible();
  await page.getByRole('button', { name: 'Automation', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle Email' }).click();
  await expect(page.getByText('Messages held in queue')).toBeVisible();
  await page.getByRole('button', { name: 'Notifications', exact: true }).first().click();
  await page.getByLabel('Rows per page for notifications').selectOption('50');
  const retryRow = page
    .getByRole('row')
    .filter({ hasText: activeStudent.parentName })
    .filter({ hasText: 'admin-browser-retry-check' });
  await retryRow.locator('details summary').click();
  const retryResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes('/api/admin/notifications/') && response.url().endsWith('/retry'),
  );
  await retryRow.getByRole('button', { name: 'Retry this' }).click();
  const retryResponse = await retryResponsePromise;
  expect(
    retryResponse.ok(),
    `${retryResponse.status()} ${await retryResponse.text()}`,
  ).toBeTruthy();
  await expect(page.getByText('1 failed notification queued for retry.')).toBeVisible();
  await page.getByRole('button', { name: 'Automation', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle Email' }).click();
  await expect(page.getByText('Queue active').first()).toBeVisible();

  await page.getByRole('button', { name: 'Engagement', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Engagement watchlist' })).toBeVisible();
  await expect(page.getByText(activeStudent.name, { exact: true })).toBeVisible();
  const sessionStart = new Date(Date.now() + 2 * 86400000 - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  await page.getByLabel('Session title').fill('Admin browser session');
  await page.getByLabel('Mentor / class lead').fill('Integration Mentor');
  await page.getByLabel('Starts at (IST)').fill(sessionStart);
  await page.getByRole('button', { name: 'Schedule session' }).click();
  await expect(
    page.getByText('Session scheduled. Reminders will follow the configured quiet hours.'),
  ).toBeVisible();
  const sessionRow = page
    .locator('.stage6-session-row')
    .filter({ hasText: 'Admin browser session' });
  await expect(sessionRow).toBeVisible();
  await sessionRow.getByRole('button', { name: 'Mark complete' }).click();
  await expect(sessionRow).toHaveCount(0);

  const newCroName = `Admin UI CRO ${randomUUID().slice(0, 6)}`;
  await page.getByRole('button', { name: 'CROs', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'CRO Management' })).toBeVisible();
  await expect(page.getByText('Neha Iyer', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add CRO' }).click();
  const croForm = page.locator('.cro-invite-modal');
  await croForm.getByPlaceholder('e.g. Kavita Desai').fill(newCroName);
  await croForm.getByPlaceholder('name@example.com').fill(`admin-${randomUUID()}@example.test`);
  await croForm.getByPlaceholder('10-digit number').fill('9876543211');
  await croForm.locator('input[type="number"]').fill('24');
  await croForm.getByRole('button', { name: 'Add CRO', exact: true }).click();
  const newCroRow = page.getByRole('row').filter({ hasText: newCroName });
  await expect(newCroRow).toBeVisible();
  await newCroRow.getByRole('button', { name: `Toggle auto-assign for ${newCroName}` }).click();
  await newCroRow.getByRole('button', { name: new RegExp(`Deactivate ${newCroName}`) }).click();
  await expect(newCroRow).toContainText('Inactive');
  await newCroRow.getByRole('button', { name: new RegExp(`Activate ${newCroName}`) }).click();
  await expect(newCroRow).toContainText('Active');
  await page.locator('.cro-person').filter({ hasText: 'Neha Iyer' }).click();
  await expect(page.getByRole('heading', { name: 'CRO Profile' })).toBeVisible();
  await expect(page.getByText(activeStudent.name, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Escalations/ }).click();
  await expect(page.getByRole('heading', { name: /^Open escalations/ })).toBeVisible();
  await page.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible();
  await page.getByRole('button', { name: /^Assigned students/ }).click();
  await page.getByPlaceholder('Search students...').fill(activeStudent.name);
  await page.locator('.cro-select select').selectOption('Active');
  await expect(page.getByText(activeStudent.name, { exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: `Select ${activeStudent.name}` }).check();
  await page.getByRole('button', { name: 'Reassign students' }).click();
  await page.getByLabel('Reassign target CRO').selectOption({ label: newCroName });
  await page.getByRole('button', { name: 'Apply reassignment (1)' }).click();
  await expect(page.getByText(activeStudent.name, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to CROs' }).click();
  await page.locator('.cro-person').filter({ hasText: newCroName }).click();
  await page.getByRole('button', { name: 'Edit CRO' }).click();
  const editCroForm = page.locator('.cro-invite-modal');
  await editCroForm.locator('input[name="capacity"]').fill('42');
  await editCroForm.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText(/\d+ of 42 students/)).toBeVisible();
  await page.getByRole('button', { name: 'Simulator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Simulator', exact: true })).toBeVisible();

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
  expect(demo.students.some((student) => student._id === uiTrialResult.studentId)).toBe(true);
});
