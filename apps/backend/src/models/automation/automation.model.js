import { defineCollectionModel } from '../../database/model.factory.js';

export function createAutomationModels() {
  return {
    settings: defineCollectionModel('AutomationSettings', 'settings', {
      timezone: String,
      quietHours: Object,
      services: Object,
      updatedAt: Date,
    }),
  };
}
