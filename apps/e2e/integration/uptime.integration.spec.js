/**
 * Extended Uptime Journey — integration tests
 *
 * Keep services under load long enough to reveal timer drift, process restarts, and state that fails to recover.
 */

import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { makeParentReminderDue } from './uptime-fixture.js';
import { apiUrl } from './urls.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('backend and interval scheduler remain healthy during a configured wall-clock uptime soak', async ({
  request,
}) => {
  const api = apiUrl;
  const soakDurationMs = Number(process.env.UPTIME_SOAK_MS) || 5 * 60 * 1000;
  test.setTimeout(soakDurationMs + 60 * 1000);
  const login = await request.post(`${api}/api/admin/auth/login`, {
    data: { username: 'integration-admin', password: 'integration-test-password' },
  });
  expect(login.ok()).toBeTruthy();
  const { token } = await login.json();
  const headers = { authorization: `Bearer ${token}` };

  const startedAt = Date.now();
  let healthChecks = 0;
  while (Date.now() - startedAt < soakDurationMs) {
    const response = await request.get(`${api}/health`);
    expect(response.ok()).toBeTruthy();
    expect((await response.json()).database).toBe('connected');
    healthChecks += 1;
    await sleep(5000);
  }
  expect(healthChecks).toBeGreaterThanOrEqual(Math.floor(soakDurationMs / 5000));

  const email = `uptime-${randomUUID()}@example.test`;
  const trial = await request.post(`${api}/api/admin/students/trial`, {
    headers,
    data: {
      idempotencyKey: `uptime:${randomUUID()}`,
      parent: { name: 'Uptime Parent', email, phone: '+919876543216', city: 'Pune' },
      studentName: 'Uptime Scheduler Student',
    },
  });
  expect(trial.status()).toBe(201);
  const { studentId } = await trial.json();
  makeParentReminderDue(studentId);

  await expect
    .poll(
      async () => {
        const demoResponse = await request.get(`${api}/api/demo`, { headers });
        const demo = await demoResponse.json();
        return demo.students.find((student) => student._id === studentId)?.reminderCount || 0;
      },
      { timeout: 15000, intervals: [500, 1000, 1500] },
    )
    .toBe(1);
});
