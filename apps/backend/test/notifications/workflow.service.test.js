/**
 * Workflow Service Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginParentOnboarding,
  createToken,
  hash,
  isEmail,
  isIndianPhone,
  isQuietTime,
  makeOtp,
  makeToken,
  nextAllowedTime,
  normalizeEmail,
  normalizePhone,
  processQueue,
  queueNotification,
  recoverInterruptedNotifications,
} from '../../src/services/notifications/workflow.service.js';
import { createQueueModels } from '../../test-support/queue-models.js';

const instant = (iso) => new Date(iso);
const onboardingSettings = {
  timezone: 'Asia/Kolkata',
  quietHours: { start: '20:00', end: '08:00' },
};

test('validates and normalizes Indian email and phone values', () => {
  assert.equal(normalizeEmail('  Parent@Example.COM '), 'parent@example.com');
  assert.equal(normalizePhone('9876543210'), '+919876543210');
  assert.equal(normalizePhone('919876543210'), '+919876543210');
  assert.equal(isEmail('parent@example.com'), true);
  assert.equal(isEmail('parent.example.com'), false);
  assert.equal(isIndianPhone('9876543210'), true);
  assert.equal(isIndianPhone('+91 98765 43210'), true);
  assert.equal(isIndianPhone('1234567890'), false);
});

test('generates opaque secure links and stores only a hash with expiry', async () => {
  let saved;
  const raw = await createToken(
    {
      onboardingTokens: {
        async insertOne(document) {
          saved = document;
        },
      },
    },
    { studentId: 'student-1', flow: 'parent', recipient: { phone: '+919876543210' } },
  );
  assert.match(raw, /^[A-Za-z0-9_-]{40,}$/);
  assert.notEqual(saved.tokenHash, raw);
  assert.equal(saved.tokenHash, hash(raw));
  assert.equal(saved.status, 'active');
  assert.equal(saved.flow, 'parent');
  assert.ok(saved.expiresAt > saved.createdAt);
  assert.ok(Math.abs(saved.expiresAt - saved.createdAt - 7 * 86400000) < 5);
  assert.match(makeOtp(), /^\d{6}$/);
  assert.notEqual(makeToken(), makeToken());
});

test('payment and trial onboarding start with parent notifications on all channels and no quiet-hour hold', async () => {
  for (const source of ['payment', 'trial']) {
    const students = [];
    const tokens = [];
    const notifications = new Map();
    const simulatedAt = instant('2027-01-10T18:00:00.000Z');
    const models = {
      settings: {
        async findOne() { return { simulatedAt }; },
      },
      students: {
        async insertOne(student) {
          students.push(student);
        },
      },
      onboardingTokens: {
        async insertOne(token) {
          tokens.push(token);
        },
      },
      messageTemplates: {
        async findOne() {
          return null;
        },
      },
      notifications: {
        async updateOne(filter, update) {
          if (!notifications.has(filter.dedupeKey))
            notifications.set(filter.dedupeKey, structuredClone(update.$setOnInsert));
        },
        async findOne(filter) {
          return structuredClone(notifications.get(filter.dedupeKey) || null);
        },
      },
    };
    const result = await beginParentOnboarding(models, {
      studentId: `student-${source}`,
      paymentId: `payment-${source}`,
      parent: { name: 'Asha Rao', email: 'ASHA@example.com', phone: '9876543210', city: 'Pune' },
      studentName: 'Riya Rao',
      cro: 'Neha Iyer',
      source,
      clientUrl: 'https://client.example.com',
    });
    const outbound = [...notifications.values()];
    assert.equal(students.length, 1);
    assert.equal(students[0].stage, 'Parent onboarding');
    assert.equal(students[0].source, source);
    assert.deepEqual(students[0].onboardingStartedAt, simulatedAt);
    assert.notEqual(students[0].createdAt.getTime(), simulatedAt.getTime());
    assert.equal(students[0].cro, 'Neha Iyer');
    assert.equal(students[0].parentCro, students[0].studentCro);
    assert.equal(tokens.length, 1);
    assert.equal(outbound.length, 3);
    assert.deepEqual(outbound.map(({ channel }) => channel).sort(), ['email', 'sms', 'whatsapp']);
    assert.ok(outbound.every((notification) => notification.action === 'parent-onboarding'));
    assert.ok(outbound.every((notification) => notification.respectQuietHours === false));
    assert.ok(outbound.every((notification) => notification.actionUrl === result.link));
    assert.ok(outbound.every((notification) => notification.body.includes('Hi Asha Rao')));
    assert.ok(result.link.startsWith('https://client.example.com/parent-onboarding/?token='));
    assert.equal(tokens[0].tokenHash, hash(result.token));
    assert.ok(!JSON.stringify(tokens[0]).includes(result.token));
  }
});

test('quiet-hours boundaries use IST and push a 10 PM notification to 8 AM next day', async () => {
  assert.equal(await isQuietTime(onboardingSettings, instant('2026-12-14T02:29:00.000Z')), true); // 07:59 IST
  assert.equal(await isQuietTime(onboardingSettings, instant('2026-12-14T02:30:00.000Z')), false); // 08:00 IST
  assert.equal(await isQuietTime(onboardingSettings, instant('2026-12-14T14:29:00.000Z')), false); // 19:59 IST
  assert.equal(await isQuietTime(onboardingSettings, instant('2026-12-14T14:30:00.000Z')), true); // 20:00 IST
  const next = await nextAllowedTime(onboardingSettings, instant('2026-12-14T16:00:00.000Z')); // 21:30 IST
  assert.equal(next.toISOString(), '2026-12-15T02:30:00.000Z');
});

test('queue deduplication preserves the first notification for a key', async () => {
  const notifications = new Map();
  const models = {
    messageTemplates: {
      async findOne() {
        return null;
      },
    },
    notifications: {
      async updateOne(filter, update) {
        if (!notifications.has(filter.dedupeKey))
          notifications.set(filter.dedupeKey, structuredClone(update.$setOnInsert));
      },
      async findOne(filter) {
        return structuredClone(notifications.get(filter.dedupeKey) || null);
      },
    },
  };
  const payload = { dedupeKey: 'onboarding:student-1:email', channel: 'email', body: 'First body' };
  await queueNotification(models, payload);
  const duplicate = await queueNotification(models, { ...payload, body: 'Duplicate body' });
  assert.equal(notifications.size, 1);
  assert.equal(duplicate.body, 'First body');
});

test('disabled mock channels hold queued messages until the service resumes', async () => {
  const item = {
    _id: 'email-1',
    dedupeKey: 'email-1',
    channel: 'email',
    status: 'queued',
    scheduledAt: instant('2026-12-14T08:00:00.000Z'),
    respectQuietHours: false,
    recipient: { name: 'Asha', address: 'asha@example.com' },
    body: 'Hello',
    action: 'parent-onboarding',
  };
  const { models, state } = createQueueModels({
    settings: {
      services: { email: { enabled: false, failNext: 0 } },
      simulatedAt: instant('2026-12-14T08:00:00.000Z'),
    },
    notifications: [item],
  });
  await processQueue(models);
  assert.equal(state.notifications.get('email-1').status, 'queued');
  assert.equal(state.mockMessages.length, 0);

  state.settings.services.email.enabled = true;
  await processQueue(models);
  assert.equal(state.notifications.get('email-1').status, 'delivered');
  assert.equal(state.mockMessages.length, 1);
});

test('initial onboarding sends despite quiet hours while reminders wait for the allowed window', async () => {
  const simulatedAt = instant('2026-12-14T16:30:00.000Z'); // 10:00 PM IST
  const dueAt = instant('2026-12-14T16:00:00.000Z');
  const { models, state } = createQueueModels({
    settings: { simulatedAt },
    notifications: [
      {
        _id: 'initial',
        dedupeKey: 'initial',
        channel: 'email',
        status: 'queued',
        scheduledAt: dueAt,
        respectQuietHours: false,
        action: 'parent-onboarding',
        recipient: { name: 'Asha', address: 'asha@example.com' },
        body: 'Start',
      },
      {
        _id: 'cro-otp',
        dedupeKey: 'cro-otp',
        channel: 'email',
        status: 'queued',
        scheduledAt: dueAt,
        respectQuietHours: true,
        action: 'cro-login-otp',
        recipient: { name: 'CRO', address: 'cro@example.com' },
        body: 'Your sign-in code is 123456.',
      },
      {
        _id: 'reminder',
        dedupeKey: 'reminder',
        channel: 'sms',
        status: 'queued',
        scheduledAt: dueAt,
        respectQuietHours: true,
        action: 'parent-onboarding-reminder',
        recipient: { name: 'Asha', address: '+919876543210' },
        body: 'Reminder',
      },
    ],
  });
  await processQueue(models);
  assert.equal(state.notifications.get('initial').status, 'delivered');
  assert.equal(state.notifications.get('cro-otp').status, 'delivered');
  assert.equal(state.notifications.get('reminder').status, 'queued');
  assert.equal(
    state.notifications.get('reminder').scheduledAt.toISOString(),
    '2026-12-15T02:30:00.000Z',
  );
});

test('messages whose guarded action is complete are removed from the send queue', async () => {
  const item = {
    _id: 'install-reminder',
    channel: 'sms',
    status: 'queued',
    scheduledAt: instant('2026-12-14T08:00:00.000Z'),
    respectQuietHours: true,
    action: 'app-install-reminder',
    guard: 'app-not-installed',
    studentId: 'student-1',
    recipient: { name: 'Asha', address: '+919876543210' },
    body: 'Install app',
  };
  const { models, state } = createQueueModels({
    settings: { simulatedAt: instant('2026-12-14T08:00:00.000Z') },
    students: [{ _id: 'student-1', appInstalledAt: new Date(), stage: 'Active' }],
    notifications: [item],
  });
  await processQueue(models);
  assert.equal(state.notifications.get('install-reminder').status, 'skipped');
  assert.equal(state.notifications.get('install-reminder').skipReason, 'Action already completed');
  assert.equal(state.mockMessages.length, 0);
});

test('provider failure retries or falls back to another channel and is reported', async () => {
  const item = {
    _id: 'primary',
    channel: 'email',
    status: 'queued',
    scheduledAt: instant('2026-12-14T08:00:00.000Z'),
    respectQuietHours: false,
    action: 'parent-onboarding',
    dedupeKey: 'primary',
    recipient: { name: 'Asha', address: 'asha@example.com' },
    body: 'Setup',
    attempts: 0,
    fallback: {
      channel: 'sms',
      notification: {
        recipient: { name: 'Asha', address: '+919876543210' },
        body: 'Setup fallback',
      },
    },
  };
  const { models, state } = createQueueModels({
    settings: {
      maxAttempts: 1,
      simulatedAt: instant('2026-12-14T08:00:00.000Z'),
      services: { email: { enabled: true, failNext: 1 } },
    },
    notifications: [item],
  });
  const failures = [];
  await processQueue(models, {
    onFailed: async (failed, error) => failures.push([failed, error.message]),
  });
  assert.equal(state.notifications.get('primary').status, 'failed');
  assert.equal(failures.length, 1);
  assert.equal(failures[0][1], 'Simulated provider failure');
  const fallback = [...state.notifications.values()].find(
    (notification) => notification.channel === 'sms',
  );
  assert.ok(fallback);
  assert.equal(fallback.status, 'delivered');
  assert.equal(state.mockMessages.length, 1);
});

test('restart recovery returns stale processing notifications to the durable queue', async () => {
  let captured;
  await recoverInterruptedNotifications(
    {
      notifications: {
        async updateMany(filter, update) {
          captured = { filter, update };
          return { modifiedCount: 1 };
        },
      },
    },
    instant('2026-12-14T12:00:00.000Z'),
    120000,
  );
  assert.equal(captured.filter.status, 'processing');
  assert.equal(captured.filter.$or[0].lockedAt.$lte.toISOString(), '2026-12-14T11:58:00.000Z');
  assert.equal(captured.update.$set.status, 'queued');
  assert.equal(captured.update.$inc.recoveryCount, 1);
});
