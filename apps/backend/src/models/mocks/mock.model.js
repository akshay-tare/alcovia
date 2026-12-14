/**
 * Mock Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import mongoose from 'mongoose';
import { defineCollectionModel } from '../../database/model.factory.js';

export function createMockModels() {
  // Mock accounts and inbox messages are persistent so receiver previews survive app restarts.
  return {
    mockAccounts: defineCollectionModel(
      'MockAccount',
      'mockAccounts',
      {
        channel: String,
        addressKey: String,
        createdAt: Date,
      },
      [[{ channel: 1, addressKey: 1 }, { unique: true }]],
    ),
    mockMessages: defineCollectionModel(
      'MockMessage',
      'mockMessages',
      {
        accountId: mongoose.Schema.Types.Mixed,
        notificationId: String,
        createdAt: Date,
        channel: String,
      },
      [
        [{ accountId: 1, createdAt: -1 }],
        [
          { notificationId: 1 },
          { unique: true, partialFilterExpression: { notificationId: { $type: 'string' } } },
        ],
      ],
    ),
  };
}
