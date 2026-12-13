import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';
import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';
import {
  automationNow, beginParentOnboarding, channels, createToken, defaultSettings, enqueueOtp, getSettings,
  hash, isEmail, isIndianPhone, isQuietTime, makeOtp, makeToken, nextAllowedTime,
  normalizeEmail, normalizePhone, now, processQueue, queueNotification, sendParentOnboardingLink, ensureMessageTemplates
} from './workflow.js';
import { currentQuestion, defaultQuestionFlow, validateQuestionFlow } from './question-flow.js';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });
if (!process.env.MONGODB_URI || process.env.MONGODB_URI.includes('<user>')) throw new Error('Set MONGODB_URI in the root .env file.');

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
await client.connect();
const db = client.db(process.env.MONGODB_DB || 'alcovia');
await ensureMessageTemplates(db);
try { await db.collection('students').dropIndex('email_1'); } catch (error) { if (error.codeName !== 'IndexNotFound' && error.code !== 27) throw error; }
await Promise.all([
  db.collection('students').createIndex({ parentEmail: 1 }),
  db.collection('students').createIndex({ email: 1 }),
  db.collection('students').createIndex({ studentPhone: 1 }),
  db.collection('students').createIndex({ stage: 1, updatedAt: -1 }),
  db.collection('students').createIndex({ stage: 1, reminderEscalatedAt: 1, onboardingStartedAt: 1 }),
  db.collection('students').createIndex({ stage: 1, appReminderEscalatedAt: 1, appInstallStartedAt: 1 }),
  db.collection('payments').createIndex({ idempotencyKey: 1 }, { unique: true }),
  db.collection('payments').createIndex({ createdAt: -1 }),
  db.collection('onboardingTokens').createIndex({ tokenHash: 1 }, { unique: true }),
  db.collection('onboardingTokens').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  db.collection('notifications').createIndex({ dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }),
  db.collection('notifications').createIndex({ status: 1, scheduledAt: 1, channel: 1 }),
  db.collection('notifications').createIndex({ studentId: 1, createdAt: -1 }),
  db.collection('mockAccounts').createIndex({ channel: 1, addressKey: 1 }, { unique: true }),
  db.collection('mockMessages').createIndex({ accountId: 1, createdAt: -1 }),
  db.collection('otpChallenges').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  db.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true }),
  db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  db.collection('croUsers').createIndex({ email: 1 }, { unique: true }),
  db.collection('staffNotifications').createIndex({ audience: 1, croId: 1, createdAt: -1 }),
  db.collection('staffNotifications').createIndex({ audience: 1, read: 1, createdAt: -1 }),
  db.collection('studyLogs').createIndex({ studentId: 1, createdAt: -1 }),
  db.collection('engagementDaily').createIndex({ studentId: 1, dayKey: 1 }, { unique: true }),
  db.collection('mentorSessions').createIndex({ startsAt: 1, status: 1 }),
  db.collection('mentorSessions').createIndex({ studentId: 1, startsAt: 1 }),
  db.collection('linkRequests').createIndex({ studentId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } })
]);
await db.collection('settings').updateOne({ _id: 'automation' }, { $setOnInsert: defaultSettings }, { upsert: true });
await db.collection('questionFlows').updateOne({ _id: 'student-onboarding' }, { $setOnInsert: { draft: defaultQuestionFlow, publishedFlow: defaultQuestionFlow, publishedAt: now(), updatedAt: now() } }, { upsert: true });
await db.collection('students').updateMany(
  { stage: 'Parent onboarding', parentSubmittedAt: null, reminderCount: { $exists: false } },
  [{ $set: { reminderCount: { $ifNull: ['$reminderCount', 0] }, onboardingStartedAt: { $ifNull: ['$onboardingStartedAt', '$createdAt'] } } }]
);
await db.collection('students').updateMany(
  { stage: 'App install', firstLoginAt: null, appReminderCount: { $exists: false } },
  [{ $set: { appReminderCount: { $ifNull: ['$appReminderCount', 0] }, appInstallStartedAt: { $ifNull: ['$appInstallStartedAt', '$updatedAt'] } } }]
);
const starterCros = [
  { _id: 'cro-neha', name: 'Neha Iyer', email: 'neha@example.com', status: 'Active' },
  { _id: 'cro-rohit', name: 'Rohit Mehta', email: 'rohit@example.com', status: 'Active' },
  { _id: 'cro-arjun', name: 'Arjun Nair', email: 'arjun@example.com', status: 'Active' },
  { _id: 'cro-sana', name: 'Sana Khan', email: 'sana@example.com', status: 'Active' },
  { _id: 'cro-dev', name: 'Dev Joshi', email: 'dev@example.com', status: 'Invited' },
  { _id: 'cro-riya', name: 'Riya Das', email: 'riya@example.com', status: 'Inactive' }
];
for (const cro of starterCros) await db.collection('croUsers').updateOne({ _id: cro._id }, { $setOnInsert: { ...cro, createdAt: now(), updatedAt: now() } }, { upsert: true });

const app = express();
app.use(cors({ origin: [/localhost:\d+$/] }));
app.use(express.json({ limit: '1mb' }));

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const secureEqual = (left, right) => {
  const a = Buffer.from(String(left || '')), b = Buffer.from(String(right || ''));
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
};
const requireRoles = (...roles) => asyncRoute(async (req, res, next) => {
  const raw = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  const session = raw && await db.collection('sessions').findOne({ tokenHash: hash(raw), expiresAt: { $gt: now() } });
  if (!session || !roles.includes(session.role)) return res.status(401).json({ error: 'Sign in with an authorized staff account to continue.' });
  if (session.role === 'cro' && !await db.collection('croUsers').findOne({ _id: session.croId, status: 'Active' })) return res.status(401).json({ error: 'This CRO account is no longer active. Sign in with an active staff account.' });
  req.staffSession = session;
  next();
});
const requireAdmin = requireRoles('admin');
const requireCro = requireRoles('cro');
const staffNotificationBus = new EventEmitter();
staffNotificationBus.setMaxListeners(0);
const croStudentScope = cro => ({ $or: [{ cro: cro.name }, { parentCro: cro.name }, { studentCro: cro.name }] });
async function notifyAssignedCro(studentId, { type, title, message }, { session, eventKey } = {}) {
  const options = session ? { session } : undefined;
  const student = await db.collection('students').findOne({ _id: studentId }, options);
  if (!student) return;
  const assignedName = [student.parentCro, student.cro, student.studentCro].find(name => name && name !== 'Unassigned');
  const cro = assignedName && await db.collection('croUsers').findOne({ name: assignedName, status: 'Active' }, options);
  const createdAt = now(), eventId = eventKey || randomUUID(), notifications = [{
    _id: `${eventId}:admin`, eventId, audience: 'admin', type, title, message, studentId, studentName: student.name, parentName: student.parentName, read: false, createdAt
  }];
  if (cro) notifications.push({
    _id: `${eventId}:cro`, eventId, audience: 'cro', croId: cro._id, type, title, message, studentId, studentName: student.name, parentName: student.parentName, read: false, createdAt
  });
  await db.collection('staffNotifications').insertMany(notifications, options);
  if (!session) for (const notification of notifications) staffNotificationBus.emit(notification.audience === 'admin' ? 'admin' : `cro:${notification.croId}`, notification);
  return notifications;
}
const notifyQueueFailure = item => item.studentId
  ? notifyAssignedCro(item.studentId, { type: 'notification_failed', title: 'A notification needs attention', message: `${item.channel || 'A'} delivery failed after several attempts for ${item.recipient?.name || 'an assigned family'}.` })
  : Promise.resolve();

async function scheduleParentReminders() {
  const settings = await getSettings(db), currentTime = automationNow(settings);
  const intervalHours = Math.max(1, Math.min(168, Number(settings.reminderIntervalHours) || 4));
  const maxReminders = Math.max(1, Math.min(10, Number(settings.maxReminders) || 3));
  const candidates = await db.collection('students').find({
    source: { $in: ['payment', 'trial'] }, stage: 'Parent onboarding', parentSubmittedAt: null,
    reminderEscalatedAt: { $exists: false }
  }).sort({ updatedAt: 1 }).limit(500).toArray();
  for (const candidate of candidates) {
    const count = Number(candidate.reminderCount || 0);
    const origin = candidate.lastReminderAt || candidate.onboardingStartedAt || candidate.createdAt;
    if (!origin) continue;
    const intervalDue = new Date(new Date(origin).getTime() + intervalHours * 3600000);
    const dueAt = candidate.reminderNotBefore && candidate.reminderNotBefore > intervalDue ? candidate.reminderNotBefore : intervalDue;
    if (currentTime < dueAt) continue;
    if (await isQuietTime(settings, currentTime)) {
      const allowedAt = await nextAllowedTime(settings, currentTime);
      await db.collection('students').updateOne(
        { _id: candidate._id, stage: 'Parent onboarding', parentSubmittedAt: null, reminderCount: count },
        { $max: { reminderNotBefore: allowedAt } }
      );
      continue;
    }
    const session = client.startSession();
    let emitted = [];
    try {
      await session.withTransaction(async () => {
        emitted = [];
        const student = await db.collection('students').findOne({
          _id: candidate._id, source: { $in: ['payment', 'trial'] }, stage: 'Parent onboarding',
          parentSubmittedAt: null, reminderCount: count, reminderEscalatedAt: { $exists: false }
        }, { session });
        if (!student) return;
        const studentOrigin = student.lastReminderAt || student.onboardingStartedAt || student.createdAt;
        const studentIntervalDue = new Date(new Date(studentOrigin).getTime() + intervalHours * 3600000);
        const studentDueAt = student.reminderNotBefore && student.reminderNotBefore > studentIntervalDue ? student.reminderNotBefore : studentIntervalDue;
        if (currentTime < studentDueAt || await isQuietTime(settings, currentTime)) return;
        if (count >= maxReminders) {
          const claimed = await db.collection('students').updateOne({ _id: student._id, stage: 'Parent onboarding', parentSubmittedAt: null, reminderCount: count, reminderEscalatedAt: { $exists: false } }, { $set: { reminderEscalatedAt: currentTime, updatedAt: now() }, $unset: { reminderNotBefore: '' } }, { session });
          if (claimed.matchedCount) emitted = await notifyAssignedCro(student._id, {
            type: 'parent_reminder_escalation', title: 'Parent onboarding needs follow-up',
            message: `${maxReminders} parent reminders have already been sent. Automated reminders are stopped. ${settings.escalation || ''}`
          }, { session, eventKey: `${student._id}:parent-reminder:escalation:${maxReminders}` }) || [];
          return;
        }
        const original = await db.collection('notifications').findOne({
          studentId: student._id, action: 'parent-onboarding', channel: 'email', actionUrl: { $type: 'string' }
        }, { sort: { createdAt: -1 }, session });
        if (!original?.actionUrl) return;
        const parent = { name: student.parentName || 'Parent', email: normalizeEmail(student.parentEmail), phone: normalizePhone(student.parentPhone) };
        const targets = [];
        if (isEmail(parent.email)) targets.push({ channel: 'email', address: parent.email, fallbackChannel: 'sms', fallbackAddress: parent.phone });
        if (isIndianPhone(parent.phone)) {
          targets.push({ channel: 'sms', address: parent.phone, fallbackChannel: 'email', fallbackAddress: parent.email });
          targets.push({ channel: 'whatsapp', address: parent.phone, fallbackChannel: 'email', fallbackAddress: parent.email });
        }
        if (!targets.length) return;
        const reminderNumber = count + 1, finalReminder = reminderNumber >= maxReminders;
        const update = { $set: { lastReminderAt: currentTime, updatedAt: now() }, $inc: { reminderCount: 1 }, $unset: { reminderNotBefore: '' } };
        if (finalReminder) update.$set.reminderEscalatedAt = currentTime;
        const claimed = await db.collection('students').updateOne({ _id: student._id, stage: 'Parent onboarding', parentSubmittedAt: null, reminderCount: count, reminderEscalatedAt: { $exists: false } }, update, { session });
        if (!claimed.matchedCount) return;
        const message = `Hi ${parent.name}, this is reminder ${reminderNumber} of ${maxReminders} to complete ${student.name || 'your student'}'s Alcovia parent setup: ${original.actionUrl}`;
        for (const target of targets) await queueNotification(db, {
          studentId: student._id, action: 'parent-onboarding-reminder', template: 'parent-onboarding-reminder',
          variables: { studentName: student.name, parentName: parent.name, reminderNumber, maxReminders },
          dedupeKey: `parent-reminder:${student._id}:${reminderNumber}:${target.channel}`, channel: target.channel,
          recipient: { name: parent.name, address: target.address }, subject: 'Reminder: complete your Alcovia parent setup',
          body: message, actionUrl: original.actionUrl, guard: 'parent-not-submitted',
          fallback: isEmail(target.fallbackAddress) || isIndianPhone(target.fallbackAddress) ? { channel: target.fallbackChannel, notification: {
            template: 'parent-onboarding-reminder', recipient: { name: parent.name, address: target.fallbackAddress },
            subject: 'Reminder: complete your Alcovia parent setup', body: message, actionUrl: original.actionUrl, guard: 'parent-not-submitted'
          } } : null,
          scheduledAt: currentTime
        }, session);
        emitted = await notifyAssignedCro(student._id, {
          type: finalReminder ? 'parent_reminder_escalation' : 'parent_reminder',
          title: finalReminder ? 'Parent onboarding needs follow-up' : `Parent reminder ${reminderNumber} sent`,
          message: finalReminder
            ? `${maxReminders} reminders have been queued for ${parent.name}. Automated parent reminders are stopped. ${settings.escalation || ''}`
            : `Reminder ${reminderNumber} of ${maxReminders} has been queued for ${parent.name} to complete ${student.name || 'their student'}'s onboarding.`
        }, { session, eventKey: `${student._id}:parent-reminder:${reminderNumber}` }) || [];
      });
      for (const item of emitted) staffNotificationBus.emit(item.audience === 'admin' ? 'admin' : `cro:${item.croId}`, item);
    } finally { await session.endSession(); }
  }
}

async function scheduleAppInstallReminders() {
  const settings = await getSettings(db), currentTime = automationNow(settings);
  const intervalHours = Math.max(1, Math.min(168, Number(settings.reminderIntervalHours) || 4));
  const maxReminders = Math.max(1, Math.min(10, Number(settings.maxReminders) || 3));
  const candidates = await db.collection('students').find({
    source: { $in: ['payment', 'trial'] }, stage: 'App install', firstLoginAt: null,
    appReminderEscalatedAt: { $exists: false }
  }).sort({ appInstallStartedAt: 1 }).limit(500).toArray();
  for (const candidate of candidates) {
    const count = Number(candidate.appReminderCount || 0);
    const origin = candidate.lastAppReminderAt || candidate.appInstallStartedAt || candidate.updatedAt;
    if (!origin) continue;
    const intervalDue = new Date(new Date(origin).getTime() + intervalHours * 3600000);
    const dueAt = candidate.appReminderNotBefore && candidate.appReminderNotBefore > intervalDue ? candidate.appReminderNotBefore : intervalDue;
    if (currentTime < dueAt) continue;
    if (await isQuietTime(settings, currentTime)) {
      await db.collection('students').updateOne(
        { _id: candidate._id, stage: 'App install', firstLoginAt: null, appReminderCount: count },
        { $max: { appReminderNotBefore: await nextAllowedTime(settings, currentTime) } }
      );
      continue;
    }
    const session = client.startSession();
    let emitted = [];
    try {
      await session.withTransaction(async () => {
        emitted = [];
        const student = await db.collection('students').findOne({
          _id: candidate._id, source: { $in: ['payment', 'trial'] }, stage: 'App install',
          firstLoginAt: null, appReminderCount: count, appReminderEscalatedAt: { $exists: false }
        }, { session });
        if (!student) return;
        const installOrigin = student.lastAppReminderAt || student.appInstallStartedAt || student.updatedAt;
        const installDue = new Date(new Date(installOrigin).getTime() + intervalHours * 3600000);
        const allowedDue = student.appReminderNotBefore && student.appReminderNotBefore > installDue ? student.appReminderNotBefore : installDue;
        if (currentTime < allowedDue || await isQuietTime(settings, currentTime)) return;
        const original = await db.collection('notifications').findOne({ studentId: student._id, action: 'app-download', actionUrl: { $type: 'string' } }, { sort: { createdAt: -1 }, session });
        if (!original?.actionUrl) return;
        const parent = { name: student.parentName || 'Parent', email: normalizeEmail(student.parentEmail), phone: normalizePhone(student.parentPhone) };
        const recipients = [{ label: 'parent', name: parent.name, email: parent.email, phone: parent.phone }];
        const studentPhone = normalizePhone(student.studentPhone);
        if (isIndianPhone(studentPhone) && studentPhone !== parent.phone) recipients.push({ label: 'student', name: student.name || 'Student', phone: studentPhone });
        const targets = recipients.flatMap(recipient => {
          const channelsForRecipient = [];
          if (recipient.email && isEmail(recipient.email)) channelsForRecipient.push({ channel: 'email', address: recipient.email, fallbackChannel: 'sms', fallbackAddress: recipient.phone });
          if (isIndianPhone(recipient.phone)) {
            channelsForRecipient.push({ channel: 'sms', address: recipient.phone, fallbackChannel: 'email', fallbackAddress: recipient.email });
            channelsForRecipient.push({ channel: 'whatsapp', address: recipient.phone, fallbackChannel: 'email', fallbackAddress: recipient.email });
          }
          return channelsForRecipient.map(target => ({ ...target, recipient }));
        });
        if (!targets.length) return;
        const reminderNumber = count + 1, finalReminder = reminderNumber >= maxReminders;
        const set = { lastAppReminderAt: currentTime, updatedAt: now() };
        if (finalReminder) set.appReminderEscalatedAt = currentTime;
        const claimed = await db.collection('students').updateOne({ _id: student._id, stage: 'App install', firstLoginAt: null, appReminderCount: count, appReminderEscalatedAt: { $exists: false } }, { $set: set, $inc: { appReminderCount: 1 }, $unset: { appReminderNotBefore: '' } }, { session });
        if (!claimed.matchedCount) return;
        for (const target of targets) {
          const recipient = target.recipient;
          const body = `Hi ${recipient.name}, ${student.name || 'your student'} has not completed their first Alcovia app login yet. Download the app and sign in: ${original.actionUrl}`;
          await queueNotification(db, {
            studentId: student._id, action: 'app-install-reminder', template: 'app-install-reminder',
            variables: { studentName: student.name, parentName: recipient.name, link: original.actionUrl, reminderNumber, maxReminders },
            dedupeKey: `app-install-reminder:${student._id}:${reminderNumber}:${recipient.label}:${target.channel}`,
            channel: target.channel, recipient: { name: recipient.name, address: target.address },
            subject: 'Reminder: finish your first Alcovia app login', body, actionUrl: original.actionUrl,
            guard: 'first-login-not-complete',
            fallback: isEmail(target.fallbackAddress) || isIndianPhone(target.fallbackAddress) ? { channel: target.fallbackChannel, notification: {
              template: 'app-install-reminder', recipient: { name: recipient.name, address: target.fallbackAddress },
              subject: 'Reminder: finish your first Alcovia app login', body, actionUrl: original.actionUrl, guard: 'first-login-not-complete'
            } } : null,
            scheduledAt: currentTime
          }, session);
        }
        emitted = await notifyAssignedCro(student._id, {
          type: finalReminder ? 'app_install_escalation' : 'app_install_reminder',
          title: finalReminder ? 'Student app setup needs follow-up' : `App setup reminder ${reminderNumber} sent`,
          message: finalReminder
            ? `${maxReminders} app setup reminders have been sent to ${parent.name} and the student where a mobile number was provided. Automated reminders are stopped. ${settings.escalation || ''}`
            : `Reminder ${reminderNumber} of ${maxReminders} has been queued for ${parent.name} and the student where a mobile number was provided.`
        }, { session, eventKey: `${student._id}:app-install-reminder:${reminderNumber}` }) || [];
      });
      for (const item of emitted) staffNotificationBus.emit(item.audience === 'admin' ? 'admin' : `cro:${item.croId}`, item);
    } finally { await session.endSession(); }
  }
}

const istDayKey = instant => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
const istDayRange = dayKey => ({ start: new Date(`${dayKey}T00:00:00+05:30`), end: new Date(`${dayKey}T00:00:00+05:30`).getTime() + 86400000 });
const timeOfDay = instant => { const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instant); return Number(parts.find(part => part.type === 'hour').value) * 60 + Number(parts.find(part => part.type === 'minute').value); };
const minuteOf = value => { const [hour, minute] = String(value || '18:00').split(':').map(Number); return hour * 60 + minute; };
const validParentChannels = student => [
  ...(isEmail(student.parentEmail) ? [{ channel: 'email', address: normalizeEmail(student.parentEmail) }] : []),
  ...(isIndianPhone(student.parentPhone) ? [{ channel: 'sms', address: normalizePhone(student.parentPhone) }, { channel: 'whatsapp', address: normalizePhone(student.parentPhone) }] : [])
];
async function queueStudyNudge(student, dayKey, audience, session, scheduledAt) {
  const recipient = audience === 'student'
    ? { name: student.name || 'Student', address: normalizePhone(student.studentPhone) }
    : { name: student.parentName || 'Parent', address: '' };
  const targets = audience === 'student'
    ? (isIndianPhone(recipient.address) ? ['sms', 'whatsapp'].map(channel => ({ channel, address: recipient.address })) : [])
    : validParentChannels(student);
  for (const target of targets) await queueNotification(db, {
    studentId: student._id, action: `study-log-${audience}`, template: `study-log-${audience}`,
    dedupeKey: `study-log:${student._id}:${dayKey}:${audience}:${target.channel}`, channel: target.channel,
    recipient: { name: audience === 'student' ? recipient.name : student.parentName || 'Parent', address: target.address },
    subject: audience === 'student' ? 'Add your study log today' : `Study log reminder for ${student.name || 'your student'}`,
    body: audience === 'student' ? `Hi ${student.name || 'there'}, remember to add your study log for today in Alcovia.` : `Hi ${student.parentName || 'Parent'}, ${student.name || 'your student'} has not added today's study log yet. Please check in with them.`,
    guard: 'study-log-missing', scheduledAt, variables: { studentName: student.name || 'your student', parentName: student.parentName || 'Parent', dayKey }
  }, session);
}
async function scheduleEngagementNudges() {
  const settings = await getSettings(db), currentTime = automationNow(settings), dayKey = istDayKey(currentTime), minute = timeOfDay(currentTime);
  const { start, end } = istDayRange(dayKey);
  const activeStudents = await db.collection('students').find({ stage: 'Active', setupCompletedAt: { $type: 'date' }, engagementAutomationPaused: { $ne: true } }).sort({ updatedAt: -1 }).limit(1000).toArray();
  for (const student of activeStudents) {
    const loggedToday = await db.collection('studyLogs').findOne({ studentId: student._id, createdAt: { $gte: start, $lt: new Date(end) } });
    const trackId = `${student._id}:${dayKey}`;
    if (loggedToday) {
      await db.collection('engagementDaily').updateOne({ _id: trackId }, { $set: { completedAt: loggedToday.createdAt, updatedAt: now() } }, { upsert: true });
      await db.collection('students').updateOne({ _id: student._id }, { $set: { engagementMissedDays: 0, engagementLastCheckedDate: dayKey }, $unset: { engagementInactivityEscalatedAt: '' } });
      await db.collection('notifications').updateMany({ studentId: student._id, 'variables.dayKey': dayKey, guard: 'study-log-missing', status: 'queued' }, { $set: { status: 'skipped', skipReason: 'Study log submitted', updatedAt: now() } });
      continue;
    }
    if (minute >= minuteOf(settings.dailyStudyNudgeTime || '18:00')) {
      const transaction = client.startSession(); let emitted = [];
      try {
        await transaction.withTransaction(async () => {
          const tracking = db.collection('engagementDaily');
          await tracking.updateOne({ _id: trackId }, { $setOnInsert: { _id: trackId, studentId: student._id, dayKey, createdAt: now() } }, { upsert: true, session: transaction });
          const current = await tracking.findOne({ _id: trackId }, { session: transaction });
          if (current.studentNudgeAt || current.completedAt) return;
          const claim = await tracking.updateOne({ _id: trackId, studentNudgeAt: { $exists: false }, completedAt: { $exists: false } }, { $set: { studentNudgeAt: currentTime, updatedAt: now() } }, { session: transaction });
          if (!claim.modifiedCount) return;
          await queueStudyNudge(student, dayKey, 'student', transaction, currentTime);
          const streak = await db.collection('students').updateOne({ _id: student._id, engagementLastCheckedDate: { $ne: dayKey } }, { $inc: { engagementMissedDays: 1 }, $set: { engagementLastCheckedDate: dayKey, updatedAt: now() } }, { session: transaction });
          if (streak.modifiedCount) {
            const refreshed = await db.collection('students').findOne({ _id: student._id }, { session: transaction });
            const threshold = Math.max(2, Math.min(30, Number(settings.inactivityEscalationDays) || 3));
            if (Number(refreshed.engagementMissedDays || 0) >= threshold && !refreshed.engagementInactivityEscalatedAt) {
              await db.collection('students').updateOne({ _id: student._id, engagementInactivityEscalatedAt: { $exists: false } }, { $set: { engagementInactivityEscalatedAt: currentTime } }, { session: transaction });
              emitted = await notifyAssignedCro(student._id, { type: 'engagement_inactivity_escalation', title: 'Repeated study inactivity', message: `${student.name || 'A student'} has missed study logs for ${refreshed.engagementMissedDays} consecutive days. Last activity: ${student.lastActivityAt ? new Date(student.lastActivityAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'none recorded'}. ${settings.escalation || ''}` }, { session: transaction, eventKey: `${student._id}:study-inactivity:${dayKey}` }) || [];
            }
          }
        });
      } finally { await transaction.endSession(); }
      for (const item of emitted) staffNotificationBus.emit(item.audience === 'admin' ? 'admin' : `cro:${item.croId}`, item);
    }
    const followUpHours = Math.max(1, Math.min(168, Number(settings.parentStudyFollowUpHours) || 4));
    const pendingFollowUps = await db.collection('engagementDaily').find({ studentId: student._id, parentNudgeAt: { $exists: false }, completedAt: { $exists: false }, studentNudgeAt: { $type: 'date' } }).sort({ studentNudgeAt: 1 }).limit(30).toArray();
    for (const pending of pendingFollowUps) {
      const sentStudentNudge = await db.collection('notifications').findOne({ studentId: student._id, action: 'study-log-student', 'variables.dayKey': pending.dayKey, status: 'delivered' }, { sort: { deliveredAt: 1 } });
      if (!sentStudentNudge?.deliveredAt || new Date(sentStudentNudge.deliveredAt).getTime() + followUpHours * 3600000 > currentTime.getTime()) continue;
      const pendingRange = istDayRange(pending.dayKey);
      const followUpLog = await db.collection('studyLogs').findOne({ studentId: student._id, createdAt: { $gte: pendingRange.start, $lt: new Date(pendingRange.end) } });
      if (followUpLog) { await db.collection('engagementDaily').updateOne({ _id: pending._id }, { $set: { completedAt: followUpLog.createdAt, updatedAt: now() } }); continue; }
      const tx = client.startSession();
      try { await tx.withTransaction(async () => {
        const claimed = await db.collection('engagementDaily').updateOne({ _id: pending._id, parentNudgeAt: { $exists: false }, completedAt: { $exists: false } }, { $set: { parentNudgeAt: currentTime, updatedAt: now() } }, { session: tx });
        if (claimed.modifiedCount) await queueStudyNudge(student, pending.dayKey, 'parent', tx, currentTime);
      }); } finally { await tx.endSession(); }
    }
  }
}
async function queueSessionNotice(sessionRecord, student, status, transaction, scheduledAt) {
  const at = new Date(sessionRecord.startsAt), sessionTime = at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const targets = [
    ...(isIndianPhone(student.studentPhone) ? [{ who: 'student', name: student.name || 'Student', phone: normalizePhone(student.studentPhone), email: '' }] : []),
    { who: 'parent', name: student.parentName || 'Parent', phone: normalizePhone(student.parentPhone), email: normalizeEmail(student.parentEmail) }
  ];
  const variablesFor = target => ({ studentName: student.name || 'Student', recipientName: target.name, sessionStatus: status, sessionTitle: sessionRecord.title, mentorName: sessionRecord.mentorName || 'your mentor', sessionTime });
  for (const target of targets) {
    const channelsToUse = [...(isIndianPhone(target.phone) ? ['sms', 'whatsapp'] : []), ...(isEmail(target.email) ? ['email'] : [])];
    for (const channel of channelsToUse) await queueNotification(db, { studentId: student._id, action: `mentor-session-${status}`, template: 'mentor-session-reminder', variables: variablesFor(target), dedupeKey: `mentor-session:${sessionRecord._id}:${status}:${target.who}:${channel}`, channel, recipient: { name: target.name, address: channel === 'email' ? target.email : target.phone }, subject: `${status === 'missed' ? 'Missed' : 'Upcoming'} session: ${sessionRecord.title}`, body: `${student.name || 'Student'} has a ${status} session: ${sessionRecord.title} with ${sessionRecord.mentorName || 'your mentor'} at ${sessionTime}.`, scheduledAt }, transaction);
  }
}
async function scheduleMentorSessions() {
  const settings = await getSettings(db), currentTime = automationNow(settings), configuredThreshold = Number(settings.sessionReminderHours), threshold = Math.max(0, Math.min(168, Number.isFinite(configuredThreshold) ? configuredThreshold : 24));
  const records = await db.collection('mentorSessions').find({ status: 'scheduled', startsAt: { $lte: new Date(currentTime.getTime() + threshold * 3600000) } }).sort({ startsAt: 1 }).limit(500).toArray();
  for (const item of records) {
    const student = await db.collection('students').findOne({ _id: item.studentId }); if (!student || student.engagementAutomationPaused) continue;
    if (new Date(item.startsAt) <= currentTime) {
      const tx = client.startSession(); let emitted = [];
      try { await tx.withTransaction(async () => {
        const changed = await db.collection('mentorSessions').updateOne({ _id: item._id, status: 'scheduled' }, { $set: { status: 'missed', missedAt: currentTime, updatedAt: now() } }, { session: tx });
        if (!changed.modifiedCount) return;
        await queueSessionNotice({ ...item, status: 'missed' }, student, 'missed', tx, currentTime);
        emitted = await notifyAssignedCro(student._id, { type: 'mentor_session_missed', title: 'Mentor session missed', message: `${student.name || 'A student'} missed “${item.title}” with ${item.mentorName || 'their mentor'} scheduled for ${new Date(item.startsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.` }, { session: tx, eventKey: `${item._id}:missed` }) || [];
      }); } finally { await tx.endSession(); }
      for (const notification of emitted) staffNotificationBus.emit(notification.audience === 'admin' ? 'admin' : `cro:${notification.croId}`, notification);
    } else if (!item.reminderSentAt && new Date(item.startsAt).getTime() - currentTime.getTime() <= threshold * 3600000) {
      const tx = client.startSession(); let emitted = [];
      try { await tx.withTransaction(async () => {
        const changed = await db.collection('mentorSessions').updateOne({ _id: item._id, status: 'scheduled', reminderSentAt: { $exists: false } }, { $set: { reminderSentAt: currentTime, updatedAt: now() } }, { session: tx });
        if (!changed.modifiedCount) return;
        await queueSessionNotice(item, student, 'upcoming', tx, currentTime);
        emitted = await notifyAssignedCro(student._id, { type: 'mentor_session_pending', title: 'Upcoming mentor session', message: `${student.name || 'A student'} has “${item.title}” with ${item.mentorName || 'their mentor'} at ${new Date(item.startsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.` }, { session: tx, eventKey: `${item._id}:upcoming` }) || [];
      }); } finally { await tx.endSession(); }
      for (const notification of emitted) staffNotificationBus.emit(notification.audience === 'admin' ? 'admin' : `cro:${notification.croId}`, notification);
    }
  }
}

app.post('/api/admin/auth/login', asyncRoute(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin credentials are not configured in the local environment.' });
  if (!secureEqual(username, process.env.ADMIN_USERNAME) || !secureEqual(password, process.env.ADMIN_PASSWORD)) return res.status(401).json({ error: 'Username or password is incorrect.' });
  const token = makeToken(), expiresAt = new Date(Date.now() + 30 * 86400000);
  const name = process.env.ADMIN_NAME || 'Admin';
  await db.collection('sessions').insertOne({ _id: randomUUID(), role: 'admin', name, tokenHash: hash(token), createdAt: now(), expiresAt });
  res.json({ token, expiresAt, role: 'admin', name });
}));

app.post('/api/cro/auth/otp/request', asyncRoute(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  const cro = await db.collection('croUsers').findOne({ email, status: 'Active' });
  if (!cro) return res.status(202).json({ ok: true, message: 'If this is an active CRO email, a code will arrive in the mock email inbox.' });
  const challenges = db.collection('otpChallenges');
  const recent = await challenges.countDocuments({ flow: 'cro', email, createdAt: { $gte: new Date(Date.now() - 10 * 60000) } });
  if (recent >= 5) return res.status(429).json({ error: 'Too many codes requested. Please wait a few minutes.' });
  const code = makeOtp(), challengeId = randomUUID();
  await challenges.insertOne({ _id: challengeId, flow: 'cro', email, croId: cro._id, codeHash: hash(code), attempts: 0, consumedAt: null, createdAt: now(), expiresAt: new Date(Date.now() + 5 * 60000) });
  await queueNotification(db, {
    action: 'cro-login-otp', template: 'cro-login-otp', channel: 'email', dedupeKey: `cro-login:${challengeId}`,
    recipient: { name: cro.name, address: email }, subject: 'Your Alcovia admin sign-in code', variables: { code },
    body: `Your Alcovia sign-in code is ${code}. It expires in 5 minutes.`
  });
  processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.status(202).json({ ok: true, message: 'A sign-in code was sent to the mock email inbox.' });
}));

app.post('/api/cro/auth/otp/verify', asyncRoute(async (req, res) => {
  const email = normalizeEmail(req.body?.email), code = String(req.body?.code || '');
  if (!isEmail(email) || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the email and six-digit code.' });
  const challenge = await db.collection('otpChallenges').findOne({ flow: 'cro', email, consumedAt: null, expiresAt: { $gt: now() } }, { sort: { createdAt: -1 } });
  if (!challenge) return res.status(401).json({ error: 'The sign-in code is invalid or expired.' });
  if (challenge.attempts >= 5) return res.status(429).json({ error: 'Too many incorrect codes. Request a new code.' });
  if (hash(code) !== challenge.codeHash) {
    await db.collection('otpChallenges').updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    return res.status(401).json({ error: 'The sign-in code is invalid or expired.' });
  }
  const cro = await db.collection('croUsers').findOne({ _id: challenge.croId, status: 'Active' });
  if (!cro) return res.status(403).json({ error: 'This CRO account is not active.' });
  await db.collection('otpChallenges').updateOne({ _id: challenge._id, consumedAt: null }, { $set: { consumedAt: now() } });
  const token = makeToken(), expiresAt = new Date(Date.now() + 30 * 86400000);
  await db.collection('sessions').insertOne({ _id: randomUUID(), role: 'cro', croId: cro._id, name: cro.name, email: cro.email, tokenHash: hash(token), createdAt: now(), expiresAt });
  res.json({ token, expiresAt, role: 'cro', name: cro.name, email: cro.email, croId: cro._id });
}));

app.use('/api/cro', requireCro);
app.get('/api/cro/dashboard', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  if (!cro) return res.status(404).json({ error: 'CRO account not found.' });
  const students = await db.collection('students').find(croStudentScope(cro)).sort({ updatedAt: -1 }).limit(500).toArray();
  const studentIds = students.map(student => student._id);
  const [deliveryCount, pending, unreadNotifications, stages] = await Promise.all([
    db.collection('notifications').countDocuments({ studentId: { $in: studentIds } }),
    db.collection('notifications').countDocuments({ studentId: { $in: studentIds }, status: { $in: ['queued', 'failed'] } }),
    db.collection('staffNotifications').countDocuments({ audience: 'cro', croId: cro._id, read: false }),
    db.collection('students').aggregate([{ $match: croStudentScope(cro) }, { $group: { _id: '$stage', count: { $sum: 1 } } }]).toArray()
  ]);
  const active = students.filter(student => student.stage === 'Active').length;
  res.json({ cro: { name: cro.name, email: cro.email }, students, total: students.length, active, onboarding: students.length - active, attention: students.filter(student => student.stage === 'Needs attention').length, deliveryCount, pending, unreadNotifications, stages });
}));
app.get('/api/cro/students', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  if (!cro) return res.status(404).json({ error: 'CRO account not found.' });
  const q = String(req.query.q || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const clauses = [croStudentScope(cro)];
  if (q) clauses.push({ $or: [{ name: { $regex: q, $options: 'i' } }, { parentName: { $regex: q, $options: 'i' } }, { parentEmail: { $regex: q, $options: 'i' } }, { parentPhone: { $regex: q, $options: 'i' } }] });
  res.json(await db.collection('students').find({ $and: clauses }).sort({ updatedAt: -1 }).limit(500).toArray());
}));
app.get('/api/cro/parents', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  if (!cro) return res.status(404).json({ error: 'CRO account not found.' });
  const q = String(req.query.q || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const clauses = [croStudentScope(cro), { $or: [{ parentPhone: { $type: 'string', $ne: '' } }, { parentEmail: { $type: 'string', $ne: '' } }] }];
  if (q) clauses.push({ $or: [{ parentName: { $regex: q, $options: 'i' } }, { parentEmail: { $regex: q, $options: 'i' } }, { parentPhone: { $regex: q, $options: 'i' } }] });
  const parents = await db.collection('students').aggregate([
    { $match: { $and: clauses } },
    { $addFields: { parentKey: { $cond: [{ $ne: [{ $ifNull: ['$parentPhone', ''] }, ''] }, '$parentPhone', '$parentEmail'] } } },
    { $group: { _id: '$parentKey', name: { $first: '$parentName' }, email: { $first: '$parentEmail' }, phone: { $first: '$parentPhone' }, cro: { $first: cro.name }, students: { $push: { id: '$_id', name: '$name', stage: '$stage', source: '$source', createdAt: '$createdAt' } }, lastUpdatedAt: { $max: '$updatedAt' } } },
    { $sort: { lastUpdatedAt: -1, name: 1 } }, { $limit: 500 }
  ]).toArray();
  res.json(parents);
}));
app.get('/api/cro/attention', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  if (!cro) return res.status(404).json({ error: 'CRO account not found.' });
  const staleBefore = new Date(Date.now() - 8 * 3600000);
  const [assignedStudents, pendingLinks] = await Promise.all([
    db.collection('students').find(croStudentScope(cro)).sort({ updatedAt: 1 }).limit(500).toArray(),
    db.collection('linkRequests').find({ status: 'pending' }).sort({ createdAt: -1 }).limit(500).toArray()
  ]);
  const owned = assignedStudents.filter(student => student.stage === 'Needs attention' || (student.stage === 'Parent onboarding' && student.updatedAt <= staleBefore)).map(student => ({ ...student, attentionReason: student.stage === 'Parent onboarding' ? 'Parent onboarding is waiting for more than 8 hours.' : 'This student is marked as needing attention.' }));
  const assignedIds = new Set(owned.map(student => student._id));
  for (const request of pendingLinks) {
    const student = assignedStudents.find(row => row._id === request.studentId);
    if (student && !assignedIds.has(student._id)) { owned.push({ ...student, attentionReason: 'Parent requested a fresh onboarding link.', attentionAt: request.createdAt }); assignedIds.add(student._id); }
  }
  const assignedStudentIds = assignedStudents.map(student => student._id);
  const failures = await db.collection('notifications').find({ studentId: { $in: assignedStudentIds }, status: 'failed' }).sort({ updatedAt: -1 }).limit(200).toArray();
  for (const failure of failures) {
    const student = assignedStudents.find(row => row._id === failure.studentId);
    if (!student) continue;
    const existing = owned.find(row => row._id === student._id);
    const reason = `${failure.channel || 'A'} ${failure.channel ? 'notification' : ''} delivery failed${failure.error ? `: ${failure.error}` : '.'}`;
    if (existing) existing.attentionReason += ` ${reason}`;
    else { owned.push({ ...student, attentionReason: reason, attentionAt: failure.updatedAt }); assignedIds.add(student._id); }
  }
  res.json(owned);
}));
app.get('/api/cro/engagement', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  if (!cro) return res.status(404).json({ error: 'CRO account not found.' });
  const students = await db.collection('students').find(croStudentScope(cro)).sort({ updatedAt: -1 }).limit(500).toArray();
  const studentIds = students.map(student => student._id), since = new Date(Date.now() - 7 * 86400000);
  const logs = await db.collection('studyLogs').find({ studentId: { $in: studentIds }, createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(10000).toArray();
  const activeIds = new Set(logs.map(log => log.studentId));
  const totalMinutes = logs.reduce((sum, log) => sum + Number(log.minutes || 0), 0);
  const activeDays = new Set(logs.map(log => `${log.studentId}:${log.createdAt.toISOString().slice(0, 10)}`)).size;
  const goalsMet = new Set(logs.filter(log => Number(log.minutes || 0) >= 45).map(log => log.studentId)).size;
  res.json({ total: students.length, weeklyActive: activeIds.size, weeklyActivePct: students.length ? Math.round(activeIds.size * 100 / students.length) : 0, averageDailyHours: activeDays ? (totalMinutes / activeDays / 60).toFixed(1) : '0.0', longSessionPct: students.length ? Math.round(goalsMet * 100 / students.length) : 0, atRisk: students.filter(student => !activeIds.has(student._id)).map(student => ({ ...student, lastActivityAt: student.lastActivityAt || null })), activity: { studyLogs: logs.length, weeklyActive: activeIds.size, minutes: totalMinutes } });
}));
app.get('/api/cro/notifications', asyncRoute(async (req, res) => {
  const rows = await db.collection('staffNotifications').find({ audience: 'cro', croId: req.staffSession.croId }).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ items: rows, unread: rows.filter(item => !item.read).length });
}));
app.patch('/api/cro/notifications/read-all', asyncRoute(async (req, res) => {
  await db.collection('staffNotifications').updateMany({ audience: 'cro', croId: req.staffSession.croId, read: false }, { $set: { read: true, readAt: now() } });
  res.json({ ok: true });
}));
app.patch('/api/cro/notifications/:notificationId/read', asyncRoute(async (req, res) => {
  const result = await db.collection('staffNotifications').updateOne({ _id: req.params.notificationId, audience: 'cro', croId: req.staffSession.croId }, { $set: { read: true, readAt: now() } });
  res.json({ ok: result.matchedCount > 0 });
}));
app.get('/api/staff/notifications/stream', requireRoles('admin', 'cro'), (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders?.();
  const eventName = req.staffSession.role === 'admin' ? 'admin' : `cro:${req.staffSession.croId}`;
  const send = notification => res.write(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`);
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 25000);
  staffNotificationBus.on(eventName, send);
  req.on('close', () => { clearInterval(heartbeat); staffNotificationBus.off(eventName, send); });
});
app.get('/api/cro/students/:studentId/notifications', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  const student = cro && await db.collection('students').findOne({ _id: req.params.studentId, ...croStudentScope(cro) });
  if (!student) return res.status(404).json({ error: 'Assigned student not found.' });
  res.json(await db.collection('notifications').find({ studentId: student._id }).sort({ createdAt: -1 }).limit(500).toArray());
}));
app.post('/api/cro/students/:studentId/resend', asyncRoute(async (req, res) => {
  const cro = await db.collection('croUsers').findOne({ _id: req.staffSession.croId, status: 'Active' });
  const student = cro && await db.collection('students').findOne({ _id: req.params.studentId, ...croStudentScope(cro), stage: 'Parent onboarding', source: { $in: ['payment', 'trial'] } });
  if (!student) return res.status(404).json({ error: 'Assigned pending student not found.' });
  await sendParentOnboardingLink(db, { studentId: student._id, parent: { name: student.parentName, email: student.parentEmail, phone: student.parentPhone }, studentName: student.name, dedupePrefix: `cro-resend:${randomUUID()}`, clientUrl: clientBaseUrl(req) });
  processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.status(202).json({ ok: true });
}));

app.use('/api/admin', requireAdmin);
app.use('/api/demo', requireAdmin);
app.get('/api/admin/auth/me', asyncRoute(async (req, res) => res.json({ role: req.staffSession.role, name: req.staffSession.name })));
app.get('/api/admin/templates', asyncRoute(async (_req, res) => {
  const templates = await db.collection('messageTemplates').find().toArray();
  const order = ['parent-onboarding-reminder', 'fee-reminder', 'attendance-alert', 'event-announcement', 'exam-schedule', 'result-update', 'general-update'];
  templates.sort((a, b) => { const ai = order.indexOf(a._id), bi = order.indexOf(b._id); return (ai < 0 ? order.length : ai) - (bi < 0 ? order.length : bi) || a.name.localeCompare(b.name); });
  res.json(templates);
}));
app.post('/api/admin/templates', asyncRoute(async (req, res) => {
  const { name, description = '', channels: selectedChannels, content = {} } = req.body || {};
  if (!String(name || '').trim() || !Array.isArray(selectedChannels) || !selectedChannels.length || selectedChannels.some(channel => !['email', 'sms', 'whatsapp'].includes(channel))) return res.status(400).json({ error: 'Enter a template name and select at least one supported channel.' });
  if (selectedChannels.some(channel => !String(content[channel]?.body || '').trim())) return res.status(400).json({ error: 'Add message text for each selected channel.' });
  const id = `${String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'template'}-${randomUUID().slice(0, 8)}`;
  const template = { _id: id, name: String(name).trim(), description: String(description).trim(), channels: [...new Set(selectedChannels)], content: Object.fromEntries(selectedChannels.map(channel => [channel, { subject: String(content[channel]?.subject || ''), body: String(content[channel].body) }])), active: true, createdAt: now(), updatedAt: now(), updatedBy: req.staffSession.name || 'Admin' };
  await db.collection('messageTemplates').insertOne(template);
  res.status(201).json(template);
}));
app.put('/api/admin/templates/:templateId', asyncRoute(async (req, res) => {
  const { name, description = '', channels: selectedChannels, content = {}, active = true } = req.body || {};
  if (!String(name || '').trim() || !Array.isArray(selectedChannels) || !selectedChannels.length || selectedChannels.some(channel => !['email', 'sms', 'whatsapp'].includes(channel))) return res.status(400).json({ error: 'Enter a template name and select at least one supported channel.' });
  if (selectedChannels.some(channel => !String(content[channel]?.body || '').trim())) return res.status(400).json({ error: 'Add message text for each selected channel.' });
  const result = await db.collection('messageTemplates').findOneAndUpdate({ _id: req.params.templateId }, { $set: { name: String(name).trim(), description: String(description).trim(), channels: [...new Set(selectedChannels)], content: Object.fromEntries(selectedChannels.map(channel => [channel, { subject: String(content[channel]?.subject || ''), body: String(content[channel].body) }])), active: Boolean(active), updatedAt: now(), updatedBy: req.staffSession.name || 'Admin' } }, { returnDocument: 'after' });
  if (!result) return res.status(404).json({ error: 'Template not found.' });
  res.json(result);
}));
app.delete('/api/admin/templates/:templateId', asyncRoute(async (req, res) => {
  const result = await db.collection('messageTemplates').updateOne({ _id: req.params.templateId }, { $set: { active: false, updatedAt: now(), updatedBy: req.staffSession.name || 'Admin' } });
  if (!result.matchedCount) return res.status(404).json({ error: 'Template not found.' });
  res.json({ ok: true });
}));
app.get('/api/admin/questions', asyncRoute(async (_req, res) => {
  const saved = await db.collection('questionFlows').findOne({ _id: 'student-onboarding' });
  res.json({ draft: saved?.draft || defaultQuestionFlow, published: saved?.publishedFlow || defaultQuestionFlow, publishedAt: saved?.publishedAt || null });
}));
app.put('/api/admin/questions', asyncRoute(async (req, res) => {
  let draft;
  try { draft = validateQuestionFlow(req.body?.flow); }
  catch (error) { return res.status(400).json({ error: error.message }); }
  await db.collection('questionFlows').updateOne({ _id: 'student-onboarding' }, { $set: { draft, updatedAt: now(), updatedBy: req.staffSession.name || 'Admin' } }, { upsert: true });
  res.json({ draft });
}));
app.post('/api/admin/questions/publish', asyncRoute(async (_req, res) => {
  const saved = await db.collection('questionFlows').findOne({ _id: 'student-onboarding' });
  let published;
  try { published = validateQuestionFlow(saved?.draft || defaultQuestionFlow, { requireReachable: true }); }
  catch (error) { return res.status(400).json({ error: error.message }); }
  published.version = Number(saved?.publishedFlow?.version || 0) + 1;
  const publishedAt = now();
  await db.collection('questionFlows').updateOne({ _id: 'student-onboarding' }, { $set: { publishedFlow: published, publishedAt, updatedAt: publishedAt, publishedBy: 'Admin' } }, { upsert: true });
  res.json({ published, publishedAt });
}));
app.get('/api/admin/staff-notifications', asyncRoute(async (_req, res) => {
  const items = await db.collection('staffNotifications').find({ audience: 'admin' }).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ items, unread: items.filter(item => !item.read).length });
}));
app.patch('/api/admin/staff-notifications/read-all', asyncRoute(async (_req, res) => {
  await db.collection('staffNotifications').updateMany({ audience: 'admin', read: false }, { $set: { read: true, readAt: now() } });
  res.json({ ok: true });
}));
app.patch('/api/admin/staff-notifications/:notificationId/read', asyncRoute(async (req, res) => {
  const result = await db.collection('staffNotifications').updateOne({ _id: req.params.notificationId, audience: 'admin' }, { $set: { read: true, readAt: now() } });
  res.json({ ok: result.matchedCount > 0 });
}));
app.get('/api/mock/payments', asyncRoute(async (_req, res) => res.json(await db.collection('payments').find().sort({ createdAt: -1 }).limit(500).toArray())));
const publicStudent = ({ _id, name, email, stage, grade, interests, examPreparation, cro, parentName }) => ({ _id, name, email, stage, grade, interests: interests || [], examPreparation: examPreparation ?? null, cro, parentName });
const validToken = async (raw, flow) => {
  if (!raw || raw.length < 32) return null;
  const token = await db.collection('onboardingTokens').findOne({ tokenHash: hash(raw), status: 'active', expiresAt: { $gt: now() }, ...(flow ? { flow } : {}) });
  return token;
};
const tokenFromRequest = req => req.params.token || req.body?.token || req.query.token;
const channelAddress = (channel, value) => channel === 'email' ? normalizeEmail(value) : normalizePhone(value);
const autoAssignCros = ['Neha Iyer', 'Rohit Mehta', 'Arjun Nair', 'Sana Khan'];
async function chooseCroForPayment(parent, session) {
  const normalizedPhone = normalizePhone(parent.phone), normalizedEmail = normalizeEmail(parent.email);
  const existing = await db.collection('students').findOne({
    $or: [{ parentPhone: normalizedPhone }, { parentEmail: normalizedEmail }]
  }, { sort: { createdAt: 1 }, session });
  const assigned = value => typeof value === 'string' && value.trim() !== '' && value !== 'Unassigned';
  if (assigned(existing?.parentCro)) return existing.parentCro;
  if (assigned(existing?.cro)) return existing.cro;
  const counter = await db.collection('settings').findOneAndUpdate(
    { _id: 'automation' }, { $inc: { autoCroCounter: 1 } }, { session, returnDocument: 'before' }
  );
  return autoAssignCros[(Number(counter?.autoCroCounter) || 0) % autoAssignCros.length];
}
async function syncPaidCroAssignments() {
  const paidStudents = await db.collection('students').find({ source: 'payment' }).sort({ createdAt: 1 }).toArray();
  for (const student of paidStudents) {
    const assignedCro = student.cro && student.cro !== 'Unassigned'
      ? (student.parentCro && student.parentCro !== 'Unassigned' ? student.parentCro : student.cro)
      : await chooseCroForPayment({ phone: student.parentPhone, email: student.parentEmail });
    await db.collection('students').updateOne({ _id: student._id }, { $set: { cro: assignedCro, parentCro: assignedCro, studentCro: assignedCro } });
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

async function createPaymentPipeline({ idempotencyKey, status, amount, parent, studentName, cro = 'Unassigned', source = 'payment', clientUrl }) {
  const payments = db.collection('payments');
  const existing = await payments.findOne({ idempotencyKey });
  if (existing) return { payment: existing, studentId: existing.studentId, duplicate: true };
  const session = client.startSession();
  let created;
  try {
    await session.withTransaction(async () => {
      const payment = {
        _id: randomUUID(), idempotencyKey, status, amount: Number(amount ?? 2500000), currency: 'INR',
        customer: { ...parent, email: normalizeEmail(parent.email), phone: normalizePhone(parent.phone) },
        source, createdAt: now(), updatedAt: now()
      };
      await payments.insertOne(payment, { session });
      if (status === 'captured' || status === 'trial') {
        const assignedCro = source === 'payment' ? await chooseCroForPayment(payment.customer, session) : cro;
        const pipeline = await beginParentOnboarding(db, { paymentId: payment._id, parent: payment.customer, studentName, cro: assignedCro, source, clientUrl }, session);
        payment.studentId = pipeline.studentId;
        await payments.updateOne({ _id: payment._id }, { $set: { studentId: pipeline.studentId, updatedAt: now() } }, { session });
      }
      created = payment;
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = await payments.findOne({ idempotencyKey });
      if (duplicate) return { payment: duplicate, studentId: duplicate.studentId, duplicate: true };
    }
    throw error;
  } finally {
    await session.endSession();
  }
  if (created?.studentId && !created.duplicate && (status === 'captured' || status === 'trial')) {
    await notifyAssignedCro(created.studentId, { type: 'student_assigned', title: 'New student assigned', message: `${studentName || 'A new student'} was added to your onboarding pipeline.` });
  }
  return { payment: created, studentId: created.studentId, duplicate: false };
}

await syncPaidCroAssignments();
console.log('MongoDB connected; workflow indexes ready.');

app.get('/health', (_req, res) => res.json({ status: 'ok', database: 'connected' }));
app.get('/api/app/download', (_req, res) => res.redirect(302, process.env.APP_DOWNLOAD_URL || 'https://alcovia.in/app'));
app.get('/api/demo', asyncRoute(async (_req, res) => {
  const [students, notifications, settings] = await Promise.all([
    db.collection('students').find().sort({ updatedAt: -1 }).limit(500).toArray(),
    db.collection('notifications').find().sort({ createdAt: -1 }).limit(500).toArray(),
    getSettings(db)
  ]);
  res.json({ students, notifications, settings });
}));

// Payment and trial entry points share one idempotent onboarding pipeline.
app.post('/api/payments/mock', asyncRoute(async (req, res) => {
  const { idempotencyKey, status = 'captured', parent, studentName = '', amount = 2500000 } = req.body || {};
  if (!idempotencyKey || !/^[\w:.-]{8,160}$/.test(idempotencyKey)) return res.status(400).json({ error: 'A valid idempotencyKey is required.' });
  if (!['captured', 'failed', 'pending'].includes(status)) return res.status(400).json({ error: 'Unsupported payment status.' });
  if (!parent?.name?.trim() || !isEmail(parent.email) || !isIndianPhone(parent.phone) || !parent?.city?.trim()) return res.status(400).json({ error: 'Enter a name, valid email, Indian mobile number, and city.' });
  const result = await createPaymentPipeline({ idempotencyKey, status, amount, parent, studentName, clientUrl: clientBaseUrl(req) });
  if (status === 'captured') await processQueue(db, { onFailed: notifyQueueFailure });
  const delivery = result.studentId ? await db.collection('notifications').find({ studentId: result.studentId, action: 'parent-onboarding' }).sort({ createdAt: -1 }).toArray() : [];
  res.status(result.duplicate ? 200 : 201).json({ payment: result.payment, studentId: result.studentId || null, duplicate: result.duplicate, delivery });
}));

app.post('/api/admin/students/trial', asyncRoute(async (req, res) => {
  const { parent, studentName = '', cro = 'Unassigned', idempotencyKey } = req.body || {};
  if (!idempotencyKey || !/^[\w:.-]{8,160}$/.test(idempotencyKey)) return res.status(400).json({ error: 'A valid idempotencyKey is required so a repeated trial request cannot create a duplicate.' });
  if (!parent?.name?.trim() || !isEmail(parent.email) || !isIndianPhone(parent.phone)) return res.status(400).json({ error: 'Enter the parent name, valid email, and Indian mobile number.' });
  const result = await createPaymentPipeline({ idempotencyKey: `trial:${idempotencyKey}`, status: 'trial', amount: 0, parent, studentName, cro, source: 'trial', clientUrl: clientBaseUrl(req) });
  await processQueue(db, { onFailed: notifyQueueFailure });
  res.status(result.duplicate ? 200 : 201).json({ payment: result.payment, studentId: result.studentId, duplicate: result.duplicate });
}));

// Secure parent flow: only a hashed opaque token is stored in MongoDB.
app.get('/api/onboarding/:token', asyncRoute(async (req, res) => {
  const token = await db.collection('onboardingTokens').findOne({ tokenHash: hash(req.params.token), status: { $in: ['active', 'completed'] }, expiresAt: { $gt: now() } });
  if (!token) return res.status(410).json({ error: 'This onboarding link is invalid or expired.' });
  const student = await db.collection('students').findOne({ _id: token.studentId });
  if (!student) return res.status(404).json({ error: 'Onboarding record not found.' });
  res.json({ flow: token.flow, verified: Boolean(token.verifiedAt), stage: student.stage, parent: { name: student.parentName, email: student.parentEmail, phone: student.parentPhone }, student: { name: student.name === 'New student' ? '' : student.name, grade: student.grade || '', phone: student.studentPhone || '' } });
}));

app.post('/api/onboarding/:token/otp/request', asyncRoute(async (req, res) => {
  const token = await validToken(req.params.token, 'parent');
  if (!token) return res.status(410).json({ error: 'This onboarding link is invalid or expired.' });
  const student = await db.collection('students').findOne({ _id: token.studentId, stage: 'Parent onboarding' });
  if (!student) return res.status(409).json({ error: 'This parent onboarding has already been completed.' });
  const payment = await db.collection('payments').findOne({ _id: student.paymentId, status: { $in: ['captured', 'trial'] } });
  if (!payment) return res.status(403).json({ error: 'A successful payment or authorized trial is required.' });
  if (!isIndianPhone(student.parentPhone)) return res.status(409).json({ error: 'No valid parent mobile number is associated with this payment.' });
  const challenges = db.collection('otpChallenges');
  const recent = await challenges.countDocuments({ tokenId: token._id, createdAt: { $gte: new Date(Date.now() - 10 * 60000) } });
  if (recent >= 5) return res.status(429).json({ error: 'Too many codes requested. Please wait a few minutes.' });
  const active = await challenges.findOne({ tokenId: token._id, consumedAt: null, expiresAt: { $gt: now() } }, { sort: { createdAt: -1 } });
  if (!active || Date.now() - active.createdAt.getTime() > 60000) {
    const code = makeOtp(), challengeId = randomUUID();
    await challenges.insertOne({ _id: challengeId, tokenId: token._id, studentId: student._id, phone: student.parentPhone, flow: 'parent', codeHash: hash(code), attempts: 0, createdAt: now(), expiresAt: new Date(Date.now() + 5 * 60000), consumedAt: null });
    await enqueueOtp(db, { student, phone: student.parentPhone, code, challengeId });
    processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  }
  res.status(202).json({ ok: true, phone: student.parentPhone, message: 'Verification codes have been sent to your SMS and WhatsApp inboxes.' });
}));

app.post('/api/onboarding/:token/otp/verify', asyncRoute(async (req, res) => {
  const token = await validToken(req.params.token, 'parent');
  if (!token) return res.status(410).json({ error: 'This onboarding link is invalid or expired.' });
  const code = String(req.body?.code || '');
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the six-digit verification code.' });
  const challenge = await db.collection('otpChallenges').findOne({ tokenId: token._id, flow: 'parent', consumedAt: null, expiresAt: { $gt: now() } }, { sort: { createdAt: -1 } });
  if (!challenge) return res.status(401).json({ error: 'The verification code is invalid or expired.' });
  if (challenge.attempts >= 5) return res.status(429).json({ error: 'Too many incorrect codes. Request a new code.' });
  if (hash(code) !== challenge.codeHash) {
    await db.collection('otpChallenges').updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    return res.status(401).json({ error: 'The verification code is invalid or expired.' });
  }
  await db.collection('otpChallenges').updateOne({ _id: challenge._id, consumedAt: null }, { $set: { consumedAt: now() } });
  await db.collection('onboardingTokens').updateOne({ _id: token._id, status: 'active' }, { $set: { verifiedAt: now(), verifiedPhone: challenge.phone } });
  res.json({ ok: true });
}));

app.post('/api/onboarding/link-request', asyncRoute(async (req, res) => {
  const raw = String(req.body?.token || '');
  const token = raw.length >= 32 ? await db.collection('onboardingTokens').findOne({ tokenHash: hash(raw), flow: 'parent' }) : null;
  if (!token) return res.status(404).json({ error: 'We could not match this link to a family. Please contact Alcovia support.' });
  if (token.status === 'active' && token.expiresAt > now()) return res.status(409).json({ error: 'This link is still valid. Open the original link to continue.' });
  const student = await db.collection('students').findOne({ _id: token.studentId });
  if (!student || student.stage !== 'Parent onboarding') return res.status(409).json({ error: 'This onboarding is already complete or no longer pending.' });
  const request = { _id: randomUUID(), studentId: student._id, parentName: student.parentName, parentEmail: student.parentEmail, parentPhone: student.parentPhone, status: 'pending', createdAt: now() };
  try { await db.collection('linkRequests').insertOne(request); await notifyAssignedCro(student._id, { type: 'link_requested', title: 'Parent requested a new link', message: `${student.parentName || 'A parent'} requested a fresh onboarding link for ${student.name || 'their student'}.` }); }
  catch (error) { if (error.code !== 11000) throw error; }
  res.status(202).json({ ok: true, message: 'Your request is waiting for the Alcovia team to send a new secure link.' });
}));

app.post('/api/onboarding/:token/parent', asyncRoute(async (req, res) => {
  const token = await validToken(req.params.token, 'parent');
  if (!token) return res.status(410).json({ error: 'This onboarding link is invalid or expired.' });
  if (!token.verifiedAt) return res.status(403).json({ error: 'Verify the payment mobile number before continuing.' });
  const name = String(req.body?.name || '').trim(), email = normalizeEmail(req.body?.email), relationship = String(req.body?.relationship || '').trim();
  if (!name || !isEmail(email) || !['Mother', 'Father', 'Guardian', 'Other'].includes(relationship)) return res.status(400).json({ error: 'Enter the required parent information.' });
  const result = await db.collection('students').updateOne({ _id: token.studentId, parentSubmittedAt: null }, { $set: { parentName: name, parentEmail: email, relationship, stage: 'Student details', parentSubmittedAt: now(), updatedAt: now() } });
  if (!result.matchedCount) return res.status(409).json({ error: 'Parent information has already been submitted.' });
  await notifyAssignedCro(token.studentId, { type: 'parent_onboarding_complete', title: 'Parent onboarding completed', message: `${name} completed parent onboarding.` });
  res.json({ ok: true, stage: 'Student details' });
}));

app.post('/api/onboarding/:token/student', asyncRoute(async (req, res) => {
  const token = await validToken(req.params.token, 'parent');
  if (!token) return res.status(410).json({ error: 'This onboarding link is invalid or expired.' });
  if (!token.verifiedAt) return res.status(403).json({ error: 'Verify the payment mobile number before continuing.' });
  const name = String(req.body?.name || '').trim(), grade = String(req.body?.grade || '').trim();
  const studentPhone = req.body?.phone ? normalizePhone(req.body.phone) : '';
  if (!name || !grade || req.body?.consent !== true || (studentPhone && !isIndianPhone(studentPhone))) return res.status(400).json({ error: 'Enter the student name and grade and accept the parent/guardian consent.' });
  const student = await db.collection('students').findOne({ _id: token.studentId });
  if (!student || student.parentSubmittedAt == null) return res.status(409).json({ error: 'Complete the parent information first.' });
  const installStartedAt = now();
  const parentSessionToken = makeToken(), parentSessionExpiresAt = new Date(Date.now() + 30 * 86400000);
  const appLink = process.env.APP_DOWNLOAD_URL || 'https://alcovia.in/app';
  const recipients = [{ label: 'parent', name: student.parentName, phone: student.parentPhone, email: student.parentEmail }];
  if (studentPhone) recipients.push({ label: 'student', name, phone: studentPhone });
  const onboardingSession = client.startSession();
  let submitted = false;
  try {
    await onboardingSession.withTransaction(async () => {
      submitted = false;
      const result = await db.collection('students').updateOne(
        { _id: token.studentId, stage: 'Student details', firstLoginAt: null },
        { $set: { name, grade, studentPhone, stage: 'App install', appInstallStartedAt: installStartedAt, appReminderCount: 0, updatedAt: installStartedAt } },
        { session: onboardingSession }
      );
      if (!result.matchedCount) return;
      submitted = true;
      await db.collection('onboardingTokens').updateOne({ _id: token._id, status: 'active' }, { $set: { status: 'completed', completedAt: now() } }, { session: onboardingSession });
      await db.collection('sessions').insertOne({ _id: randomUUID(), role: 'parent', studentId: student._id, parentPhone: student.parentPhone, tokenHash: hash(parentSessionToken), createdAt: now(), expiresAt: parentSessionExpiresAt }, { session: onboardingSession });
      for (const recipient of recipients) {
        const suffix = `${token.studentId}:${recipient.label}`;
        const channelsToSend = recipient.email ? ['email', 'sms', 'whatsapp'] : ['sms', 'whatsapp'];
        for (const channel of channelsToSend) await queueNotification(db, {
          studentId: token.studentId, action: 'app-download', template: 'app-download', channel, variables: { parentName: recipient.name, studentName: name, link: appLink },
          dedupeKey: `app-download:${suffix}:${channel}`, recipient: { name: recipient.name, address: channel === 'email' ? recipient.email : recipient.phone },
          subject: 'Download the Alcovia app', body: `Hi ${recipient.name}, ${name}'s Alcovia profile is ready. Download the app: ${appLink}`,
          actionUrl: appLink, guard: 'app-not-installed',
          fallback: (channel === 'email' ? isIndianPhone(recipient.phone) : isEmail(recipient.email)) ? { channel: channel === 'email' ? 'sms' : 'email', notification: {
            template: 'app-download', recipient: { name: recipient.name, address: channel === 'email' ? recipient.phone : normalizeEmail(recipient.email) },
            subject: 'Download the Alcovia app', body: `Hi ${recipient.name}, ${name}'s Alcovia profile is ready. Download the app: ${appLink}`,
            actionUrl: appLink, guard: 'app-not-installed'
          } } : null
        }, onboardingSession);
      }
      await notifyAssignedCro(token.studentId, { type: 'student_profile_complete', title: 'Student profile completed', message: `${name}'s profile is ready and app download instructions have been queued for the family.` }, { session: onboardingSession, eventKey: `${student._id}:student-profile-complete` });
    });
  } finally { await onboardingSession.endSession(); }
  if (!submitted) return res.status(409).json({ error: 'Student details have already been submitted.' });
  processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.json({ ok: true, stage: 'App install', parentSessionToken, parentSessionExpiresAt });
}));

app.post('/api/onboarding/:token/parent-session', asyncRoute(async (req, res) => {
  const token = await db.collection('onboardingTokens').findOne({ tokenHash: hash(req.params.token), flow: 'parent', status: 'completed', expiresAt: { $gt: now() }, verifiedAt: { $exists: true } });
  if (!token) return res.status(410).json({ error: 'This verified onboarding link is invalid or expired.' });
  const student = await db.collection('students').findOne({ _id: token.studentId, parentSubmittedAt: { $ne: null }, stage: { $in: ['App install', 'Active'] } });
  if (!student) return res.status(409).json({ error: 'Parent onboarding is not complete yet.' });
  const parentSessionToken = makeToken(), expiresAt = new Date(Date.now() + 30 * 86400000);
  await db.collection('sessions').insertOne({ _id: randomUUID(), role: 'parent', studentId: student._id, parentPhone: student.parentPhone, tokenHash: hash(parentSessionToken), createdAt: now(), expiresAt });
  res.json({ parentSessionToken, expiresAt });
}));

// One-time-password login is rate limited by the live challenge record and never returns the code.
app.post('/api/auth/otp/request', asyncRoute(async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!isIndianPhone(phone)) return res.status(400).json({ error: 'Enter a valid Indian mobile number.' });
  const student = await db.collection('students').findOne({ source: { $in: ['payment', 'trial'] }, stage: { $in: ['App install', 'Active'] }, $or: [{ studentPhone: phone }, { parentPhone: phone }] }, { sort: { updatedAt: -1 } });
  if (!student) return res.status(202).json({ ok: true, message: 'If this number is registered, a verification code will arrive shortly.' });
  if (!student.appInstalledAt) await db.collection('students').updateOne({ _id: student._id, firstLoginAt: null }, { $set: { appInstalledAt: now(), updatedAt: now() } });
  const activeChallenges = db.collection('otpChallenges');
  const recent = await activeChallenges.countDocuments({ phone, createdAt: { $gte: new Date(Date.now() - 10 * 60000) }, consumedAt: null });
  if (recent >= 3) return res.status(429).json({ error: 'Too many codes requested. Please wait a few minutes.' });
  const code = makeOtp(), challengeId = randomUUID();
  await activeChallenges.insertOne({ _id: challengeId, studentId: student._id, phone, codeHash: hash(code), attempts: 0, createdAt: now(), expiresAt: new Date(Date.now() + 5 * 60000), consumedAt: null });
  await enqueueOtp(db, { student, phone, code });
  processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.status(202).json({ ok: true, message: 'If this number is registered, a verification code will arrive shortly.' });
}));

app.post('/api/auth/otp/verify', asyncRoute(async (req, res) => {
  const phone = normalizePhone(req.body?.phone), code = String(req.body?.code || '');
  if (!isIndianPhone(phone) || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the valid mobile number and six-digit code.' });
  const challenge = await db.collection('otpChallenges').findOne({ phone, consumedAt: null, expiresAt: { $gt: now() } }, { sort: { createdAt: -1 } });
  if (!challenge) return res.status(401).json({ error: 'The verification code is invalid or expired.' });
  if (challenge.attempts >= 5) return res.status(429).json({ error: 'Too many incorrect codes. Request another code.' });
  if (hash(code) !== challenge.codeHash) {
    await db.collection('otpChallenges').updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    return res.status(401).json({ error: 'The verification code is invalid or expired.' });
  }
  await db.collection('otpChallenges').updateOne({ _id: challenge._id, consumedAt: null }, { $set: { consumedAt: now() } });
  const student = await db.collection('students').findOne({ _id: challenge.studentId });
  if (!student) return res.status(404).json({ error: 'Student account not found.' });
  await db.collection('students').updateOne({ _id: student._id }, { $set: { studentPhone: student.studentPhone || challenge.phone, firstLoginAt: student.firstLoginAt || now(), appInstalledAt: student.appInstalledAt || now(), stage: 'Active', updatedAt: now() } });
  if (!student.firstLoginAt) await notifyAssignedCro(student._id, { type: 'student_activated', title: 'Student is now active', message: `${student.name || 'Your student'} completed their first login.` });
  const sessionToken = makeToken(), expiresAt = new Date(Date.now() + 30 * 86400000);
  await db.collection('sessions').insertOne({ _id: randomUUID(), role: 'student', studentId: student._id, tokenHash: hash(sessionToken), createdAt: now(), expiresAt });
  await db.collection('notifications').updateMany({ studentId: student._id, guard: 'first-login-not-complete', status: 'queued' }, { $set: { status: 'skipped', skipReason: 'Student logged in', updatedAt: now() } });
  res.json({ token: sessionToken, expiresAt, student: publicStudent(student) });
}));

const authenticateStudent = asyncRoute(async (req, res, next) => {
  const raw = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!raw) return res.status(401).json({ error: 'Sign in is required.' });
  const session = await db.collection('sessions').findOne({ tokenHash: hash(raw), expiresAt: { $gt: now() } });
  if (!session || (session.role && session.role !== 'student')) return res.status(401).json({ error: 'Session expired. Sign in again.' });
  req.studentId = session.studentId;
  next();
});

const authenticateParent = asyncRoute(async (req, res, next) => {
  const raw = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!raw) return res.status(401).json({ error: 'Parent sign in is required.' });
  const session = await db.collection('sessions').findOne({ tokenHash: hash(raw), role: 'parent', expiresAt: { $gt: now() } });
  if (!session) return res.status(401).json({ error: 'Parent session expired. Complete sign in again.' });
  req.parentStudentId = session.studentId;
  next();
});

app.get('/api/parent/dashboard', authenticateParent, asyncRoute(async (req, res) => {
  const linkedStudent = await db.collection('students').findOne({ _id: req.parentStudentId });
  if (!linkedStudent) return res.status(404).json({ error: 'Parent account not found.' });
  const familyFilter = linkedStudent.parentPhone ? { parentPhone: linkedStudent.parentPhone } : { parentEmail: linkedStudent.parentEmail };
  const students = await db.collection('students').find(familyFilter).sort({ createdAt: 1 }).project({ name: 1, stage: 1, grade: 1, interests: 1, setupCompletedAt: 1, appInstalledAt: 1, firstLoginAt: 1 }).toArray();
  res.json({ parent: { name: linkedStudent.parentName, email: linkedStudent.parentEmail, phone: linkedStudent.parentPhone }, students });
}));

app.get('/api/student/me', authenticateStudent, asyncRoute(async (req, res) => {
  const student = await db.collection('students').findOne({ _id: req.studentId });
  if (!student) return res.status(404).json({ error: 'Student account not found.' });
  res.json(publicStudent(student));
}));
app.get('/api/student/question-flow', authenticateStudent, asyncRoute(async (req, res) => {
  const [saved, student] = await Promise.all([
    db.collection('questionFlows').findOne({ _id: 'student-onboarding' }),
    db.collection('students').findOne({ _id: req.studentId })
  ]);
  if (!student) return res.status(404).json({ error: 'Student account not found.' });
  const flow = saved?.publishedFlow || defaultQuestionFlow, answers = student.onboardingAnswers || {};
  const question = currentQuestion(flow, answers);
  res.json({ flow: { id: flow.id, name: flow.name, version: flow.version }, question, answers, completed: !question });
}));
app.post('/api/student/question-flow/answer', authenticateStudent, asyncRoute(async (req, res) => {
  const [saved, student] = await Promise.all([
    db.collection('questionFlows').findOne({ _id: 'student-onboarding' }),
    db.collection('students').findOne({ _id: req.studentId })
  ]);
  if (!student) return res.status(404).json({ error: 'Student account not found.' });
  const flow = saved?.publishedFlow || defaultQuestionFlow, answers = student.onboardingAnswers || {};
  const question = currentQuestion(flow, answers);
  if (!question || req.body?.nodeId !== question.id) return res.status(409).json({ error: 'This question is not the next question for your answers. Reload your onboarding flow.' });
  let answer = req.body?.answer;
  if (question.type === 'message') {
    if (answer !== true) return res.status(400).json({ error: 'Continue to the next onboarding step.' });
    answer = true;
  } else if (answer == null || answer === '') {
    if (question.required !== false || !question.skipNodeId) return res.status(400).json({ error: 'Choose an answer for this question.' });
    answer = null;
  } else if (question.answerType === 'multi') {
    if (!Array.isArray(answer)) return res.status(400).json({ error: 'Choose one or more answers.' });
    answer = [...new Set(answer.map(value => String(value)))];
    if (!answer.length || answer.some(value => !question.options.some(option => option.value === value))) return res.status(400).json({ error: 'Choose valid answers for this question.' });
  } else {
    answer = String(answer ?? '');
    if (!question.options.some(option => option.value === answer)) return res.status(400).json({ error: 'Choose a valid answer for this question.' });
  }
  const updates = { [`onboardingAnswers.${question.id}`]: answer, updatedAt: now() };
  if (question.key === 'examPreparation') { updates.examPreparation = answer === 'Yes'; if (answer === 'No') updates.exam = ''; }
  if (question.key === 'exam') updates.exam = answer;
  if (question.key === 'interests') updates.interests = answer;
  const nextAnswers = { ...answers, [question.id]: answer }, nextQuestion = currentQuestion(flow, nextAnswers);
  if (!nextQuestion) updates.setupCompletedAt = now();
  const savedAnswer = await db.collection('students').updateOne({ _id: student._id, [`onboardingAnswers.${question.id}`]: { $exists: false } }, { $set: updates });
  if (!savedAnswer.matchedCount) return res.status(409).json({ error: 'This answer was already saved. Reload your onboarding flow.' });
  res.json({ question: nextQuestion, answers: nextAnswers, completed: !nextQuestion });
}));
app.patch('/api/student/setup', authenticateStudent, asyncRoute(async (req, res) => {
  res.status(410).json({ error: 'This setup endpoint has been replaced by the active branching question flow.' });
}));
app.get('/api/student/dashboard', authenticateStudent, asyncRoute(async (req, res) => {
  const [student, logs] = await Promise.all([
    db.collection('students').findOne({ _id: req.studentId }),
    db.collection('studyLogs').find({ studentId: req.studentId }).sort({ createdAt: -1 }).limit(30).toArray()
  ]);
  res.json({ student: publicStudent(student), logs });
}));
app.get('/api/student/sessions', authenticateStudent, asyncRoute(async (req, res) => {
  const sessions = await db.collection('mentorSessions').find({ studentId: req.studentId, status: { $in: ['scheduled', 'missed'] } }).sort({ startsAt: 1 }).limit(50).toArray();
  res.json(sessions);
}));
app.post('/api/student/logs', authenticateStudent, asyncRoute(async (req, res) => {
  const subject = String(req.body?.subject || '').trim(), activity = String(req.body?.activity || '').trim(), minutes = Number(req.body?.minutes);
  if (!subject || !activity || !Number.isFinite(minutes) || minutes < 1 || minutes > 1440) return res.status(400).json({ error: 'Enter a subject, activity, and valid time spent.' });
  const log = { _id: randomUUID(), studentId: req.studentId, subject, activity, minutes, createdAt: now() };
  await db.collection('studyLogs').insertOne(log);
  await db.collection('students').updateOne({ _id: req.studentId }, { $set: { lastActivityAt: log.createdAt, updatedAt: now() } });
  const dayKey = istDayKey(log.createdAt), trackingId = `${req.studentId}:${dayKey}`;
  await db.collection('engagementDaily').updateOne({ _id: trackingId }, { $setOnInsert: { _id: trackingId, studentId: req.studentId, dayKey, createdAt: log.createdAt }, $set: { completedAt: log.createdAt, updatedAt: now() } }, { upsert: true });
  await db.collection('students').updateOne({ _id: req.studentId }, { $set: { engagementMissedDays: 0, engagementLastCheckedDate: dayKey }, $unset: { engagementInactivityEscalatedAt: '' } });
  await db.collection('notifications').updateMany({ studentId: req.studentId, 'variables.dayKey': dayKey, guard: 'study-log-missing', status: 'queued' }, { $set: { status: 'skipped', skipReason: 'Study log submitted', updatedAt: now() } });
  res.status(201).json(log);
}));

// Admin operations read and mutate the same records used by the pipeline worker.
app.get('/api/admin/overview', asyncRoute(async (_req, res) => {
  const [students, payments, notifications, settings] = await Promise.all([
    db.collection('students').countDocuments(), db.collection('payments').countDocuments({ status: 'captured' }),
    db.collection('notifications').countDocuments({ status: { $in: ['queued', 'failed'] } }), getSettings(db)
  ]);
  res.json({ students, capturedPayments: payments, attention: notifications, settings });
}));
app.get('/api/admin/students', asyncRoute(async (req, res) => {
  const query = String(req.query.q || '').trim();
  const filter = query ? { $or: [{ name: { $regex: query, $options: 'i' } }, { parentName: { $regex: query, $options: 'i' } }, { parentEmail: { $regex: query, $options: 'i' } }] } : {};
  const students = await db.collection('students').find(filter).sort({ updatedAt: -1 }).limit(500).toArray();
  res.json(students);
}));
app.get('/api/admin/engagement', asyncRoute(async (_req, res) => {
  const settings = await getSettings(db), students = await db.collection('students').find({ stage: 'Active', setupCompletedAt: { $type: 'date' } }).sort({ updatedAt: -1 }).limit(1000).toArray();
  const ids = students.map(student => student._id), since = new Date(Date.now() - 7 * 86400000);
  const [logs, sessions] = await Promise.all([
    db.collection('studyLogs').find({ studentId: { $in: ids }, createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(10000).toArray(),
    db.collection('mentorSessions').find({ status: { $in: ['scheduled', 'missed'] } }).sort({ startsAt: 1 }).limit(250).toArray()
  ]);
  const activeIds = new Set(logs.map(log => log.studentId)), minutes = logs.reduce((sum, log) => sum + Number(log.minutes || 0), 0), studyDays = new Set(logs.map(log => `${log.studentId}:${istDayKey(log.createdAt)}`)).size;
  const atRisk = students.filter(student => Number(student.engagementMissedDays || 0) > 0 || !activeIds.has(student._id)).map(student => ({ ...student, missedDays: Number(student.engagementMissedDays || 0), lastActivityAt: student.lastActivityAt || null }));
  res.json({ total: students.length, weeklyActive: activeIds.size, weeklyActivePct: students.length ? Math.round(activeIds.size * 100 / students.length) : 0, averageDailyHours: studyDays ? (minutes / studyDays / 60).toFixed(1) : '0.0', loggedStudySessions: logs.length, atRisk, recentLogs: logs.slice(0, 25), sessions, settings: { dailyStudyNudgeTime: settings.dailyStudyNudgeTime || '18:00', parentStudyFollowUpHours: settings.parentStudyFollowUpHours || 4, inactivityEscalationDays: settings.inactivityEscalationDays || 3, sessionReminderHours: settings.sessionReminderHours ?? 24 } });
}));
app.get('/api/admin/sessions', asyncRoute(async (_req, res) => res.json(await db.collection('mentorSessions').find().sort({ startsAt: 1 }).limit(500).toArray())));
app.post('/api/admin/sessions', asyncRoute(async (req, res) => {
  const studentId = String(req.body?.studentId || ''), title = String(req.body?.title || '').trim(), mentorName = String(req.body?.mentorName || '').trim(), rawStart = String(req.body?.startsAt || ''), startsAt = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(rawStart) ? rawStart : `${rawStart}:00+05:30`);
  const student = await db.collection('students').findOne({ _id: studentId, stage: 'Active' });
  if (!student || !title || title.length > 120 || !mentorName || mentorName.length > 100 || !Number.isFinite(startsAt.getTime()) || startsAt <= now()) return res.status(400).json({ error: 'Choose an active student, session name, mentor and future start time.' });
  const record = { _id: randomUUID(), studentId, studentName: student.name || 'Student', parentName: student.parentName || '', title, mentorName, startsAt, status: 'scheduled', createdAt: now(), updatedAt: now() };
  await db.collection('mentorSessions').insertOne(record);
  res.status(201).json(record);
}));
app.patch('/api/admin/sessions/:sessionId', asyncRoute(async (req, res) => {
  const status = String(req.body?.status || '');
  if (!['completed', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Session status must be completed or cancelled.' });
  const fields = { status, updatedAt: now() }; if (status === 'completed') fields.completedAt = now();
  const updated = await db.collection('mentorSessions').findOneAndUpdate({ _id: req.params.sessionId, status: { $in: ['scheduled', 'missed'] } }, { $set: fields }, { returnDocument: 'after' });
  if (!updated) return res.status(404).json({ error: 'Open session not found.' });
  await db.collection('notifications').updateMany({ dedupeKey: { $regex: `^mentor-session:${req.params.sessionId}:` }, status: 'queued' }, { $set: { status: 'skipped', skipReason: `Session ${status}`, updatedAt: now() } });
  res.json(updated);
}));
app.patch('/api/admin/students/:studentId/engagement', asyncRoute(async (req, res) => {
  if (typeof req.body?.paused !== 'boolean') return res.status(400).json({ error: 'Set paused to true or false.' });
  const result = await db.collection('students').updateOne({ _id: req.params.studentId, stage: 'Active' }, { $set: { engagementAutomationPaused: req.body.paused, engagementAutomationUpdatedAt: now(), updatedAt: now() } });
  if (!result.matchedCount) return res.status(404).json({ error: 'Active student not found.' });
  if (req.body.paused) await db.collection('notifications').updateMany({ studentId: req.params.studentId, action: { $in: ['study-log-student', 'study-log-parent', 'mentor-session-upcoming', 'mentor-session-missed'] }, status: 'queued' }, { $set: { status: 'skipped', skipReason: 'Student engagement automation paused', updatedAt: now() } });
  res.json({ ok: true, paused: req.body.paused });
}));
app.get('/api/admin/parents', asyncRoute(async (req, res) => {
  const query = String(req.query.q || '').trim();
  const filter = query ? { $or: [
    { parentName: { $regex: query, $options: 'i' } },
    { parentEmail: { $regex: query, $options: 'i' } },
    { parentPhone: { $regex: query, $options: 'i' } }
  ] } : {};
  const parents = await db.collection('students').aggregate([
    { $match: { ...filter, $or: filter.$or || [{ parentPhone: { $type: 'string', $ne: '' } }, { parentEmail: { $type: 'string', $ne: '' } }] } },
    { $addFields: { parentKey: { $cond: [{ $and: [{ $ne: [{ $ifNull: ['$parentPhone', ''] }, ''] }] }, '$parentPhone', '$parentEmail'] } } },
    { $group: { _id: '$parentKey', name: { $first: '$parentName' }, email: { $first: '$parentEmail' }, phone: { $first: '$parentPhone' }, cro: { $first: { $ifNull: ['$parentCro', '$cro'] } }, students: { $push: { id: '$_id', name: '$name', stage: '$stage', cro: { $ifNull: ['$studentCro', '$cro'] }, source: '$source', createdAt: '$createdAt' } }, lastUpdatedAt: { $max: '$updatedAt' } } },
    { $sort: { lastUpdatedAt: -1, name: 1 } }, { $limit: 500 }
  ]).toArray();
  res.json(parents);
}));
app.get('/api/admin/payments', asyncRoute(async (_req, res) => res.json(await db.collection('payments').find().sort({ createdAt: -1 }).limit(500).toArray())));
app.get('/api/admin/notifications', asyncRoute(async (req, res) => {
  const studentId = req.query.studentId ? String(req.query.studentId) : null;
  res.json(await db.collection('notifications').find(studentId ? { studentId } : {}).sort({ createdAt: -1 }).limit(1000).toArray());
}));
app.get('/api/admin/link-requests', asyncRoute(async (_req, res) => res.json(await db.collection('linkRequests').find().sort({ createdAt: -1 }).limit(500).toArray())));
app.post('/api/admin/link-requests/:requestId/send', asyncRoute(async (req, res) => {
  const request = await db.collection('linkRequests').findOne({ _id: req.params.requestId, status: 'pending' });
  if (!request) return res.status(404).json({ error: 'Pending link request not found.' });
  const student = await db.collection('students').findOne({ _id: request.studentId, stage: 'Parent onboarding' });
  if (!student) return res.status(409).json({ error: 'The student is no longer pending parent onboarding.' });
  await sendParentOnboardingLink(db, { studentId: student._id, parent: { name: student.parentName, email: student.parentEmail, phone: student.parentPhone }, studentName: student.name, dedupePrefix: `link-request:${request._id}`, clientUrl: clientBaseUrl(req) });
  await db.collection('linkRequests').updateOne({ _id: request._id, status: 'pending' }, { $set: { status: 'sent', sentAt: now(), sentBy: String(req.body?.sentBy || 'Admin') } });
  processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.json({ ok: true });
}));
app.get('/api/admin/settings', asyncRoute(async (_req, res) => res.json(await getSettings(db))));
app.patch('/api/admin/settings', asyncRoute(async (req, res) => {
  const patch = req.body || {}, set = {};
  if (patch.timezone && typeof patch.timezone === 'string') set.timezone = patch.timezone;
  if (patch.quietHours != null) {
    if (!['start', 'end'].every(key => /^([01]\d|2[0-3]):[0-5]\d$/.test(patch.quietHours?.[key])) || patch.quietHours.start === patch.quietHours.end) return res.status(400).json({ error: 'Choose a valid, non-empty notification window.' });
    set.quietHours = patch.quietHours;
  }
  if (patch.reminderIntervalHours != null) {
    const hours = Number(patch.reminderIntervalHours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 168) return res.status(400).json({ error: 'Reminder interval must be between 1 and 168 hours.' });
    set.reminderIntervalHours = hours;
  }
  if (patch.maxReminders != null) {
    const count = Number(patch.maxReminders);
    if (!Number.isInteger(count) || count < 1 || count > 10) return res.status(400).json({ error: 'Maximum reminders must be between 1 and 10.' });
    set.maxReminders = count;
  }
  if (patch.dailyStudyNudgeTime != null) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(patch.dailyStudyNudgeTime))) return res.status(400).json({ error: 'Choose a valid daily study reminder time.' });
    set.dailyStudyNudgeTime = String(patch.dailyStudyNudgeTime);
  }
  if (patch.parentStudyFollowUpHours != null) {
    const hours = Number(patch.parentStudyFollowUpHours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 72) return res.status(400).json({ error: 'Study follow-up delay must be between 1 and 72 hours.' });
    set.parentStudyFollowUpHours = hours;
  }
  if (patch.inactivityEscalationDays != null) {
    const days = Number(patch.inactivityEscalationDays);
    if (!Number.isInteger(days) || days < 2 || days > 30) return res.status(400).json({ error: 'Inactivity escalation must be between 2 and 30 days.' });
    set.inactivityEscalationDays = days;
  }
  if (patch.sessionReminderHours != null) {
    const hours = Number(patch.sessionReminderHours);
    if (!Number.isFinite(hours) || hours < 0 || hours > 168) return res.status(400).json({ error: 'Session reminder must be between 0 and 168 hours.' });
    set.sessionReminderHours = hours;
  }
  if (patch.escalation != null) {
    if (typeof patch.escalation !== 'string' || !patch.escalation.trim() || patch.escalation.length > 500) return res.status(400).json({ error: 'Enter an escalation rule up to 500 characters.' });
    set.escalation = patch.escalation.trim();
  }
  set.updatedAt = now();
  await db.collection('settings').updateOne({ _id: 'automation' }, { $set: set }, { upsert: true });
  res.json(await getSettings(db));
}));
app.get('/api/admin/simulator', asyncRoute(async (_req, res) => {
  const settings = await getSettings(db);
  const [pendingParents, pendingInstalls, queuedReminders, recentReminders, queuedInstallReminders, recentInstallReminders] = await Promise.all([
    db.collection('students').find({ source: { $in: ['payment', 'trial'] }, stage: 'Parent onboarding', parentSubmittedAt: null, reminderEscalatedAt: { $exists: false } }).sort({ createdAt: 1 }).limit(50).project({ name: 1, parentName: 1, reminderCount: 1, onboardingStartedAt: 1, createdAt: 1, lastReminderAt: 1, reminderNotBefore: 1 }).toArray(),
    db.collection('students').find({ source: { $in: ['payment', 'trial'] }, stage: 'App install', firstLoginAt: null, appReminderEscalatedAt: { $exists: false } }).sort({ appInstallStartedAt: 1 }).limit(50).project({ name: 1, parentName: 1, appReminderCount: 1, appInstallStartedAt: 1, updatedAt: 1, lastAppReminderAt: 1, appReminderNotBefore: 1, appInstalledAt: 1 }).toArray(),
    db.collection('notifications').countDocuments({ action: 'parent-onboarding-reminder', status: 'queued' }),
    db.collection('notifications').find({ action: 'parent-onboarding-reminder' }).sort({ createdAt: -1 }).limit(20).toArray(),
    db.collection('notifications').countDocuments({ action: 'app-install-reminder', status: 'queued' }),
    db.collection('notifications').find({ action: 'app-install-reminder' }).sort({ createdAt: -1 }).limit(20).toArray()
  ]);
  const intervalHours = Number(settings.reminderIntervalHours) || 4;
  res.json({ simulatedAt: settings.simulatedAt || null, currentTime: automationNow(settings), timezone: settings.timezone || 'Asia/Kolkata', reminderIntervalHours: intervalHours, maxReminders: Number(settings.maxReminders) || 3,
    pendingParents: pendingParents.map(student => ({ ...student, nextReminderAt: student.reminderNotBefore || new Date(new Date(student.lastReminderAt || student.onboardingStartedAt || student.createdAt).getTime() + intervalHours * 3600000) })),
    pendingInstalls: pendingInstalls.map(student => ({ ...student, nextReminderAt: student.appReminderNotBefore || new Date(new Date(student.lastAppReminderAt || student.appInstallStartedAt || student.updatedAt).getTime() + intervalHours * 3600000) })),
    queuedReminders, recentReminders, queuedInstallReminders, recentInstallReminders });
}));
app.post('/api/admin/simulator/start', asyncRoute(async (_req, res) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now()).map(part => [part.type, part.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const simulatedAt = new Date(`${day}T19:45:00+05:30`);
  await db.collection('settings').updateOne({ _id: 'automation' }, { $set: { simulatedAt, updatedAt: now() } });
  await scheduleParentReminders();
  await scheduleAppInstallReminders();
  await scheduleEngagementNudges();
  await scheduleMentorSessions();
  await processQueue(db, { onFailed: notifyQueueFailure });
  res.json({ simulatedAt, currentTime: simulatedAt, timezone: 'Asia/Kolkata' });
}));
app.post('/api/admin/simulator/advance', asyncRoute(async (req, res) => {
  const hours = Number(req.body?.hours || 4);
  if (!Number.isFinite(hours) || hours < 1 || hours > 72) return res.status(400).json({ error: 'Advance time by 1 to 72 hours.' });
  const settings = await getSettings(db), simulatedAt = new Date(automationNow(settings).getTime() + hours * 3600000);
  await db.collection('settings').updateOne({ _id: 'automation' }, { $set: { simulatedAt, updatedAt: now() } });
  await scheduleParentReminders();
  await scheduleAppInstallReminders();
  await scheduleEngagementNudges();
  await scheduleMentorSessions();
  await processQueue(db, { onFailed: notifyQueueFailure });
  res.json({ simulatedAt, currentTime: simulatedAt, timezone: 'Asia/Kolkata' });
}));
app.post('/api/admin/simulator/reset', asyncRoute(async (_req, res) => {
  const realNow = now();
  await db.collection('settings').updateOne({ _id: 'automation' }, { $unset: { simulatedAt: '' }, $set: { updatedAt: realNow } });
  await db.collection('students').updateMany({ stage: 'Parent onboarding', parentSubmittedAt: null, lastReminderAt: { $gt: realNow } }, [{ $set: { lastReminderAt: realNow } }, { $unset: 'reminderNotBefore' }]);
  await db.collection('students').updateMany({ stage: 'Parent onboarding', parentSubmittedAt: null, reminderNotBefore: { $exists: true } }, { $unset: { reminderNotBefore: '' } });
  await db.collection('students').updateMany({ stage: 'App install', firstLoginAt: null, lastAppReminderAt: { $gt: realNow } }, [{ $set: { lastAppReminderAt: realNow } }, { $unset: 'appReminderNotBefore' }]);
  await db.collection('students').updateMany({ stage: 'App install', firstLoginAt: null, appReminderNotBefore: { $exists: true } }, { $unset: { appReminderNotBefore: '' } });
  await db.collection('notifications').updateMany({ status: 'queued', holdReason: 'Outside allowed notification window' }, { $set: { scheduledAt: realNow }, $unset: { holdReason: '' } });
  await scheduleParentReminders();
  await scheduleAppInstallReminders();
  await scheduleEngagementNudges();
  await scheduleMentorSessions();
  await processQueue(db, { onFailed: notifyQueueFailure });
  res.json({ simulatedAt: null, currentTime: realNow, timezone: 'Asia/Kolkata' });
}));
app.patch('/api/admin/services/:channel', asyncRoute(async (req, res) => {
  const { channel } = req.params;
  if (!channels.includes(channel) || typeof req.body?.enabled !== 'boolean') return res.status(400).json({ error: 'Choose a valid notification channel and enabled state.' });
  await db.collection('settings').updateOne({ _id: 'automation' }, { $set: { [`services.${channel}.enabled`]: req.body.enabled, updatedAt: now() } });
  if (req.body.enabled) processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.json(await getSettings(db));
}));
app.post('/api/admin/services/:channel/fail-next', asyncRoute(async (req, res) => {
  const { channel } = req.params, count = Math.max(1, Math.min(10, Number(req.body?.count || 1)));
  if (!channels.includes(channel)) return res.status(400).json({ error: 'Invalid channel.' });
  await db.collection('settings').updateOne({ _id: 'automation' }, { $inc: { [`services.${channel}.failNext`]: count } });
  res.json(await getSettings(db));
}));
app.post('/api/admin/students/:studentId/resend', asyncRoute(async (req, res) => {
  const student = await db.collection('students').findOne({ _id: req.params.studentId, stage: 'Parent onboarding', source: { $in: ['payment', 'trial'] } });
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  await sendParentOnboardingLink(db, { studentId: student._id, parent: { name: student.parentName, email: student.parentEmail, phone: student.parentPhone }, studentName: student.name, dedupePrefix: `manual-resend:${randomUUID()}`, clientUrl: clientBaseUrl(req) });
  processQueue(db, { onFailed: notifyQueueFailure }).catch(error => console.error('Notification worker:', error.message));
  res.status(202).json({ ok: true });
}));

// Receiver app: accounts are created on first delivered message.
app.get('/api/mock/services', asyncRoute(async (_req, res) => {
  const settings = await getSettings(db);
  res.json(settings.services);
}));
app.get('/api/mock/accounts', asyncRoute(async (req, res) => {
  const channel = String(req.query.channel || '');
  res.json(await db.collection('mockAccounts').find(channel ? { channel } : {}).sort({ createdAt: -1 }).limit(500).toArray());
}));
app.get('/api/mock/inbox/:channel', asyncRoute(async (req, res) => {
  const { channel } = req.params, address = req.query.address ? channelAddress(channel, req.query.address) : '';
  if (!channels.includes(channel)) return res.status(400).json({ error: 'Invalid channel.' });
  const account = address ? await db.collection('mockAccounts').findOne({ channel, addressKey: address }) : null;
  if (!account) return res.json({ account: null, messages: [] });
  const messages = await db.collection('mockMessages').find({ accountId: account._id }).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ account, messages });
}));

let workerRunning = false;
const timer = setInterval(async () => {
  if (workerRunning) return;
  workerRunning = true;
  try { await processQueue(db, { onFailed: notifyQueueFailure }); } catch (error) { console.error('Notification worker:', error.message); }
  finally { workerRunning = false; }
}, 1500);
timer.unref();
let reminderWorkerRunning = false;
const reminderTimer = setInterval(async () => {
  if (reminderWorkerRunning) return;
  reminderWorkerRunning = true;
  try { await scheduleParentReminders(); await scheduleAppInstallReminders(); await scheduleEngagementNudges(); await scheduleMentorSessions(); } catch (error) { console.error('Engagement scheduler:', error.message); }
  finally { reminderWorkerRunning = false; }
}, 15000);
reminderTimer.unref();
scheduleParentReminders().catch(error => console.error('Parent reminder scheduler:', error.message));
scheduleAppInstallReminders().catch(error => console.error('App install reminder scheduler:', error.message));
scheduleEngagementNudges().catch(error => console.error('Study log scheduler:', error.message));
scheduleMentorSessions().catch(error => console.error('Mentor session scheduler:', error.message));

app.use((error, _req, res, _next) => {
  console.error('API request failed:', error.message);
  res.status(500).json({ error: 'The request could not be completed.' });
});

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => console.log(`Alcovia API listening on ${port}`));
async function shutdown() {
  clearInterval(timer);
  clearInterval(reminderTimer);
  server.close(async () => { await client.close(); process.exit(0); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
