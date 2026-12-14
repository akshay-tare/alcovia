/**
 * CRO Fixture — integration test fixture
 *
 * Reusable CRO setup creates an authenticated, assigned staff context for testing role-scoped browser journeys.
 */

import { execFileSync } from 'node:child_process';
import { composeArgs } from './docker.js';

export function seedCroFixture(fixture) {
  const script = `
    import mongoose from 'mongoose';
    await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB });
    const db = mongoose.connection.db;
    const withDates = (rows) => rows.map((row) => ({
      ...row,
      ...(row.createdAt ? { createdAt: new Date(row.createdAt) } : {}),
      ...(row.updatedAt ? { updatedAt: new Date(row.updatedAt) } : {}),
    }));
    await db.collection('croUsers').insertOne(${JSON.stringify(fixture.cro)});
    await db.collection('students').insertMany(withDates(${JSON.stringify(fixture.students)}));
    await db.collection('staffNotifications').insertMany(withDates(${JSON.stringify(fixture.staffNotifications)}));
    await db.collection('studyLogs').insertMany(withDates(${JSON.stringify(fixture.studyLogs)}));
    await db.collection('notifications').insertMany(withDates(${JSON.stringify(fixture.notifications)}));
    await mongoose.disconnect();
  `;
  execFileSync(
    'docker',
    [...composeArgs, 'exec', '-T', 'backend', 'node', '--input-type=module', '-e', script],
    { cwd: process.cwd(), stdio: 'inherit' },
  );
}
