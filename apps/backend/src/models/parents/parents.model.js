/**
 * Parents Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createParentsModels() {
  // Parent identity is indexed separately from student identity because families can have several student records.
  return {
    parents: defineCollectionModel('Parent', 'parents', {
      name: String,
      email: String,
      phone: String,
      createdAt: Date,
      updatedAt: Date,
    }),
    linkRequests: defineCollectionModel(
      'LinkRequest',
      'linkRequests',
      {
        studentId: String,
        status: String,
        createdAt: Date,
        sentAt: Date,
      },
      [
        [
          { studentId: 1, status: 1 },
          { unique: true, partialFilterExpression: { status: 'pending' } },
        ],
      ],
    ),
  };
}
