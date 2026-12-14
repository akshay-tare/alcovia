/**
 * Notifications Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import mongoose from 'mongoose';
import { defineCollectionModel } from '../../database/model.factory.js';

export function createNotificationsModels() {
  // Delivery state and dedupe indexes let workers retry safely after a crash or provider failure.
  return {
    notifications: defineCollectionModel(
      'Notification',
      'notifications',
      {
        studentId: mongoose.Schema.Types.Mixed,
        channel: String,
        status: String,
        scheduledAt: Date,
        createdAt: Date,
        updatedAt: Date,
        dedupeKey: String,
        retryHistory: [mongoose.Schema.Types.Mixed],
      },
      [
        [
          { dedupeKey: 1 },
          { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
        ],
        [{ status: 1, scheduledAt: 1, channel: 1 }],
        [{ status: 1, lockedAt: 1 }],
        [{ studentId: 1, createdAt: -1 }],
        [{ studentId: 1, sentAt: -1 }],
      ],
    ),
    messageTemplates: defineCollectionModel('MessageTemplate', 'messageTemplates', {
      name: String,
      channels: [String],
      active: Boolean,
      createdAt: Date,
      updatedAt: Date,
    }),
  };
}
