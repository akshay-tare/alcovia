import { defineCollectionModel } from '../../database/model.factory.js';

export function createPaymentsModels() {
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
