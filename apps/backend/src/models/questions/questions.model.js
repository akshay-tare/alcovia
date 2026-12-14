/**
 * Questions Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createQuestionsModels() {
  // Keep draft and published question flow documents distinct so edits cannot interrupt active onboarding.
  return {
    questionFlows: defineCollectionModel('QuestionFlow', 'questionFlows', {
      draft: Object,
      publishedFlow: Object,
      publishedAt: Date,
      updatedAt: Date,
    }),
  };
}
