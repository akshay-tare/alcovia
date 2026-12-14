/**
 * Questions Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminQuestionsController } from '../../src/controllers/questions/questions.controller.js';
import { createStudentController } from '../../src/controllers/students/students.controller.js';
import {
  currentQuestion,
  defaultQuestionFlow,
  validateQuestionFlow,
} from '../../src/services/questions/question-flow.service.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

test('admin can save a question-flow draft without publishing it', async () => {
  let saved = { publishedFlow: { ...structuredClone(defaultQuestionFlow), version: 3 } };
  const models = {
    questionFlows: {
      async findOne() {
        return structuredClone(saved);
      },
      async updateOne(_filter, update) {
        saved = { ...saved, ...structuredClone(update.$set) };
      },
    },
  };
  const controller = createAdminQuestionsController({
    asyncRoute,
    defaultQuestionFlow,
    models,
    now: () => new Date('2026-12-14T10:00:00.000Z'),
    validateQuestionFlow,
  });
  const draft = structuredClone(defaultQuestionFlow);
  draft.name = 'Parent-approved exam guidance';
  const res = mockResponse();
  await controller.putAdminQuestions(
    { body: { flow: draft }, staffSession: { name: 'Admin' } },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(saved.draft.name, draft.name);
  assert.equal(saved.publishedFlow.version, 3);
});

test('admin publishes only a reachable branching flow and advances its version', async () => {
  let saved = {
    draft: structuredClone(defaultQuestionFlow),
    publishedFlow: { ...structuredClone(defaultQuestionFlow), version: 3 },
  };
  const controller = createAdminQuestionsController({
    asyncRoute,
    defaultQuestionFlow,
    models: {
      questionFlows: {
        async findOne() {
          return structuredClone(saved);
        },
        async updateOne(_filter, update) {
          saved = { ...saved, ...structuredClone(update.$set) };
        },
      },
    },
    now: () => new Date('2026-12-14T10:00:00.000Z'),
    validateQuestionFlow,
  });
  const res = mockResponse();
  await controller.postAdminQuestionsPublish({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(saved.publishedFlow.version, 4);
  assert.ok(saved.publishedAt instanceof Date);
});

test('student starts on the published flow, keeps its version, and saves response details', async () => {
  const student = { _id: 'student-1', name: 'Test Student', onboardingAnswers: {} };
  const published = structuredClone(defaultQuestionFlow);
  published.name = 'Published exam journey';
  published.version = 7;
  published.nodes.find((node) => node.id === 'q1').title = 'Published first question';
  const models = {
    questionFlows: {
      async findOne() {
        return { publishedFlow: published };
      },
    },
    students: {
      async findOne() {
        return structuredClone(student);
      },
      async updateOne(filter, update) {
        if (update.$set?.onboardingFlowSnapshot) {
          student.onboardingFlowSnapshot = structuredClone(update.$set.onboardingFlowSnapshot);
          student.onboardingFlowVersion = update.$set.onboardingFlowVersion;
        }
        if (update.$set?.['onboardingAnswers.q1'] !== undefined) {
          student.onboardingAnswers.q1 = update.$set['onboardingAnswers.q1'];
          student.onboardingResponses ||= [];
          student.onboardingResponses.push(structuredClone(update.$push.onboardingResponses));
        }
        return { matchedCount: 1 };
      },
    },
  };
  const controller = createStudentController({
    asyncRoute,
    automationNow: () => new Date('2026-12-14T10:00:00.000Z'),
    currentQuestion,
    defaultQuestionFlow,
    getSettings: async () => ({}),
    istDayKey: () => '2026-12-14',
    models,
    now: () => new Date('2026-12-14T10:00:00.000Z'),
    publicStudent: (value) => value,
    randomUUID: () => 'id',
  });

  const opened = mockResponse();
  await controller.getStudentQuestionFlow({ studentId: 'student-1' }, opened);
  assert.equal(opened.body.flow.name, 'Published exam journey');
  assert.equal(opened.body.flow.version, 7);
  assert.equal(opened.body.question.title, 'Published first question');

  // A later publish must not change the journey already opened by this student.
  published.version = 8;
  published.nodes.find((node) => node.id === 'q1').title = 'Newly published question';
  const answered = mockResponse();
  await controller.postStudentQuestionFlowAnswer(
    { studentId: 'student-1', body: { nodeId: 'q1', answer: 'No' } },
    answered,
  );
  assert.equal(answered.statusCode, 200);
  assert.equal(answered.body.question.id, 'q3');
  assert.equal(student.onboardingResponses[0].title, 'Published first question');
  assert.equal(student.onboardingResponses[0].answerLabels[0], 'No');
  assert.equal(student.onboardingResponses[0].flowVersion, 7);
});
