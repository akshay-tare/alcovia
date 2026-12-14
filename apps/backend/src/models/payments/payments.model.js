/**
 * Payments Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createPaymentsModels() {
  // The unique idempotency key is the database guard against duplicate payment callbacks.
  return {
    payments: defineCollectionModel(
      'Payment',
      'payments',
      {
        idempotencyKey: String,
        status: String,
        amount: Number,
        createdAt: Date,
        updatedAt: Date,
      },
      [[{ idempotencyKey: 1 }, { unique: true }], [{ createdAt: -1 }]],
    ),
  };
}
