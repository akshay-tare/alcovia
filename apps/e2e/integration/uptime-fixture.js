/**
 * Uptime Fixture — integration test fixture
 *
 * Long-lived service checks share lifecycle state so the test can detect process restarts and persistent-data loss.
 */

import { execFileSync } from 'node:child_process';
import { composeArgs } from './docker.js';

export function makeParentReminderDue(studentId) {
  const script = `
    import mongoose from 'mongoose';
    await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB });
    const id = ${JSON.stringify(studentId)};
    const simulatedAt = new Date();
    simulatedAt.setUTCHours(10, 0, 0, 0);
    const dueOrigin = new Date(simulatedAt.getTime() - 6 * 60 * 60 * 1000);
    const result = await mongoose.connection.db.collection('students').updateOne(
      { _id: id },
      { $set: { onboardingStartedAt: dueOrigin, reminderCount: 0, parentSubmittedAt: null, stage: 'Parent onboarding', updatedAt: new Date() }, $unset: { lastReminderAt: '', reminderEscalatedAt: '' } },
    );
    await mongoose.connection.db.collection('settings').updateOne(
      { _id: 'automation' },
      { $set: { simulatedAt } },
      { upsert: true },
    );
    await mongoose.disconnect();
    if (!result.matchedCount) process.exit(2);
  `;
  execFileSync(
    'docker',
    [...composeArgs, 'exec', '-T', 'backend', 'node', '--input-type=module', '-e', script],
    { cwd: process.cwd(), stdio: 'inherit' },
  );
}
