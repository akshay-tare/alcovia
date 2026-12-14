/**
 * Engagement Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import mongoose from 'mongoose';
import { defineCollectionModel } from '../../database/model.factory.js';

export function createEngagementModels() {
  // Sessions and study logs are durable inputs for reminders, parent dashboards, and CRO review.
  return {
    studyLogs: defineCollectionModel(
      'StudyLog',
      'studyLogs',
      {
        studentId: mongoose.Schema.Types.Mixed,
        createdAt: Date,
        minutes: Number,
      },
      [[{ studentId: 1, createdAt: -1 }]],
    ),
    engagementDaily: defineCollectionModel(
      'EngagementDaily',
      'engagementDaily',
      {
        studentId: mongoose.Schema.Types.Mixed,
        dayKey: String,
      },
      [[{ studentId: 1, dayKey: 1 }, { unique: true }]],
    ),
    mentorSessions: defineCollectionModel(
      'MentorSession',
      'mentorSessions',
      {
        studentId: String,
        startsAt: Date,
        status: String,
        createdAt: Date,
        updatedAt: Date,
      },
      [[{ startsAt: 1, status: 1 }], [{ studentId: 1, startsAt: 1 }]],
    ),
  };
}
