/**
 * Reminder Scheduler Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createReminderScheduler } from '../../src/jobs/engagement/reminder-scheduler.js';
import {
  isEmail,
  isIndianPhone,
  normalizeEmail,
  normalizePhone,
} from '../../src/services/notifications/workflow.service.js';

const queryRows = (rows) => ({
  sort() {
    return this;
  },
  limit() {
    return this;
  },
  async exec() {
    return structuredClone(rows);
  },
});
const transactionClient = {
  startSession: () => ({ withTransaction: async (work) => work(), endSession: async () => {} }),
};

test('parent reminder interval, channel delivery and max-reminder escalation use configured policy', async () => {
  const now = new Date('2026-12-14T15:00:00.000Z');
  const student = {
    _id: 'student-1',
    name: 'Riya Rao',
    parentName: 'Asha Rao',
    parentEmail: 'asha@example.com',
    parentPhone: '+919876543210',
    stage: 'Parent onboarding',
    source: 'payment',
    reminderCount: 0,
    onboardingStartedAt: new Date(now.getTime() - 6 * 3600000),
    parentSubmittedAt: null,
  };
  const queued = [];
  const notifications = [];
  const studentUpdates = [];
  const croEvents = [];
  const models = {
    students: {
      find: () => queryRows([student]),
      async findOne() {
        return structuredClone(student);
      },
      async updateOne(filter, update) {
        studentUpdates.push({ filter, update });
        return { matchedCount: 1 };
      },
    },
    notifications: {
      async findOne() {
        return { actionUrl: 'https://client.example.com/parent-onboarding/?token=secure' };
      },
    },
  };
  const settings = {
    simulatedAt: now,
    reminderIntervalHours: 4,
    maxReminders: 1,
    timezone: 'Asia/Kolkata',
    quietHours: { start: '20:00', end: '08:00' },
    escalation: 'Notify the CRO and stop reminders.',
  };
  const scheduler = createReminderScheduler({
    automationNow: (value) => value.simulatedAt,
    client: transactionClient,
    getSettings: async () => settings,
    isEmail,
    isIndianPhone,
    isQuietTime: async () => false,
    models,
    nextAllowedTime: async () => now,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async (_studentId, event) => {
      croEvents.push(event);
      return [];
    },
    now: () => now,
    queueNotification: async (_models, item) => queued.push(item),
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleParentReminders();
  assert.equal(queued.length, 3);
  assert.deepEqual(queued.map(({ channel }) => channel).sort(), ['email', 'sms', 'whatsapp']);
  assert.ok(queued.every((item) => item.guard === 'parent-not-submitted'));
  assert.ok(queued.every((item) => item.actionUrl.includes('token=secure')));
  assert.equal(studentUpdates[0].update.$inc.reminderCount, 1);
  assert.ok(studentUpdates[0].update.$set.reminderEscalatedAt);
  assert.equal(croEvents[0].type, 'parent_reminder_escalation');
});

test('parent reminders due in quiet hours are queued for the next allowed window', async () => {
  const now = new Date('2026-12-14T16:30:00.000Z'); // 10:00 PM IST
  const allowedAt = new Date('2026-12-15T02:30:00.000Z');
  const student = {
    _id: 'student-quiet',
    name: 'Aarav',
    parentName: 'Parent',
    parentEmail: 'parent@example.com',
    parentPhone: '+919876543210',
    source: 'payment',
    stage: 'Parent onboarding',
    reminderCount: 0,
    onboardingStartedAt: new Date(now.getTime() - 8 * 3600000),
    parentSubmittedAt: null,
  };
  let studentUpdate;
  const queued = [];
  const scheduler = createReminderScheduler({
    automationNow: (value) => value.simulatedAt,
    client: transactionClient,
    getSettings: async () => ({ simulatedAt: now, reminderIntervalHours: 4, maxReminders: 3 }),
    isEmail,
    isIndianPhone,
    isQuietTime: async () => true,
    models: {
      students: {
        find: () => queryRows([student]),
        async findOne() { return structuredClone(student); },
        async updateOne(filter, update) {
          studentUpdate = { filter, update };
          return { matchedCount: 1 };
        },
      },
      notifications: {
        async findOne() { return { actionUrl: 'https://client.example.com/parent-onboarding/?token=secure' }; },
      },
    },
    nextAllowedTime: async () => allowedAt,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async () => [],
    now: () => now,
    queueNotification: async (_models, item) => queued.push(item),
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleParentReminders();
  assert.equal(queued.length, 3);
  assert.ok(queued.every((item) => item.scheduledAt === allowedAt && item.holdReason));
  assert.equal(studentUpdate.update.$set.lastReminderAt, allowedAt);
  assert.equal(studentUpdate.update.$inc.reminderCount, 1);
});

test('app login reminders wait in the outbox during quiet hours', async () => {
  const currentTime = new Date('2026-12-14T16:30:00.000Z');
  const allowedAt = new Date('2026-12-15T02:30:00.000Z');
  const student = {
    _id: 'student-install', name: 'Riya', parentName: 'Asha',
    parentEmail: 'asha@example.com', parentPhone: '+919876543210',
    studentPhone: '+919876501234', stage: 'App install', source: 'payment',
    firstLoginAt: null, appReminderCount: 0,
    appInstallStartedAt: new Date(currentTime.getTime() - 4 * 3600000),
  };
  const queued = [];
  let update;
  const scheduler = createReminderScheduler({
    automationNow: () => currentTime,
    client: transactionClient,
    getSettings: async () => ({ reminderIntervalHours: 4, maxReminders: 3 }),
    isEmail, isIndianPhone, normalizeEmail, normalizePhone,
    isQuietTime: async () => true,
    nextAllowedTime: async () => allowedAt,
    now: () => currentTime,
    models: {
      students: {
        find: () => queryRows([student]),
        async findOne() { return structuredClone(student); },
        async updateOne(_filter, patch) { update = patch; return { matchedCount: 1 }; },
      },
      notifications: {
        async findOne() { return { actionUrl: 'https://client.example.com/app-access/?token=secure' }; },
      },
    },
    queueNotification: async (_models, item) => queued.push(item),
    notifyAssignedCro: async () => [],
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleAppInstallReminders();
  assert.equal(queued.length, 5);
  assert.ok(queued.every((item) => item.scheduledAt === allowedAt && item.holdReason));
  assert.ok(queued.every((item) => item.guard === 'first-login-not-complete'));
  assert.equal(update.$set.lastAppReminderAt, allowedAt);
});

test('missing daily study logs trigger a student nudge and escalate at the configured inactivity limit', async () => {
  const now = new Date('2026-12-14T13:30:00.000Z'); // 7:00 PM IST
  const student = {
    _id: 'student-active',
    name: 'Riya',
    studentPhone: '+919876501234',
    parentPhone: '+919876543210',
    parentName: 'Asha',
    parentEmail: 'asha@example.com',
    stage: 'Active',
    setupCompletedAt: new Date(),
    engagementMissedDays: 2,
  };
  const queued = [];
  const croEvents = [];
  let nudgeClaimed = false;
  const models = {
    students: {
      find: () => queryRows([student]),
      async updateOne(_filter, update) {
        if (update.$inc?.engagementMissedDays)
          student.engagementMissedDays += update.$inc.engagementMissedDays;
        return { modifiedCount: 1 };
      },
      async findOne() {
        return structuredClone(student);
      },
    },
    studyLogs: {
      async findOne() {
        return null;
      },
    },
    engagementDaily: {
      async updateOne(_filter, update) {
        if (update.$set?.studentNudgeAt) nudgeClaimed = true;
        return { modifiedCount: 1 };
      },
      async findOne() {
        return { studentId: student._id, dayKey: '2026-12-14' };
      },
      find: () => queryRows([]),
    },
    notifications: {
      async updateMany() {
        return { modifiedCount: 0 };
      },
    },
  };
  const scheduler = createReminderScheduler({
    automationNow: (value) => value.simulatedAt,
    client: transactionClient,
    getSettings: async () => ({
      simulatedAt: now,
      dailyStudyNudgeTime: '18:00',
      inactivityEscalationDays: 3,
      parentStudyFollowUpHours: 4,
    }),
    isEmail,
    isIndianPhone,
    isQuietTime: async () => false,
    models,
    nextAllowedTime: async () => now,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async (_studentId, event) => {
      croEvents.push(event);
      return [];
    },
    now: () => now,
    queueNotification: async (_models, item) => queued.push(item),
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleEngagementNudges();
  assert.equal(nudgeClaimed, true);
  assert.equal(student.engagementMissedDays, 3);
  assert.equal(queued.length, 2);
  assert.ok(queued.every((item) => item.action === 'study-log-student'));
  assert.ok(queued.every((item) => item.guard === 'study-log-missing'));
  assert.equal(croEvents[0].type, 'engagement_inactivity_escalation');
});

test('a delivered student study nudge is followed by a parent reminder after the configured delay', async () => {
  const now = new Date('2026-12-14T13:30:00.000Z');
  const student = {
    _id: 'student-follow-up',
    name: 'Riya',
    studentPhone: '+919876501234',
    parentPhone: '+919876543210',
    parentName: 'Asha',
    parentEmail: 'asha@example.com',
    stage: 'Active',
    setupCompletedAt: new Date(),
  };
  const pending = {
    _id: 'student-follow-up:2026-12-14',
    studentId: student._id,
    dayKey: '2026-12-14',
    studentNudgeAt: new Date(now.getTime() - 6 * 3600000),
  };
  const queued = [];
  let parentClaimed = false;
  const scheduler = createReminderScheduler({
    automationNow: (value) => value.simulatedAt,
    client: transactionClient,
    getSettings: async () => ({
      simulatedAt: now,
      dailyStudyNudgeTime: '18:00',
      parentStudyFollowUpHours: 4,
    }),
    isEmail,
    isIndianPhone,
    isQuietTime: async () => false,
    models: {
      students: { find: () => queryRows([student]) },
      studyLogs: {
        async findOne() {
          return null;
        },
      },
      engagementDaily: {
        async updateOne(_filter, update) {
          if (update.$set?.parentNudgeAt) parentClaimed = true;
          return { modifiedCount: 1 };
        },
        async findOne() {
          return { ...pending };
        },
        find: () => queryRows([pending]),
      },
      notifications: {
        async findOne() {
          return { deliveredAt: new Date(now.getTime() - 5 * 3600000), status: 'delivered' };
        },
      },
    },
    nextAllowedTime: async () => now,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async () => [],
    now: () => now,
    queueNotification: async (_models, item) => queued.push(item),
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleEngagementNudges();
  assert.equal(parentClaimed, true);
  assert.equal(queued.length, 3);
  assert.ok(queued.every((item) => item.action === 'study-log-parent'));
  assert.deepEqual(queued.map((item) => item.channel).sort(), ['email', 'sms', 'whatsapp']);
});

test('upcoming mentor sessions notify the student, parent and assigned CRO once', async () => {
  const now = new Date('2026-12-14T10:00:00.000Z');
  const session = {
    _id: 'session-1',
    studentId: 'student-1',
    title: 'Mentor check-in',
    mentorName: 'Priya Mehta',
    startsAt: new Date(now.getTime() + 6 * 3600000),
    status: 'scheduled',
  };
  const student = {
    _id: 'student-1',
    name: 'Riya',
    studentPhone: '+919876501234',
    parentName: 'Asha',
    parentPhone: '+919876543210',
    parentEmail: 'asha@example.com',
  };
  const queued = [];
  let marked = false;
  const croEvents = [];
  const scheduler = createReminderScheduler({
    automationNow: (value) => value.simulatedAt,
    client: transactionClient,
    getSettings: async () => ({ simulatedAt: now, sessionReminderHours: 24 }),
    isEmail,
    isIndianPhone,
    isQuietTime: async () => false,
    models: {
      mentorSessions: {
        find: () => queryRows([session]),
        async updateOne() {
          marked = true;
          return { modifiedCount: 1 };
        },
      },
      students: {
        async findOne() {
          return student;
        },
      },
    },
    nextAllowedTime: async () => now,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async (_studentId, event) => {
      croEvents.push(event);
      return [];
    },
    now: () => now,
    queueNotification: async (_models, item) => queued.push(item),
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleMentorSessions();
  assert.equal(marked, true);
  assert.equal(queued.length, 5);
  assert.ok(queued.every((item) => item.action === 'mentor-session-upcoming'));
  assert.equal(queued.filter((item) => item.recipient.name === 'Riya').length, 2);
  assert.equal(queued.filter((item) => item.recipient.name === 'Asha').length, 3);
  assert.equal(croEvents[0].type, 'mentor_session_pending');
});

test('missed mentor sessions update session status and notify the family and assigned CRO', async () => {
  const now = new Date('2026-12-14T10:00:00.000Z');
  const session = {
    _id: 'session-missed',
    studentId: 'student-1',
    title: 'Mentor check-in',
    mentorName: 'Priya Mehta',
    startsAt: new Date(now.getTime() - 15 * 60000),
    status: 'scheduled',
  };
  const student = {
    _id: 'student-1',
    name: 'Riya',
    studentPhone: '+919876501234',
    parentName: 'Asha',
    parentPhone: '+919876543210',
    parentEmail: 'asha@example.com',
  };
  const queued = [];
  const croEvents = [];
  let changedToMissed = false;
  const scheduler = createReminderScheduler({
    automationNow: (value) => value.simulatedAt,
    client: transactionClient,
    getSettings: async () => ({ simulatedAt: now, sessionReminderHours: 24 }),
    isEmail,
    isIndianPhone,
    isQuietTime: async () => false,
    models: {
      mentorSessions: {
        find: () => queryRows([session]),
        async updateOne(_filter, update) {
          changedToMissed = update.$set.status === 'missed';
          return { modifiedCount: 1 };
        },
      },
      students: {
        async findOne() {
          return student;
        },
      },
    },
    nextAllowedTime: async () => now,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro: async (_studentId, event) => {
      croEvents.push(event);
      return [];
    },
    now: () => now,
    queueNotification: async (_models, item) => queued.push(item),
    staffNotificationBus: { emit() {} },
  });
  await scheduler.scheduleMentorSessions();
  assert.equal(changedToMissed, true);
  assert.equal(queued.length, 5);
  assert.ok(queued.every((item) => item.action === 'mentor-session-missed'));
  assert.equal(croEvents[0].type, 'mentor_session_missed');
});
