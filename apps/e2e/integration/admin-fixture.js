/**
 * Admin Fixture — integration test fixture
 *
 * Reusable authenticated Admin setup keeps browser scenarios focused on workflows rather than login mechanics.
 */

import { execFileSync } from 'node:child_process';
import { composeArgs } from './docker.js';

export function seedActiveAdminStudent(student) {
  const script = `
    import mongoose from 'mongoose';
    await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB });
    const db = mongoose.connection.db;
    const { failedNotificationId, ...studentRecord } = ${JSON.stringify(student)};
    await db.collection('students').insertOne({
      ...studentRecord,
      createdAt: new Date(),
      updatedAt: new Date(),
      setupCompletedAt: new Date(),
    });
    await db.collection('notifications').insertOne({
      _id: failedNotificationId,
      studentId: studentRecord._id,
      action: 'admin-browser-retry-check',
      channel: 'email',
      status: 'failed',
      attempts: 3,
      recipient: { name: studentRecord.parentName, address: studentRecord.parentEmail },
      subject: 'Admin browser retry check',
      body: 'Retry this isolated integration notification.',
      scheduledAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await mongoose.disconnect();
  `;
  execFileSync(
    'docker',
    [...composeArgs, 'exec', '-T', 'backend', 'node', '--input-type=module', '-e', script],
    { cwd: process.cwd(), stdio: 'inherit' },
  );
}

export function seedAdminAttentionItems({ linkRequestId, studentId, contactIssueId }) {
  const script = `
    import mongoose from 'mongoose';
    await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB });
    const db = mongoose.connection.db;
    const now = new Date();
    await db.collection('linkRequests').insertOne({
      _id: ${JSON.stringify(linkRequestId)},
      studentId: ${JSON.stringify(studentId)},
      parentName: 'UI Trial Parent',
      parentEmail: 'ui-trial@example.test',
      parentPhone: '+919876543215',
      status: 'pending',
      createdAt: now,
    });
    await db.collection('contactIssues').insertOne({
      _id: ${JSON.stringify(contactIssueId)},
      source: 'integration',
      idempotencyKey: ${JSON.stringify(contactIssueId)},
      parentName: 'Admin UI Contact Review',
      parentEmail: 'invalid-contact',
      parentPhone: '+919876543219',
      invalidFields: ['email'],
      reason: 'Integration seeded contact review issue.',
      status: 'open',
      createdAt: now,
      updatedAt: now,
    });
    await mongoose.disconnect();
  `;
  execFileSync(
    'docker',
    [...composeArgs, 'exec', '-T', 'backend', 'node', '--input-type=module', '-e', script],
    { cwd: process.cwd(), stdio: 'inherit' },
  );
}
