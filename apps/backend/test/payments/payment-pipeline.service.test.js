/**
 * Payment Pipeline Service Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaymentPipelineService } from '../../src/services/payments/payment-pipeline.service.js';

function paymentModels() {
  const records = new Map();
  let nextId = 0;
  const models = {
    payments: {
      async findOne({ idempotencyKey }) {
        return structuredClone(records.get(idempotencyKey) || null);
      },
      async insertOne(payment) {
        if (records.has(payment.idempotencyKey)) {
          const error = new Error('duplicate idempotency key');
          error.code = 11000;
          throw error;
        }
        records.set(payment.idempotencyKey, structuredClone(payment));
      },
      async updateOne({ _id }, update) {
        const payment = [...records.values()].find((row) => row._id === _id);
        Object.assign(payment, structuredClone(update.$set));
      },
    },
  };
  const calls = { onboarding: [], croNotices: [], sessions: 0 };
  const pipeline = createPaymentPipelineService({
    models,
    client: {
      startSession() {
        calls.sessions++;
        return { withTransaction: async (work) => work(), endSession: async () => {} };
      },
    },
    beginParentOnboarding: async (_models, input) => {
      calls.onboarding.push(input);
      return { studentId: `student-${++nextId}` };
    },
    chooseCroForPayment: async () => 'Neha Iyer',
    notifyAssignedCro: async (...args) => calls.croNotices.push(args),
    normalizeEmail: (value) => String(value).trim().toLowerCase(),
    normalizePhone: (value) => `+91${String(value).replace(/\D/g, '').slice(-10)}`,
    now: () => new Date('2026-12-14T10:00:00.000Z'),
    randomUUID: () => `payment-${nextId + 1}`,
  });
  return { pipeline, calls, records };
}

const paymentRequest = (overrides = {}) => ({
  idempotencyKey: 'checkout:order-1234',
  status: 'captured',
  amount: 19900,
  parent: { name: 'Asha Rao', email: 'ASHA@example.com', phone: '9876543210' },
  studentName: 'Riya Rao',
  clientUrl: 'https://client.example.com',
  ...overrides,
});

test('concurrent retries with the same payment key create one onboarding pipeline', async () => {
  const { pipeline, calls, records } = paymentModels();
  const results = await Promise.all([pipeline(paymentRequest()), pipeline(paymentRequest())]);
  assert.equal(records.size, 1);
  assert.equal(calls.onboarding.length, 1);
  assert.equal(calls.sessions, 2);
  assert.equal(calls.croNotices.length, 1);
  assert.equal(results.filter((result) => result.duplicate).length, 1);
  assert.equal(results[0].studentId, results[1].studentId);
  assert.equal(calls.onboarding[0].source, 'payment');
  assert.equal(calls.onboarding[0].cro, 'Neha Iyer');
});

test('trial and captured payments enter onboarding, while failed payments do not', async () => {
  const { pipeline, calls } = paymentModels();
  const trial = await pipeline(
    paymentRequest({
      idempotencyKey: 'trial:request-1234',
      status: 'trial',
      amount: 0,
      source: 'trial',
      cro: 'Rohit Mehta',
    }),
  );
  const failed = await pipeline(
    paymentRequest({
      idempotencyKey: 'payment:failed-1234',
      status: 'failed',
    }),
  );
  assert.equal(trial.payment.status, 'trial');
  assert.equal(calls.onboarding.length, 1);
  assert.equal(calls.onboarding[0].source, 'trial');
  assert.equal(calls.onboarding[0].cro, 'Rohit Mehta');
  assert.equal(failed.studentId, undefined);
  assert.equal(calls.croNotices.length, 1);
});
