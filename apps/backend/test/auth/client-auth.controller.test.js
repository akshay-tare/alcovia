/**
 * Client Auth Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createClientAuthController } from '../../src/controllers/auth/client-auth.controller.js';
import {
  hash,
  isIndianPhone,
  normalizePhone,
} from '../../src/services/notifications/workflow.service.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

function authHarness(role = 'student') {
  const challengeRows = [];
  const sessions = [];
  const outbound = [];
  const updates = [];
  const student = {
    _id: 'student-1',
    name: 'Riya Rao',
    stage: 'App install',
    source: 'payment',
    parentPhone: '+919876543210',
    studentPhone: '+919876501234',
    appInstalledAt: null,
    firstLoginAt: null,
  };
  const code = '483902';
  let id = 0;
  const models = {
    appAccessTokens: {
      async findOne() {
        return null;
      },
    },
    students: {
      async findOne(filter) {
        if (filter.studentPhone && role !== 'student') return null;
        if (filter.parentPhone && role !== 'parent') return null;
        return structuredClone(student);
      },
      async updateOne(_filter, update) {
        updates.push(update);
        Object.assign(student, structuredClone(update.$set || {}));
        return { matchedCount: 1 };
      },
    },
    otpChallenges: {
      async countDocuments() {
        return 0;
      },
      async insertOne(challenge) {
        challengeRows.push(challenge);
      },
      async findOne() {
        return structuredClone(challengeRows.at(-1) || null);
      },
      async updateOne(_filter, update) {
        updates.push(update);
        Object.assign(challengeRows.at(-1), structuredClone(update.$set || {}));
      },
    },
    sessions: {
      async insertOne(session) {
        sessions.push(session);
      },
    },
    notifications: {
      async updateMany(filter, update) {
        updates.push({ filter, update });
      },
    },
  };
  const controller = createClientAuthController({
    asyncRoute,
    enqueueOtp: async (_models, value) => outbound.push(value),
    hash,
    isIndianPhone,
    makeOtp: () => code,
    makeToken: () => 'signed-session-token',
    models,
    normalizePhone,
    notifyAssignedCro: async () => {},
    notifyQueueFailure: async () => {},
    now: () => new Date(),
    processQueue: async () => {},
    publicStudent: (value) => ({
      _id: value._id,
      stage: value.stage,
      firstLoginAt: value.firstLoginAt,
    }),
    randomUUID: () => `record-${++id}`,
  });
  return { controller, student, challengeRows, sessions, outbound, updates, code };
}

test('registered student OTP is private, delivered by SMS and WhatsApp, and activates first login', async () => {
  const { controller, student, challengeRows, sessions, outbound, updates, code } =
    authHarness('student');
  const request = mockResponse();
  await controller.postAuthOtpRequest({ body: { role: 'student', phone: '9876501234' } }, request);
  assert.equal(request.statusCode, 202);
  assert.equal(JSON.stringify(request.body).includes(code), false);
  assert.equal(challengeRows[0].role, 'student');
  assert.equal(challengeRows[0].phone, '+919876501234');
  assert.equal(challengeRows[0].codeHash, hash(code));
  assert.equal(outbound.length, 1);
  assert.equal(outbound[0].student._id, student._id);
  assert.equal(outbound[0].phone, '+919876501234');
  assert.equal(outbound[0].code, code);

  const verify = mockResponse();
  await controller.postAuthOtpVerify(
    { body: { role: 'student', phone: '+919876501234', code } },
    verify,
  );
  assert.equal(verify.statusCode, 200);
  assert.equal(verify.body.token, 'signed-session-token');
  assert.equal(verify.body.student._id, student._id);
  assert.equal(student.stage, 'Active');
  assert.ok(student.firstLoginAt instanceof Date);
  assert.equal(sessions[0].role, 'student');
  assert.equal(sessions[0].studentId, student._id);
  assert.ok(updates.some((entry) => entry.update?.$set?.skipReason === 'Student logged in'));
});

test('parent role verifies against the parent mobile and creates a parent session without activating the student', async () => {
  const { controller, student, challengeRows, sessions, outbound, code } = authHarness('parent');
  const request = mockResponse();
  await controller.postAuthOtpRequest({ body: { role: 'parent', phone: '9876543210' } }, request);
  assert.equal(request.statusCode, 202);
  assert.equal(challengeRows[0].role, 'parent');
  assert.equal(challengeRows[0].phone, '+919876543210');
  assert.equal(outbound[0].phone, '+919876543210');

  const verify = mockResponse();
  await controller.postAuthOtpVerify(
    { body: { role: 'parent', phone: '+919876543210', code } },
    verify,
  );
  assert.equal(verify.statusCode, 200);
  assert.equal(verify.body.role, 'parent');
  assert.equal(sessions[0].role, 'parent');
  assert.equal(student.stage, 'App install');
  assert.equal(student.firstLoginAt, null);
});

test('a phone number that is not registered for the selected role cannot request an OTP', async () => {
  const { controller, challengeRows, outbound } = authHarness('student');
  const res = mockResponse();
  await controller.postAuthOtpRequest({ body: { role: 'parent', phone: '+919876543210' } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(challengeRows.length, 0);
  assert.equal(outbound.length, 0);
});

test('an OTP issued before a student mobile change cannot create a session', async () => {
  const { controller, student, sessions, code } = authHarness('student');
  const request = mockResponse();
  await controller.postAuthOtpRequest({ body: { role: 'student', phone: '9876501234' } }, request);
  student.studentPhone = '+919988776655';
  const verify = mockResponse();
  await controller.postAuthOtpVerify(
    { body: { role: 'student', phone: '9876501234', code } },
    verify,
  );
  assert.equal(verify.statusCode, 401);
  assert.equal(sessions.length, 0);
});
