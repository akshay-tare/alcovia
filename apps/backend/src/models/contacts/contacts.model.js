/**
 * Contacts Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createContactsModels() {
  // Store contact issues separately so Admin resolution can be audited without changing the source record.
  return {
    contactIssues: defineCollectionModel(
      'ContactIssue',
      'contactIssues',
      {
        idempotencyKey: String,
        source: String,
        parentName: String,
        parentEmail: String,
        parentPhone: String,
        invalidFields: [String],
        reason: String,
        status: String,
        createdAt: Date,
        updatedAt: Date,
        resolvedAt: Date,
      },
      [[{ idempotencyKey: 1 }, { unique: true }], [{ status: 1, createdAt: -1 }]],
    ),
  };
}
