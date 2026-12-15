/**
 * Staff Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createStaffModels() {
  // CRO accounts, staff sessions, and staff notifications remain separate from client identities.
  return {
    croUsers: defineCollectionModel(
      'CroUser',
      'croUsers',
      {
        name: String,
        email: { type: String, lowercase: true, trim: true },
        status: String,
        createdAt: Date,
        updatedAt: Date,
      },
      [[{ email: 1 }, { unique: true }]],
    ),
    sessions: defineCollectionModel(
      'StaffSession',
      'sessions',
      {
        role: String,
        croId: String,
        onboardingTokenId: String,
        name: String,
        email: String,
        tokenHash: String,
        createdAt: Date,
        expiresAt: Date,
      },
      [
        [{ tokenHash: 1 }, { unique: true }],
        [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
      ],
    ),
    staffNotifications: defineCollectionModel(
      'StaffNotification',
      'staffNotifications',
      {
        audience: String,
        croId: String,
        read: Boolean,
        createdAt: Date,
      },
      [[{ audience: 1, croId: 1, createdAt: -1 }], [{ audience: 1, read: 1, createdAt: -1 }]],
    ),
  };
}
