/**
 * Automation Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createAutomationModels() {
  // Persist operational switches and timing policy independently of generated sample records.
  return {
    settings: defineCollectionModel('AutomationSettings', 'settings', {
      timezone: String,
      quietHours: Object,
      services: Object,
      updatedAt: Date,
    }),
  };
}
