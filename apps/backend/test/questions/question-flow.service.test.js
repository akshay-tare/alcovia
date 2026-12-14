/**
 * Question Flow Service Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currentQuestion,
  defaultQuestionFlow,
  validateQuestionFlow,
} from '../../src/services/questions/question-flow.service.js';

test('published default branching never shows exam questions after a No answer', () => {
  const flow = validateQuestionFlow(defaultQuestionFlow, { requireReachable: true });
  assert.equal(currentQuestion(flow).key, 'examPreparation');
  assert.equal(currentQuestion(flow, { q1: 'No' }).key, 'interests');
  assert.equal(currentQuestion(flow, { q1: 'Yes' }).key, 'exam');
  assert.equal(currentQuestion(flow, { q1: 'No', q3: ['Coding'] }), null);
});

test('question flow validation rejects invalid routes, loops, and unreachable published nodes', () => {
  const invalidTarget = structuredClone(defaultQuestionFlow);
  invalidTarget.nodes.find((node) => node.id === 'q1').options[0].nextNodeId = 'missing';
  assert.throws(() => validateQuestionFlow(invalidTarget), /missing node/);

  const loop = structuredClone(defaultQuestionFlow);
  loop.nodes.find((node) => node.id === 'q1').options[0].nextNodeId = 'q1';
  assert.throws(() => validateQuestionFlow(loop), /cannot contain loops/);

  const unreachable = structuredClone(defaultQuestionFlow);
  unreachable.nodes.push({
    id: 'q4',
    type: 'question',
    title: 'Extra?',
    answerType: 'single',
    options: [
      { id: 'a', label: 'A', value: 'a', nextNodeId: 'end' },
      { id: 'b', label: 'B', value: 'b', nextNodeId: 'end' },
    ],
    x: 0,
    y: 0,
  });
  assert.throws(
    () => validateQuestionFlow(unreachable, { requireReachable: true }),
    /Connect every node/,
  );
});

test('multi-select answers must share one next step', () => {
  const flow = structuredClone(defaultQuestionFlow);
  const interests = flow.nodes.find((node) => node.id === 'q3');
  interests.options[0].nextNodeId = 'end';
  interests.options[1].nextNodeId = 'q2';
  assert.throws(() => validateQuestionFlow(flow), /must route all answers/);
});
