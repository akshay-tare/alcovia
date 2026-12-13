import { defineCollectionModel } from '../../database/model.factory.js';

export function createQuestionsModels() {
  return {
    questionFlows: defineCollectionModel('QuestionFlow', 'questionFlows', {
      draft: Object,
      publishedFlow: Object,
      publishedAt: Date,
      updatedAt: Date,
    }),
  };
}
