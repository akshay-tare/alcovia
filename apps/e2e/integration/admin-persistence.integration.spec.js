import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { runCompose } from './docker.js';

test('admin trial workflows and Mongo-backed sessions/data survive a backend container restart', async ({
  request,
}) => {
  const api = 'http://localhost:5300';
  const loginResponse = await request.post(`${api}/api/admin/auth/login`, {
    data: { username: 'integration-admin', password: 'integration-test-password' },
  });
  expect(loginResponse.ok()).toBeTruthy();
  const { token } = await loginResponse.json();
  const headers = { authorization: `Bearer ${token}` };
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

  const firstTrial = await request.post(`${api}/api/admin/students/trial`, {
    headers,
    data: trialPayload,
  });
  expect(firstTrial.status()).toBe(201);
  const created = await firstTrial.json();
  expect(created.studentId).toBeTruthy();

  const duplicateTrial = await request.post(`${api}/api/admin/students/trial`, {
    headers,
    data: trialPayload,
  });
  expect(duplicateTrial.ok()).toBeTruthy();
  expect((await duplicateTrial.json()).duplicate).toBe(true);

  const resend = await request.post(`${api}/api/admin/students/${created.studentId}/resend`, {
    headers,
  });
  expect(resend.status()).toBe(202);

  const pause = await request.patch(`${api}/api/admin/students/${created.studentId}/automation`, {
    headers,
    data: { paused: true },
  });
  expect(pause.ok()).toBeTruthy();

  runCompose(['restart', 'backend']);
  await expect
    .poll(
      async () => {
        try {
          const response = await request.get(`${api}/health`);
          const health = await response.json();
          return response.ok() && health.database === 'connected';
        } catch {
          return false;
        }
      },
      { timeout: 60000 },
    )
    .toBe(true);

  const sessionAfterRestart = await request.get(`${api}/api/admin/auth/me`, { headers });
  expect(sessionAfterRestart.ok()).toBeTruthy();
  expect((await sessionAfterRestart.json()).role).toBe('admin');

  const demoAfterRestart = await request.get(`${api}/api/demo`, { headers });
  expect(demoAfterRestart.ok()).toBeTruthy();
  const demo = await demoAfterRestart.json();
  const persistedStudent = demo.students.find((student) => student._id === created.studentId);
  expect(persistedStudent).toBeTruthy();
  expect(persistedStudent.automationPaused).toBe(true);
  expect(demo.students.filter((student) => student.paymentId === created.payment._id)).toHaveLength(
    1,
  );
});
