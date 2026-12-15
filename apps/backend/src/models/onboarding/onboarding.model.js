/**
 * Onboarding Model — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { defineCollectionModel } from '../../database/model.factory.js';

export function createOnboardingModels() {
  // Store only token hashes so a database read cannot reveal a usable secure onboarding URL.
  return {
    onboardingTokens: defineCollectionModel(
      'OnboardingToken',
      'onboardingTokens',
      {
        tokenHash: String,
        studentId: String,
        recipient: Object,
        flow: String,
        status: String,
        expiresAt: Date,
        createdAt: Date,
      },
      [
        [{ tokenHash: 1 }, { unique: true }],
        // Expired parent links must remain matchable for replacement requests.
        // Authorization still checks expiresAt on every use.
      ],
    ),
    otpChallenges: defineCollectionModel(
      'OtpChallenge',
      'otpChallenges',
      {
        flow: String,
        email: String,
        phone: String,
        codeHash: String,
        accessTokenHash: String,
        expiresAt: Date,
        consumedAt: Date,
        createdAt: Date,
      },
      [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
    ),
    appAccessTokens: defineCollectionModel(
      'AppAccessToken',
      'appAccessTokens',
      {
        tokenHash: String,
        studentId: String,
        role: String,
        phone: String,
        expiresAt: Date,
        createdAt: Date,
      },
      [
        [{ tokenHash: 1 }, { unique: true }],
        [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
      ],
    ),
  };
}
