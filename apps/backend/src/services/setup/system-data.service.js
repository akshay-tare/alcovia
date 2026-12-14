/**
 * System Data Service — backend domain service.
 *
 * This module owns reusable workflow rules so callers can share the same state transitions and safeguards.
 */

import { defaultSettings, ensureMessageTemplates } from '../notifications/workflow.service.js';
import { defaultQuestionFlow } from '../questions/question-flow.service.js';

/** Ensure app-owned records exist without replacing any user-configured versions. */
export async function ensureSystemData(models, timestamp = new Date()) {
  await ensureMessageTemplates(models);

  await models.settings.updateOne(
    { _id: 'automation' },
    { $setOnInsert: { ...defaultSettings, updatedAt: timestamp } },
    { upsert: true },
  );

  await models.questionFlows.updateOne(
    { _id: 'student-onboarding' },
    {
      $setOnInsert: {
        draft: defaultQuestionFlow,
        publishedFlow: defaultQuestionFlow,
        publishedAt: timestamp,
        updatedAt: timestamp,
      },
    },
    { upsert: true },
  );
}
