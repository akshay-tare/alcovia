/**
 * Admin Onboarding Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminOnboardingController } from '../../src/controllers/admin/admin-onboarding.controller.js';
import { isEmail, isIndianPhone } from '../../src/services/notifications/workflow.service.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

test('admin trial grant uses the common onboarding pipeline and validates parent contact', async () => {
  let pipelineInput;
  const contactUpdates = [];
  const controller = createAdminOnboardingController({
    asyncRoute,
    clientBaseUrl: () => 'https://client.example.com',
    createPaymentPipeline: async (input) => {
      pipelineInput = input;
      return { payment: { _id: 'payment-trial' }, studentId: 'student-trial', duplicate: false };
    },
    isEmail,
    isIndianPhone,
    models: {
      contactIssues: {
        async updateOne(...args) {
          contactUpdates.push(args);
        },
      },
    },
    notifyQueueFailure: async () => {},
    processQueue: async () => {},
    now: () => new Date('2026-12-14T10:00:00.000Z'),
  });

  const res = mockResponse();
  await controller.postAdminStudentsTrial(
    {
      body: {
        idempotencyKey: 'trial-request-1234',
        parent: { name: 'Asha Rao', email: 'asha@example.com', phone: '+919876543210' },
        studentName: 'Riya Rao',
        cro: 'Neha Iyer',
      },
    },
    res,
  );
  assert.equal(res.statusCode, 201);
  assert.equal(pipelineInput.status, 'trial');
  assert.equal(pipelineInput.source, 'trial');
  assert.equal(pipelineInput.amount, 0);
  assert.equal(pipelineInput.idempotencyKey, 'trial:trial-request-1234');
  assert.equal(pipelineInput.cro, 'Neha Iyer');
  assert.equal(res.body.studentId, 'student-trial');
  assert.equal(contactUpdates.length, 1);
});

test('admin manual resend generates a fresh parent link only for pending onboarding', async () => {
  const sent = [];
  const student = {
    _id: 'student-pending',
    source: 'payment',
    stage: 'Parent onboarding',
    name: 'Riya Rao',
    parentName: 'Asha Rao',
    parentEmail: 'asha@example.com',
    parentPhone: '+919876543210',
  };
  const controller = createAdminOnboardingController({
    asyncRoute,
    clientBaseUrl: () => 'https://client.example.com',
    models: {
      students: {
        async findOne(filter) {
          assert.equal(filter.stage, 'Parent onboarding');
          return student;
        },
      },
    },
    processQueue: async () => {},
    sendParentOnboardingLink: async (_models, value) => sent.push(value),
    notifyQueueFailure: async () => {},
    randomUUID: () => 'manual-resend-id',
  });
  const res = mockResponse();
  await controller.postAdminStudentsBystudentIdResend({ params: { studentId: student._id } }, res);
  assert.equal(res.statusCode, 202);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].studentId, student._id);
  assert.equal(sent[0].dedupePrefix, 'manual-resend:manual-resend-id');
  assert.equal(sent[0].parent.email, student.parentEmail);
});

test('admin manual resend rejects students who already advanced past parent onboarding', async () => {
  const controller = createAdminOnboardingController({
    asyncRoute,
    models: {
      students: {
        async findOne() {
          return null;
        },
      },
    },
  });
  const res = mockResponse();
  await controller.postAdminStudentsBystudentIdResend(
    { params: { studentId: 'active-student' } },
    res,
  );
  assert.equal(res.statusCode, 404);
});
