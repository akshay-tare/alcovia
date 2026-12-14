/**
 * Questions Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminQuestionsController } from '../../src/controllers/questions/questions.controller.js';
import {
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
