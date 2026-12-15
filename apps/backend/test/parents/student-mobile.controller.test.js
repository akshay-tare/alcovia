import test from 'node:test';
import assert from 'node:assert/strict';
import { createParentController } from '../../src/controllers/parents/parents.controller.js';
import {
  isIndianPhone,
  normalizePhone,
} from '../../src/services/notifications/workflow.service.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

function harness(phone = '+919876501234') {
  const students = [
    { _id: 'anchor', parentPhone: '+919876543210' },
    { _id: 'child', parentPhone: '+919876543210', studentPhone: phone },
    { _id: 'other', parentPhone: '+919812345678', studentPhone: '+919812345679' },
  ];
  const revoked = [];
  let ended = false;
  const session = {
    withTransaction: async (fn) => fn(),
    endSession: async () => {
      ended = true;
    },
  };
  const revoke = (collection) => ({
    deleteMany: async (filter, options) => {
      assert.equal(options.session, session);
      revoked.push({ collection, filter });
    },
  });
  const models = {
    students: {
      async findOne(filter) {
        if (filter._id?.$ne)
          return (
            students.find(
              (s) =>
                s._id !== filter._id.$ne &&
                filter.$or.some((condition) =>
                  Object.entries(condition).every(([key, value]) => s[key] === value),
                ),
            ) || null
          );
        return (
          students.find(
            (s) =>
              s._id === filter._id && (!filter.parentPhone || s.parentPhone === filter.parentPhone),
          ) || null
        );
      },
      async updateOne(filter, update, options) {
        assert.equal(options.session, session);
        const student = students.find(
          (s) => s._id === filter._id && s.parentPhone === filter.parentPhone,
        );
        Object.assign(student, update.$set);
        return { matchedCount: 1 };
      },
    },
    sessions: revoke('sessions'),
    otpChallenges: revoke('otpChallenges'),
    appAccessTokens: revoke('appAccessTokens'),
  };
  const controller = createParentController({
    asyncRoute,
    models,
    client: { startSession: () => session },
    isIndianPhone,
    normalizePhone,
    now: () => new Date(),
  });
  const update = async (studentId, mobile) => {
    const res = mockResponse();
    await controller.updateStudentMobile(
      { parentStudentId: 'anchor', params: { studentId }, body: { phone: mobile } },
      res,
    );
    return res;
  };
  return { update, students, revoked, ended: () => ended };
}

test('a parent can add or change a linked student mobile and revoke old access', async () => {
  for (const oldPhone of ['', '+919876501234']) {
    const h = harness(oldPhone);
    const res = await h.update('child', '9988776655');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.phone, '+919988776655');
    assert.equal(h.students[1].studentPhone, res.body.phone);
    assert.deepEqual(
      h.revoked.map((r) => r.collection),
      ['sessions', 'otpChallenges', 'appAccessTokens'],
    );
    assert.ok(
      h.revoked.every(({ filter }) => filter.studentId === 'child' && filter.role === 'student'),
    );
    assert.equal(h.ended(), true);
  }
});

test('invalid, duplicate and other-family numbers or records cannot be changed', async () => {
  const h = harness();
  assert.equal((await h.update('child', '')).statusCode, 400);
  assert.equal((await h.update('child', '1234567890')).statusCode, 400);
  assert.equal((await h.update('other', '9988765432')).statusCode, 404);
  assert.equal((await h.update('child', '9812345679')).statusCode, 409);
  assert.equal((await h.update('child', '9876543210')).statusCode, 409);
  assert.equal((await h.update('child', '9812345678')).statusCode, 409);
  assert.equal(h.students[1].studentPhone, '+919876501234');
  assert.deepEqual(h.revoked, []);
});

test('saving the same number leaves sessions intact', async () => {
  const h = harness();
  assert.equal((await h.update('child', '9876501234')).statusCode, 200);
  assert.deepEqual(h.revoked, []);
  assert.equal(h.ended(), false);
});
