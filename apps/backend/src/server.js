/**
 * Server — backend composition root.
 *
 * Startup ordering matters: data, indexes, recovery, routes, and workers must be ready in sequence before the API accepts traffic.
 */

import { loadEnvironment } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { ensureDatabaseIndexes } from './database/indexes.js';
import { createModels } from './models/index.js';
import { createReminderScheduler } from './jobs/engagement/reminder-scheduler.js';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';
import express from 'express';
import cors from 'cors';
import {
  automationNow,
  beginParentOnboarding,
  channels,
  createToken,
  enqueueOtp,
  getSettings,
  hash,
  isEmail,
  isIndianPhone,
  isQuietTime,
  makeOtp,
  makeToken,
  nextAllowedTime,
  normalizeEmail,
  normalizePhone,
  now,
  processQueue,
  recoverInterruptedNotifications,
  queueNotification,
  sendParentOnboardingLink,
} from './services/notifications/workflow.service.js';
import { ensureSystemData } from './services/setup/system-data.service.js';
import { createPaymentPipelineService } from './services/payments/payment-pipeline.service.js';
import {
  currentQuestion,
  defaultQuestionFlow,
  validateQuestionFlow,
} from './services/questions/question-flow.service.js';
import { registerAuthRoutes } from './routes/auth/auth.routes.js';
import { registerCroRoutes } from './routes/admin/cro.routes.js';
import { registerAdminRoutes } from './routes/admin/admin.routes.js';
import { registerPublicRoutes } from './routes/public.routes.js';
import { registerMockRoutes } from './routes/mocks/mock.routes.js';
loadEnvironment();
// Startup remains fail-fast: connect data, register indexes, and recover queued work before serving requests.
const { client } = await connectDatabase();
const models = createModels();
await ensureSystemData(models);
await ensureDatabaseIndexes(models);
await recoverInterruptedNotifications(models);
await models.students.updateMany(
  {
    stage: 'Parent onboarding',
    parentSubmittedAt: null,
    reminderCount: {
      $exists: false,
    },
  },
  [
    {
      $set: {
        reminderCount: {
          $ifNull: ['$reminderCount', 0],
        },
        onboardingStartedAt: {
          $ifNull: ['$onboardingStartedAt', '$createdAt'],
        },
      },
    },
  ],
);
for (const stage of [
  'Parent onboarding',
  'Student details',
  'App install',
  'Active',
  'Needs attention',
]) {
  const fallback =
    stage === 'Parent onboarding'
      ? { $ifNull: ['$onboardingStartedAt', '$createdAt'] }
      : stage === 'Student details'
        ? { $ifNull: ['$parentSubmittedAt', '$updatedAt'] }
        : stage === 'App install'
          ? { $ifNull: ['$appInstallStartedAt', '$updatedAt'] }
          : stage === 'Active'
            ? { $ifNull: ['$firstLoginAt', '$updatedAt'] }
            : { $ifNull: ['$updatedAt', '$createdAt'] };
  await models.students.updateMany({ stage, stageEnteredAt: { $exists: false } }, [
    { $set: { stageEnteredAt: fallback } },
  ]);
}
await models.students.updateMany(
  {
    stage: 'App install',
    firstLoginAt: null,
    appReminderCount: {
      $exists: false,
    },
  },
  [
    {
      $set: {
        appReminderCount: {
          $ifNull: ['$appReminderCount', 0],
        },
        appInstallStartedAt: {
          $ifNull: ['$appInstallStartedAt', '$updatedAt'],
        },
      },
    },
  ],
);
const starterCros = [
  {
    _id: 'cro-neha',
    name: 'Neha Iyer',
    email: 'neha@example.com',
    status: 'Active',
    capacity: 40,
  },
  {
    _id: 'cro-rohit',
    name: 'Rohit Mehta',
    email: 'rohit@example.com',
    status: 'Active',
    capacity: 40,
  },
  {
    _id: 'cro-arjun',
    name: 'Arjun Nair',
    email: 'arjun@example.com',
    status: 'Active',
    capacity: 40,
  },
  {
    _id: 'cro-sana',
    name: 'Sana Khan',
    email: 'sana@example.com',
    status: 'Active',
    capacity: 40,
  },
  {
    _id: 'cro-dev',
    name: 'Dev Joshi',
    email: 'dev@example.com',
    status: 'Invited',
    capacity: 40,
  },
  {
    _id: 'cro-riya',
    name: 'Riya Das',
    email: 'riya@example.com',
    status: 'Inactive',
    capacity: 40,
  },
];
for (const cro of starterCros)
  await models.croUsers.updateOne(
    {
      _id: cro._id,
    },
    {
      $setOnInsert: {
        ...cro,
        createdAt: now(),
        updatedAt: now(),
      },
    },
    {
      upsert: true,
    },
  );
// Older starter records predate the capacity field. Persist the same default
// used by the CRO invitation form so workload summaries read database values.
await models.croUsers.updateMany(
  { $or: [{ capacity: { $exists: false } }, { capacity: null }] },
  { $set: { capacity: 40, updatedAt: now() } },
);
// Authentication and role checks are shared by route groups; controllers focus on domain responses.
const app = express();
app.use(
  cors({
    origin: [/localhost:\d+$/],
  }),
);
app.use(
  express.json({
    limit: '1mb',
  }),
);
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const secureEqual = (left, right) => {
  const a = Buffer.from(String(left || '')),
    b = Buffer.from(String(right || ''));
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
};
const requireRoles = (...roles) =>
  asyncRoute(async (req, res, next) => {
    const raw = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    const session =
      raw &&
      (await models.sessions.findOne({
        tokenHash: hash(raw),
        expiresAt: {
          $gt: now(),
        },
      }));
    if (!session || !roles.includes(session.role))
      return res.status(401).json({
        error: 'Sign in with an authorized staff account to continue.',
      });
    if (
      session.role === 'cro' &&
      !(await models.croUsers.findOne({
        _id: session.croId,
        status: 'Active',
      }))
    )
      return res.status(401).json({
        error: 'This CRO account is no longer active. Sign in with an active staff account.',
      });
    req.staffSession = session;
    next();
  });
const requireAdmin = requireRoles('admin');
const requireCro = requireRoles('cro');
const staffNotificationBus = new EventEmitter();
staffNotificationBus.setMaxListeners(0);
const croStudentScope = (cro) => ({
  $or: [
    {
      cro: cro.name,
    },
    {
      parentCro: cro.name,
    },
    {
      studentCro: cro.name,
    },
  ],
});
async function notifyAssignedCro(studentId, { type, title, message }, { session, eventKey } = {}) {
  const options = session
    ? {
        session,
      }
    : undefined;
  const student = await models.students.findOne(
    {
      _id: studentId,
    },
    options,
  );
  if (!student) return;
  const assignedName = [student.parentCro, student.cro, student.studentCro].find(
    (name) => name && name !== 'Unassigned',
  );
  const cro =
    assignedName &&
    (await models.croUsers.findOne(
      {
        name: assignedName,
        status: 'Active',
      },
      options,
    ));
  const createdAt = now(),
    eventId = eventKey || randomUUID(),
    notifications = [
      {
        _id: `${eventId}:admin`,
        eventId,
        audience: 'admin',
        type,
        title,
        message,
        studentId,
        studentName: student.name,
        parentName: student.parentName,
        read: false,
        createdAt,
      },
    ];
  if (cro)
    notifications.push({
      _id: `${eventId}:cro`,
      eventId,
      audience: 'cro',
      croId: cro._id,
      type,
      title,
      message,
      studentId,
      studentName: student.name,
      parentName: student.parentName,
      read: false,
      createdAt,
    });
  // A scheduler can revisit an event after a restart or clock reset. Preserve
  // the original read state and emit only notifications actually created now.
  const inserted = [];
  for (const notification of notifications) {
    const { _id, ...fields } = notification;
    const result = await models.staffNotifications.updateOne(
      { _id }, { $setOnInsert: fields }, { ...options, upsert: true },
    );
    if (result.upsertedCount) inserted.push(notification);
  }
  if (!session)
    for (const notification of inserted)
      staffNotificationBus.emit(
        notification.audience === 'admin' ? 'admin' : `cro:${notification.croId}`,
        notification,
      );
  return inserted;
}
const notifyQueueFailure = (item) =>
  item.studentId
    ? notifyAssignedCro(item.studentId, {
        type: 'notification_failed',
        title: 'A notification needs attention',
        message: `${item.channel || 'A'} delivery failed after several attempts for ${item.recipient?.name || 'an assigned family'}.`,
      })
    : Promise.resolve();
const publicStudent = ({
  _id,
  name,
  email,
  stage,
  grade,
  interests,
  examPreparation,
  cro,
  parentName,
}) => ({
  _id,
  name,
  email,
  stage,
  grade,
  interests: interests || [],
  examPreparation: examPreparation ?? null,
  cro,
  parentName,
});
const validToken = async (raw, flow) => {
  if (!raw || raw.length < 32) return null;
  const token = await models.onboardingTokens.findOne({
    tokenHash: hash(raw),
    status: 'active',
    expiresAt: {
      $gt: now(),
    },
    ...(flow
      ? {
          flow,
        }
      : {}),
  });
  return token;
};
const tokenFromRequest = (req) => req.params.token || req.body?.token || req.query.token;
const channelAddress = (channel, value) =>
  channel === 'email' ? normalizeEmail(value) : normalizePhone(value);
async function chooseCroForPayment(parent, session) {
  const normalizedPhone = normalizePhone(parent.phone),
    normalizedEmail = normalizeEmail(parent.email);
  const existing = await models.students.findOne(
    {
      $or: [
        {
          parentPhone: normalizedPhone,
        },
        {
          parentEmail: normalizedEmail,
        },
      ],
    },
    {
      sort: {
        createdAt: 1,
      },
      session,
    },
  );
  const assigned = (value) =>
    typeof value === 'string' && value.trim() !== '' && value !== 'Unassigned';
  const familyCro = assigned(existing?.parentCro) ? existing.parentCro : existing?.cro;
  // Keep a family with its existing active CRO, even when new assignments are paused.
  if (assigned(familyCro)) {
    const active = await models.croUsers.findOne({ name: familyCro, status: 'Active' }, { session });
    if (active) return active.name;
  }
  // The counter write serializes concurrent payment transactions. Read the roster
  // and workload in that transaction so the Admin controls govern new assignments.
  const counter = await models.settings.findOneAndUpdate(
    {
      _id: 'automation',
    },
    {
      $inc: {
        autoCroCounter: 1,
      },
    },
    {
      session,
      returnDocument: 'before',
    },
  );
  const roster = await models.croUsers.find({
    status: 'Active',
    autoAssignment: { $ne: false },
  }).sort({ createdAt: 1, _id: 1 }).session(session || null).exec();
  const available = [];
  for (const cro of roster) {
    const workload = await models.students.countDocuments({
      $or: [{ cro: cro.name }, { parentCro: cro.name }, { studentCro: cro.name }],
    }).session(session || null);
    if (workload < (Number(cro.capacity) || 40)) available.push(cro);
  }
  if (!available.length) return 'Unassigned';
  return available[(Number(counter?.autoCroCounter) || 0) % available.length].name;
}
async function syncPaidCroAssignments() {
  const paidStudents = await models.students
    .find({
      source: 'payment',
    })
    .sort({
      createdAt: 1,
    })
    .exec();
  for (const student of paidStudents) {
    const assignedCro =
      student.cro && student.cro !== 'Unassigned'
        ? student.parentCro && student.parentCro !== 'Unassigned'
          ? student.parentCro
          : student.cro
        : await chooseCroForPayment({
            phone: student.parentPhone,
            email: student.parentEmail,
          });
    await models.students.updateOne(
      {
        _id: student._id,
      },
      {
        $set: {
          cro: assignedCro,
          parentCro: assignedCro,
          studentCro: assignedCro,
        },
      },
    );
  }
}
function clientBaseUrl(req) {
  if (process.env.CLIENT_URL) return process.env.CLIENT_URL;
  try {
    const origin = new URL(req.get('origin'));
    if (['localhost', '127.0.0.1', '::1'].includes(origin.hostname)) {
      origin.port = '5173';
      return origin.origin;
    }
  } catch {}
  return 'http://localhost:5173';
}
const createPaymentPipeline = createPaymentPipelineService({
  beginParentOnboarding,
  chooseCroForPayment,
  client,
  models,
  normalizeEmail,
  normalizePhone,
  notifyAssignedCro,
  now,
  randomUUID,
});
await syncPaidCroAssignments();
console.log('MongoDB connected; workflow indexes ready.');

// Payment and trial entry points share one idempotent onboarding pipeline.

// Secure parent flow: only a hashed opaque token is stored in MongoDB.

// One-time-password login is rate limited by the live challenge record and never returns the code.

const authenticateStudent = asyncRoute(async (req, res, next) => {
  const raw = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!raw)
    return res.status(401).json({
      error: 'Sign in is required.',
    });
  const session = await models.sessions.findOne({
    tokenHash: hash(raw),
    expiresAt: {
      $gt: now(),
    },
  });
  if (!session || (session.role && session.role !== 'student'))
    return res.status(401).json({
      error: 'Session expired. Sign in again.',
    });
  if (session.phone) {
    const student = await models.students.findOne({ _id: session.studentId });
    if (!student || normalizePhone(student.studentPhone) !== session.phone)
      return res.status(401).json({ error: 'Mobile number changed. Sign in again.' });
  }
  req.studentId = session.studentId;
  next();
});
const authenticateParent = asyncRoute(async (req, res, next) => {
  const raw = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!raw)
    return res.status(401).json({
      error: 'Parent sign in is required.',
    });
  const session = await models.sessions.findOne({
    tokenHash: hash(raw),
    role: 'parent',
    expiresAt: {
      $gt: now(),
    },
  });
  if (!session)
    return res.status(401).json({
      error: 'Parent session expired. Complete sign in again.',
    });
  req.parentStudentId = session.studentId;
  next();
});

// Admin operations read and mutate the same records used by the pipeline worker.

// Receiver app: accounts are created on first delivered message.

let workerRunning = false;
const {
  scheduleParentReminders,
  scheduleAppInstallReminders,
  scheduleEngagementNudges,
  scheduleMentorSessions,
  istDayKey,
} = createReminderScheduler({
  automationNow,
  client,
  getSettings,
  isEmail,
  isIndianPhone,
  isQuietTime,
  models,
  nextAllowedTime,
  normalizeEmail,
  normalizePhone,
  notifyAssignedCro,
  now,
  queueNotification,
  staffNotificationBus,
});
// Keep route registration grouped by domain so public, staff, client, and mock APIs stay auditable.
registerAuthRoutes(app, {
  asyncRoute,
  hash,
  isEmail,
  makeOtp,
  makeToken,
  models,
  normalizeEmail,
  notifyQueueFailure,
  now,
  processQueue,
  queueNotification,
  randomUUID,
  secureEqual,
});
registerCroRoutes(app, {
  asyncRoute,
  clientBaseUrl,
  croStudentScope,
  models,
  notifyQueueFailure,
  now,
  processQueue,
  randomUUID,
  requireCro,
  requireRoles,
  sendParentOnboardingLink,
  staffNotificationBus,
});
registerAdminRoutes(app, {
  asyncRoute,
  automationNow,
  channels,
  clientBaseUrl,
  createPaymentPipeline,
  defaultQuestionFlow,
  getSettings,
  isEmail,
  isIndianPhone,
  istDayKey,
  models,
  notifyQueueFailure,
  now,
  processQueue,
  randomUUID,
  requireAdmin,
  requireRoles,
  scheduleAppInstallReminders,
  scheduleEngagementNudges,
  scheduleMentorSessions,
  scheduleParentReminders,
  sendParentOnboardingLink,
  validateQuestionFlow,
});
registerPublicRoutes(app, {
  automationNow,
  asyncRoute,
  automationNow,
  authenticateParent,
  authenticateStudent,
  client,
  clientBaseUrl,
  createPaymentPipeline,
  currentQuestion,
  defaultQuestionFlow,
  enqueueOtp,
  getSettings,
  hash,
  isEmail,
  isIndianPhone,
  istDayKey,
  makeOtp,
  makeToken,
  models,
  normalizeEmail,
  normalizePhone,
  notifyAssignedCro,
  notifyQueueFailure,
  now,
  processQueue,
  publicStudent,
  queueNotification,
  randomUUID,
  validToken,
  tokenFromRequest,
});
registerMockRoutes(app, {
  asyncRoute,
  channelAddress,
  channels,
  getSettings,
  models,
});
// Background workers are independent of browser traffic and retry their own persisted queues.
const timer = setInterval(async () => {
  if (workerRunning) return;
  workerRunning = true;
  try {
    await processQueue(models, {
      onFailed: notifyQueueFailure,
    });
  } catch (error) {
    console.error('Notification worker:', error.message);
  } finally {
    workerRunning = false;
  }
}, 1500);
timer.unref();
let reminderWorkerRunning = false;
const reminderTimer = setInterval(
  async () => {
    if (reminderWorkerRunning) return;
    reminderWorkerRunning = true;
    try {
      await scheduleParentReminders();
      await scheduleAppInstallReminders();
      await scheduleEngagementNudges();
      await scheduleMentorSessions();
    } catch (error) {
      console.error('Engagement scheduler:', error.message);
    } finally {
      reminderWorkerRunning = false;
    }
  },
  Math.max(1000, Number(process.env.REMINDER_SCHEDULER_INTERVAL_MS) || 15000),
);
reminderTimer.unref();
scheduleParentReminders().catch((error) =>
  console.error('Parent reminder scheduler:', error.message),
);
scheduleAppInstallReminders().catch((error) =>
  console.error('App install reminder scheduler:', error.message),
);
scheduleEngagementNudges().catch((error) => console.error('Study log scheduler:', error.message));
scheduleMentorSessions().catch((error) =>
  console.error('Mentor session scheduler:', error.message),
);
// Do not leak database or provider internals through HTTP error responses.
app.use((error, _req, res, _next) => {
  console.error('API request failed:', error.message);
  res.status(500).json({
    error: 'The request could not be completed.',
  });
});
const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => console.log(`Alcovia API listening on ${port}`));
async function shutdown() {
  clearInterval(timer);
  clearInterval(reminderTimer);
  server.close(async () => {
    await client.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
