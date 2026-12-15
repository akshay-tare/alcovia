/**
 * Client Onboarding Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnboardingController } from '../../src/controllers/onboarding/client-onboarding.controller.js';
import {
  hash,
  isEmail,
  isIndianPhone,
  normalizeEmail,
  normalizePhone,
} from '../../src/services/notifications/workflow.service.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

test('student profile submission queues app links for parent and student and transitions to install stage', async () => {
  const queued = [];
  const accessTokens = [];
  const sessions = [];
  const updates = [];
  let id = 0;
  const token = {
    _id: 'onboarding-token',
    studentId: 'student-1',
    verifiedAt: new Date(),
    status: 'active',
  };
  const student = {
    _id: 'student-1',
    name: 'New student',
    parentName: 'Asha Rao',
    parentEmail: 'asha@example.com',
    parentPhone: '+919876543210',
    parentSubmittedAt: new Date(),
    stage: 'Student details',
    firstLoginAt: null,
  };
  const models = {
    students: {
      async findOne(filter) {
        if (filter?._id?.$ne) return null;
        return structuredClone(student);
      },
      async updateOne(filter, update) {
        updates.push({ filter, update });
        return { matchedCount: 1 };
      },
    },
    onboardingTokens: {
      async updateOne(filter, update) {
        updates.push({ filter, update });
        return { matchedCount: 1 };
      },
    },
    sessions: {
      async findOne(filter) {
        return filter.tokenHash === hash('verified-browser') &&
          filter.role === 'parent-onboarding' &&
          filter.onboardingTokenId === token._id
          ? { _id: 'grant' }
          : null;
      },
      async insertOne(value) {
        sessions.push(value);
      },
    },
    appAccessTokens: {
      async insertOne(value) {
        accessTokens.push(value);
      },
    },
  };
  const controller = createOnboardingController({
    asyncRoute,
    client: {
      startSession: () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }),
    },
    clientBaseUrl: () => 'https://alcovia-app.example.com',
    enqueueOtp: async () => {},
    hash,
    isEmail,
    isIndianPhone,
    makeOtp: () => '123456',
    makeToken: () => `opaque-access-token-${++id}-xxxxxxxxxxxxxxxx`,
    models,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async () => {},
    notifyQueueFailure: async () => {},
    now: () => new Date('2026-12-14T10:00:00.000Z'),
    processQueue: async () => {},
    queueNotification: async (_models, notification) => queued.push(notification),
    randomUUID: () => `record-${++id}`,
    validToken: async () => token,
  });
  const res = mockResponse();
  await controller.postOnboardingBytokenStudent(
    {
      params: { token: 'opaque-onboarding-link' },
      get: () => 'Bearer verified-browser',
      body: { name: 'Riya Rao', grade: 'Grade 8', phone: '9876501234', consent: true },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.stage, 'App install');
  assert.equal(queued.length, 5);
  assert.ok(queued.every((item) => item.action === 'app-download'));
  assert.ok(queued.every((item) => item.respectQuietHours === false));
  assert.deepEqual(
    queued
      .filter((item) => item.recipient.address === 'asha@example.com')
      .map((item) => item.channel)
      .sort(),
    ['email'],
  );
  assert.deepEqual(
    queued
      .filter((item) => item.recipient.address === '+919876543210')
      .map((item) => item.channel)
      .sort(),
    ['sms', 'whatsapp'],
  );
  assert.deepEqual(
    queued
      .filter((item) => item.recipient.address === '+919876501234')
      .map((item) => item.channel)
      .sort(),
    ['sms', 'whatsapp'],
  );
  assert.ok(
    queued.every((item) =>
      item.actionUrl.startsWith('https://alcovia-app.example.com/app-access/?token='),
    ),
  );
  assert.ok(queued.every((item) => !item.actionUrl.includes('student-onboarding')));
  assert.deepEqual(accessTokens.map((item) => item.role).sort(), ['parent', 'student']);
  assert.ok(accessTokens.every((item) => item.tokenHash && item.phone));
  assert.equal(sessions.filter((session) => session.role === 'parent').length, 1);
  assert.ok(updates.some(({ update }) => update.$set?.stage === 'App install'));
});

test('a verified link alone cannot submit from another browser', async () => {
  const controller = createOnboardingController({
    asyncRoute,
    models: {},
    validToken: async () => ({ _id: 'token-1', studentId: 'student-1', verifiedAt: new Date() }),
  });
  const res = mockResponse();
  await controller.postOnboardingBytokenStudent(
    { params: { token: 'copied-link' }, body: {} },
    res,
  );
  assert.equal(res.statusCode, 403);
});

test('student onboarding rejects missing, invalid and already registered mobile numbers', async () => {
  const student = { _id: 'child', parentPhone: '+919876543210', parentSubmittedAt: new Date() };
  const controller = createOnboardingController({
    asyncRoute,
    hash,
    isIndianPhone,
    normalizePhone,
    now: () => new Date(),
    validToken: async () => ({ _id: 'token', studentId: 'child', verifiedAt: new Date() }),
    models: {
      sessions: { findOne: async () => ({ _id: 'grant' }) },
      students: { findOne: async (filter) => (filter._id?.$ne ? { _id: 'other' } : student) },
    },
  });
  for (const [phone, status] of [
    [undefined, 400],
    ['', 400],
    ['1234567890', 400],
    ['9876543210', 409],
    ['9876501234', 409],
  ]) {
    const res = mockResponse();
    await controller.postOnboardingBytokenStudent(
      {
        params: { token: 'token' },
        get: () => 'Bearer grant',
        body: { name: 'Riya', grade: 'Grade 8', consent: true, phone },
      },
      res,
    );
    assert.equal(res.statusCode, status, `phone ${String(phone)}`);
  }
});

test('parent onboarding cannot be submitted before phone verification', async () => {
  const controller = createOnboardingController({
    asyncRoute,
    models: {},
    validToken: async () => ({ _id: 'token-1', studentId: 'student-1' }),
    isEmail,
    normalizeEmail,
    now: () => new Date(),
    notifyAssignedCro: async () => {},
  });
  const res = mockResponse();
  await controller.postOnboardingBytokenParent(
    {
      params: { token: 'opaque-onboarding-link' },
      body: { name: 'Asha', email: 'asha@example.com', relationship: 'Mother' },
    },
    res,
  );
  assert.equal(res.statusCode, 403);
  assert.match(res.body.error, /Verify the payment mobile number/);
});

test('invalid or expired parent onboarding links return an expired-link response', async () => {
  let lookup;
  const controller = createOnboardingController({
    asyncRoute,
    hash,
    models: {
      onboardingTokens: {
        async findOne(filter) {
          lookup = filter;
          return null;
        },
      },
    },
    now: () => new Date('2026-12-14T10:00:00.000Z'),
  });
  const res = mockResponse();
  await controller.getOnboardingBytoken({ params: { token: 'expired-secret-token' } }, res);
  assert.equal(res.statusCode, 410);
  assert.equal(lookup.tokenHash, hash('expired-secret-token'));
  assert.deepEqual(lookup.status.$in, ['active', 'completed']);
  assert.ok(lookup.expiresAt.$gt instanceof Date);
});
