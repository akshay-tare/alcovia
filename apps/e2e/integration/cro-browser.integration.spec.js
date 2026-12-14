/**
 * CRO Browser Journey — integration tests
 *
 * Verify that a CRO can complete allowed browser workflows while records outside its assignment remain inaccessible.
 */

import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { seedCroFixture } from './cro-fixture.js';
import { adminUrl, apiUrl } from './urls.js';

test('CRO signs in through the real mock email OTP and sees only assigned data in browser and APIs', async ({
  page,
}) => {
  const croId = randomUUID();
  const assignedId = randomUUID();
  const otherId = randomUUID();
  const notificationId = randomUUID();
  const ownStaffNotificationId = randomUUID();
  const croName = `Browser CRO ${croId.slice(0, 8)}`;
  const email = `cro-${croId}@example.test`;
  const now = new Date().toISOString();
  const assigned = {
    _id: assignedId,
    name: 'Browser Assigned Student',
    parentName: 'Browser Assigned Parent',
    parentEmail: `parent-${croId}@example.test`,
    parentPhone: '+919876543210',
    studentPhone: '+919876543211',
    stage: 'Needs attention',
    cro: croName,
    parentCro: croName,
    studentCro: croName,
    source: 'payment',
    createdAt: now,
    updatedAt: now,
  };
  const other = {
    _id: otherId,
    name: 'Browser Other CRO Student',
    parentName: 'Browser Other Parent',
    parentEmail: `other-${croId}@example.test`,
    parentPhone: '+919876543212',
    stage: 'Active',
    cro: 'Different CRO',
    source: 'payment',
    createdAt: now,
    updatedAt: now,
  };
  seedCroFixture({
    cro: { _id: croId, name: croName, email, status: 'Active', createdAt: now },
    students: [assigned, other],
    staffNotifications: [
      {
        _id: ownStaffNotificationId,
        audience: 'cro',
        croId,
        read: false,
        createdAt: now,
        title: 'Assigned CRO alert',
        message: 'Review the assigned family.',
      },
      {
        _id: randomUUID(),
        audience: 'cro',
        croId: randomUUID(),
        read: false,
        createdAt: now,
        title: 'Other CRO alert',
      },
    ],
    studyLogs: [
      { _id: randomUUID(), studentId: assignedId, minutes: 60, createdAt: now },
      { _id: randomUUID(), studentId: otherId, minutes: 60, createdAt: now },
    ],
    notifications: [
      {
        _id: notificationId,
        studentId: assignedId,
        channel: 'email',
        action: 'browser-scope-check',
        status: 'failed',
        error: 'Test delivery issue',
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: randomUUID(),
        studentId: otherId,
        channel: 'email',
        action: 'other-cro-only',
        status: 'failed',
        createdAt: now,
        updatedAt: now,
      },
    ],
  });

  await page.goto(`${adminUrl}/`);
  await page.getByRole('button', { name: 'CRO', exact: true }).click();
  await page.getByLabel('Work email').fill(email);
  await page.getByRole('button', { name: 'Send sign-in code' }).click();

  const inboxUrl = `${apiUrl}/api/mock/inbox/email?address=${encodeURIComponent(email)}`;
  let otp;
  await expect
    .poll(async () => {
      const response = await page.request.get(inboxUrl);
      const { messages = [] } = await response.json();
      const body = messages.map((message) => message.body || '').join('\n');
      otp = body.match(/(?:code is|code:?)\s*(\d{6})/i)?.[1] || body.match(/\b\d{6}\b/)?.[0];
      return otp || '';
    })
    .toMatch(/^\d{6}$/);

  await page.getByLabel('Six-digit code').fill(otp);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My Overview' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'CROs' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Automation' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Questions' })).toHaveCount(0);

  const session = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('alcovia:staff-session') || 'null'),
  );
  expect(session?.role).toBe('cro');
  const headers = { authorization: `Bearer ${session.token}` };
  const api = apiUrl;

  for (const [endpoint, rows] of [
    ['/api/cro/dashboard', (body) => body.students],
    ['/api/cro/students', (body) => body],
    ['/api/cro/parents', (body) => body],
    ['/api/cro/attention', (body) => body],
  ]) {
    const response = await page.request.get(`${api}${endpoint}`, { headers });
    expect(response.ok(), `${endpoint} should accept the active CRO session`).toBeTruthy();
    const body = await response.json();
    const records = rows(body);
    expect(JSON.stringify(records)).toContain(assigned.name);
    expect(JSON.stringify(records)).not.toContain(other.name);
  }

  const engagementResponse = await page.request.get(`${api}/api/cro/engagement`, { headers });
  const engagement = await engagementResponse.json();
  expect(engagement.total).toBe(1);
  expect(engagement.activity.studyLogs).toBe(1);
  const staffNotificationsResponse = await page.request.get(`${api}/api/cro/notifications`, {
    headers,
  });
  const staffNotifications = await staffNotificationsResponse.json();
  expect(staffNotifications.items.map((item) => item._id)).toContain(ownStaffNotificationId);
  expect(JSON.stringify(staffNotifications.items)).not.toContain('Other CRO alert');

  const forbiddenAdminApi = await page.request.get(`${api}/api/admin/templates`, { headers });
  expect(forbiddenAdminApi.status()).toBe(401);

  const assignedNotifications = await page.request.get(
    `${api}/api/cro/students/${assignedId}/notifications`,
    { headers },
  );
  expect((await assignedNotifications.json()).map((row) => row._id)).toContain(notificationId);
  const deniedOtherStudent = await page.request.get(
    `${api}/api/cro/students/${otherId}/notifications`,
    { headers },
  );
  expect(deniedOtherStudent.status()).toBe(404);

  await page.getByRole('button', { name: 'Students', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: assigned.name })).toBeVisible();
  await expect(page.getByText(other.name, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Parents', exact: true }).click();
  await expect(page.getByText(assigned.parentName, { exact: true })).toBeVisible();
  await expect(page.getByText(other.parentName, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /Needs attention/ }).click();
  await expect(page.getByRole('heading', { name: 'My follow-ups' })).toBeVisible();
  await expect(page.getByText(assigned.name, { exact: true })).toBeVisible();
  await expect(page.getByText(other.name, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Engagement', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your portfolio engagement' })).toBeVisible();
  await expect(page.getByText('1 assigned students')).toBeVisible();
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await expect(page.getByText('Assigned CRO alert', { exact: true })).toBeVisible();
  await expect(page.getByText('Other CRO alert', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByText('You’re all caught up')).toBeVisible();
});
