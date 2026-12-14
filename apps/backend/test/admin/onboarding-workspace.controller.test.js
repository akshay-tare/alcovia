/** Tests the Admin read models used by the onboarding directory and detail view. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminWorkspaceController } from '../../src/controllers/admin/core.controller.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

test('admin onboarding directory lists opened journeys without exposing answer payloads', async () => {
  const student = {
    _id: 'student-1',
    name: 'Aarav Sharma',
    stage: 'Active',
    studentCro: 'Neha Iyer',
    firstLoginAt: new Date('2026-12-14T10:00:00.000Z'),
    onboardingResponses: [{ nodeId: 'q1' }, { nodeId: 'q3' }],
    onboardingAnswers: { q1: 'No', q3: ['Coding'] },
  };
  const query = {
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    exec: async () => [student],
  };
  const controller = createAdminWorkspaceController({
    asyncRoute,
    getSettings: async () => ({}),
    models: { students: { find: () => query } },
  });
  const response = mockResponse();
  await controller.getAdminOnboarding({}, response);
  assert.equal(response.body.length, 1);
  assert.equal(response.body[0].responseCount, 2);
  assert.equal(response.body[0].cro, 'Neha Iyer');
  assert.equal(Object.hasOwn(response.body[0], 'onboardingAnswers'), false);
});

test('admin onboarding detail returns saved question and answer labels in order', async () => {
  const student = {
    _id: 'student-1',
    name: 'Aarav Sharma',
    stage: 'Active',
    onboardingFlowVersion: 3,
    onboardingFlowSnapshot: { id: 'student-onboarding', name: 'Published Journey', version: 3 },
    onboardingResponses: [
      {
        nodeId: 'q1',
        questionId: 'Q1',
        title: 'Preparing for an exam?',
        answer: 'No',
        answerLabels: ['No'],
        flowVersion: 3,
        answeredAt: new Date('2026-12-14T10:00:00.000Z'),
      },
    ],
  };
  const controller = createAdminWorkspaceController({
    asyncRoute,
    getSettings: async () => ({}),
    models: {
      students: {
        async findOne() {
          return student;
        },
      },
      questionFlows: {
        async findOne() {
          return null;
        },
      },
    },
  });
  const response = mockResponse();
  await controller.getAdminOnboardingDetail({ params: { studentId: 'student-1' } }, response);
  assert.equal(response.body.flow.name, 'Published Journey');
  assert.equal(response.body.responses[0].title, 'Preparing for an exam?');
  assert.deepEqual(response.body.responses[0].answerLabels, ['No']);
});
