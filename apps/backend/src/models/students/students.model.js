/**
 * Students Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createStudentsModels() {
  const studentIndexes = [
    [{ parentEmail: 1 }],
    [{ email: 1 }],
    [{ studentPhone: 1 }],
    [{ stage: 1, updatedAt: -1 }],
    [{ stage: 1, reminderEscalatedAt: 1, onboardingStartedAt: 1 }],
    [{ stage: 1, appReminderEscalatedAt: 1, appInstallStartedAt: 1 }],
  ];

  return {
    students: defineCollectionModel(
      'Student',
      'students',
      {
        name: String,
        email: String,
        parentName: String,
        parentEmail: String,
        parentPhone: String,
        studentPhone: String,
        stage: String,
        stageEnteredAt: Date,
        automationPaused: Boolean,
        source: String,
        cro: String,
        parentCro: String,
        studentCro: String,
        createdAt: Date,
        updatedAt: Date,
      },
      studentIndexes,
    ),
  };
}
