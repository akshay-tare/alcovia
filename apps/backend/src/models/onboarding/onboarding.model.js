import { defineCollectionModel } from '../../database/model.factory.js';

export function createOnboardingModels() {
  return {
    onboardingTokens: defineCollectionModel(
      'OnboardingToken',
      'onboardingTokens',
      {
        tokenHash: String,
        flow: String,
        status: String,
        expiresAt: Date,
        createdAt: Date,
      },
      [
        [{ tokenHash: 1 }, { unique: true }],
        [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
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
        expiresAt: Date,
        consumedAt: Date,
        createdAt: Date,
      },
      [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
    ),
  };
}
