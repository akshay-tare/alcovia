/**
 * Students Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';
import mongoose from 'mongoose';

export function createStudentsModels() {
  // Stage and reminder indexes make scheduler scans bounded and keep lifecycle queries predictable.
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
        firstLoginAt: Date,
        setupCompletedAt: Date,
        onboardingAnswers: mongoose.Schema.Types.Mixed,
        onboardingResponses: [mongoose.Schema.Types.Mixed],
        onboardingFlowSnapshot: mongoose.Schema.Types.Mixed,
        onboardingFlowVersion: Number,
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
