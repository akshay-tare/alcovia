/**
 * Workflow Service — backend domain service.
 *
 * This module owns reusable workflow rules so callers can share the same state transitions and safeguards.
 */

import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
export const channels = ['email', 'sms', 'whatsapp'];
const quietHoursExemptActions = ['parent-onboarding', 'app-download', 'otp', 'cro-login-otp'];
export const hash = (value) => createHash('sha256').update(value).digest('hex');
export const makeToken = () => randomBytes(32).toString('base64url');
export const makeOtp = () => String(randomInt(100000, 1000000));
export const now = () => new Date();
export const templateSeed = [
  {
    _id: 'parent-onboarding',
    systemOnly: true,
    name: 'Parent Onboarding',
    description: 'Secure parent setup link after payment or trial',
    channels: ['whatsapp', 'sms', 'email'],
    content: {
      whatsapp: {
        body: 'Hi {{parentName}}, complete {{studentName}}’s secure Alcovia parent setup: {{link}}',
      },
      sms: {
        body: 'Hi {{parentName}}, complete {{studentName}}’s Alcovia parent setup: {{link}}',
      },
      email: {
        subject: 'Complete your Alcovia parent setup',
        body: 'Hi {{parentName}}, complete {{studentName}}’s secure Alcovia parent setup: {{link}}',
      },
    },
  },
  {
    _id: 'parent-onboarding-reminder',
    name: 'Parent Reminder',
    description: 'Parent onboarding follow-up reminder',
    channels: ['whatsapp', 'sms', 'email'],
    content: {
      whatsapp: {
        body: 'Hello {{parentName}}, a friendly reminder to complete {{studentName}}’s parent setup: {{link}}',
      },
      sms: {
        body: 'Hello {{parentName}}, please complete {{studentName}}’s parent setup: {{link}}',
      },
      email: {
        subject: 'Reminder: complete parent setup',
        body: 'Hello {{parentName}}, a friendly reminder to complete {{studentName}}’s parent setup: {{link}}',
      },
    },
  },
  {
    _id: 'app-download',
    name: 'App Download Link',
    description: 'Parent and student app access link',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      whatsapp: {
        body: 'Hi {{parentName}}, {{studentName}} is ready to get started. Download the Alcovia app: {{link}}',
      },
      sms: {
        body: 'Hi {{parentName}}, {{studentName}} is ready. Download Alcovia: {{link}}',
      },
      email: {
        subject: 'Your Alcovia app is ready',
        body: 'Hi {{parentName}}, {{studentName}} is ready to get started. Download the Alcovia app: {{link}}',
      },
    },
  },
  {
    _id: 'app-install-reminder',
    name: 'App Install Reminder',
    description: 'Reminder to install and sign in',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      sms: {
        body: 'Hi {{parentName}}, remind {{studentName}} to install Alcovia and sign in: {{link}}',
      },
      whatsapp: {
        body: 'Hi {{parentName}}, remind {{studentName}} to install Alcovia and sign in: {{link}}',
      },
      email: {
        subject: 'Reminder: finish your Alcovia app setup',
        body: 'Hi {{parentName}}, remind {{studentName}} to install Alcovia and sign in: {{link}}',
      },
    },
  },
  {
    _id: 'otp',
    systemOnly: true,
    name: 'Verification Code',
    description: 'Sign-in verification code',
    channels: ['sms', 'whatsapp'],
    content: {
      sms: {
        body: 'Your Alcovia verification code is {{code}}. It expires in 5 minutes.',
      },
      whatsapp: {
        body: 'Your Alcovia verification code is {{code}}. It expires in 5 minutes.',
      },
    },
  },
  {
    _id: 'cro-login-otp',
    systemOnly: true,
    name: 'CRO Login Code',
    description: 'CRO sign-in verification code',
    channels: ['email'],
    content: {
      email: {
        subject: 'Your Alcovia admin sign-in code',
        body: 'Your Alcovia sign-in code is {{code}}. It expires in 5 minutes.',
      },
    },
  },
  {
    _id: 'study-log-student',
    name: 'Daily Study Nudge',
    description: 'Student reminder when a daily study log is missing',
    channels: ['sms', 'whatsapp'],
    content: {
      sms: {
        body: 'Hi {{studentName}}, remember to add your study log for today in Alcovia.',
      },
      whatsapp: {
        body: 'Hi {{studentName}}, remember to add your study log for today in Alcovia.',
      },
    },
  },
  {
    _id: 'study-log-parent',
    name: 'Parent Study Follow-up',
    description: 'Parent follow-up when today’s study log is still missing',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      sms: {
        body: 'Hi {{parentName}}, {{studentName}} has not added today’s study log yet. Please check in with them.',
      },
      whatsapp: {
        body: 'Hi {{parentName}}, {{studentName}} has not added today’s study log yet. Please check in with them.',
      },
      email: {
        subject: 'Study log reminder for {{studentName}}',
        body: 'Hi {{parentName}}, {{studentName}} has not added today’s study log yet. Please check in with them.',
      },
    },
  },
  {
    _id: 'mentor-session-reminder',
    name: 'Mentor Session Update',
    description: 'Upcoming or missed class and mentor session',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      sms: {
        body: 'Hi {{recipientName}}, {{studentName}} has a {{sessionStatus}} session: {{sessionTitle}} with {{mentorName}} at {{sessionTime}}.',
      },
      whatsapp: {
        body: 'Hi {{recipientName}}, {{studentName}} has a {{sessionStatus}} session: {{sessionTitle}} with {{mentorName}} at {{sessionTime}}.',
      },
      email: {
        subject: '{{sessionStatus}} session: {{sessionTitle}}',
        body: 'Hi {{recipientName}}, {{studentName}} has a {{sessionStatus}} session: {{sessionTitle}} with {{mentorName}} at {{sessionTime}}.',
      },
    },
  },
  ...[
    {
      id: 'fee-reminder',
      name: 'Fee Reminder',
      description: 'Friendly notice for an upcoming or overdue payment',
      preferred: 'email',
      subject: 'Fee payment due for {{studentName}}',
      body: 'Hello {{parentName}}, the fee of ₹{{amount}} for {{studentName}} is due on {{date}}. Please review the payment details: {{link}}',
    },
    {
      id: 'attendance-alert',
      name: 'Attendance Alert',
      description: 'Notify a parent about a student absence',
      preferred: 'sms',
      subject: 'Attendance update for {{studentName}}',
      body: 'Hello {{parentName}}, {{studentName}} was marked absent on {{date}}. Please contact us if you need any help or would like to update us.',
    },
    {
      id: 'event-announcement',
      name: 'Event Announcement',
      description: 'Share upcoming school events and participation details',
      preferred: 'whatsapp',
      subject: 'Upcoming event: {{event}}',
      body: 'Hello {{parentName}}, {{studentName}} is invited to {{event}} on {{date}} at {{time}}. {{message}} We look forward to seeing you!',
    },
    {
      id: 'exam-schedule',
      name: 'Exam Schedule',
      description: 'Share examination dates and preparation instructions',
      preferred: 'email',
      subject: '{{event}} schedule for {{studentName}}',
      body: 'Hello {{parentName}}, {{studentName}}’s {{event}} is scheduled for {{date}} at {{time}}. {{message}} Please review the schedule and help them prepare.',
    },
    {
      id: 'result-update',
      name: 'Result Update',
      description: 'Let a family know when exam results are available',
      preferred: 'sms',
      subject: 'Results are ready for {{studentName}}',
      body: 'Hello {{parentName}}, {{studentName}}’s results for {{event}} are available. {{message}} View the update: {{link}}',
    },
    {
      id: 'general-update',
      name: 'General Update',
      description: 'Send an important school or program announcement',
      preferred: 'whatsapp',
      subject: 'An update from Alcovia',
      body: 'Hello {{parentName}}, here is an update about {{studentName}}: {{message}} Please contact us if you have any questions.',
    },
  ].map(({ id, name, description, preferred, subject, body }) => {
    const channels = [
      preferred,
      ...['whatsapp', 'sms', 'email'].filter((channel) => channel !== preferred),
    ];
    const channelCopy = {
      whatsapp: { body },
      sms: { body },
      email: { subject, body },
    };
    return { _id: id, name, description, channels, content: channelCopy };
  }),
].map((template) => ({
  ...template,
  active: true,
  updatedAt: new Date(0),
  createdAt: new Date(0),
}));
export async function ensureMessageTemplates(models) {
  const collection = models.messageTemplates;
  for (const template of templateSeed) {
    await collection.updateOne(
      {
        _id: template._id,
      },
      {
        $setOnInsert: template,
      },
      {
        upsert: true,
      },
    );
    await collection.updateOne(
      {
        _id: template._id,
        updatedBy: {
          $exists: false,
        },
      },
      {
        $set: template,
      },
    );
  }
}
const renderTemplate = (value, variables = {}) =>
  String(value || '').replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key) =>
    String(variables[key] ?? ''),
  );
export const defaultSettings = {
  _id: 'automation',
  timezone: 'Asia/Kolkata',
  quietHours: {
    start: '20:00',
    end: '08:00',
  },
  reminderIntervalHours: 4,
  maxReminders: 3,
  dailyStudyNudgeTime: '18:00',
  parentStudyFollowUpHours: 4,
  inactivityEscalationDays: 3,
  sessionReminderHours: 24,
  escalation:
    'Notify the assigned CRO after repeated missed study logs and include the last activity date.',
  simulatedAt: null,
  services: {
    email: {
      enabled: true,
      failNext: 0,
    },
    sms: {
      enabled: true,
      failNext: 0,
    },
    whatsapp: {
      enabled: true,
      failNext: 0,
    },
  },
  updatedAt: now(),
};
export function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}
export function automationNow(settings, instant = now()) {
  const simulatedAt = settings?.simulatedAt ? new Date(settings.simulatedAt) : null;
  return simulatedAt && Number.isFinite(simulatedAt.getTime()) ? simulatedAt : instant;
}
export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return String(phone || '').trim();
}
export function isEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}
export function isIndianPhone(phone) {
  return /^\+91[6-9]\d{9}$/.test(normalizePhone(phone));
}
export async function getSettings(models) {
  await models.settings.updateOne(
    {
      _id: 'automation',
    },
    {
      $setOnInsert: defaultSettings,
    },
    {
      upsert: true,
    },
  );
  const current = await models.settings.findOne({
    _id: 'automation',
  });
  const legacyEscalation =
    'Notify the assigned CRO after the final parent reminder and stop automated parent reminders.';
  const newDefaults = [
    'dailyStudyNudgeTime',
    'parentStudyFollowUpHours',
    'inactivityEscalationDays',
    'sessionReminderHours',
  ].reduce((defaults, key) => {
    if (current[key] === undefined) defaults[key] = defaultSettings[key];
    return defaults;
  }, {});
  if (current.escalation === legacyEscalation) newDefaults.escalation = defaultSettings.escalation;
  if (Object.keys(newDefaults).length) {
    await models.settings.updateOne(
      {
        _id: 'automation',
      },
      {
        $set: newDefaults,
      },
    );
    Object.assign(current, newDefaults);
  }
  const services = {
    ...defaultSettings.services,
  };
  for (const channel of channels) {
    const value = current.services?.[channel];
    services[channel] =
      typeof value === 'boolean'
        ? {
            enabled: value,
            failNext: 0,
          }
        : {
            ...services[channel],
            ...(value || {}),
            enabled:
              typeof value?.enabled === 'boolean' ? value.enabled : services[channel].enabled,
          };
  }
  const quietHours =
    current.quietHours?.start && current.quietHours?.end
      ? current.quietHours
      : defaultSettings.quietHours;
  await models.settings.updateOne(
    {
      _id: 'automation',
    },
    {
      $set: {
        services,
        quietHours,
      },
    },
  );
  return {
    ...current,
    services,
    quietHours,
  };
}
export async function queueNotification(models, input, session) {
  const template = input.template
    ? await models.messageTemplates.findOne({
        _id: input.template,
      })
    : null;
  const templateChannel = template?.content?.[input.channel];
  const templateActive =
    !template || (template.active !== false && template.channels?.includes(input.channel));
  const variables = {
    ...(input.variables || {}),
    link: input.variables?.link || input.actionUrl || '',
  };
  const body = templateChannel?.body ? renderTemplate(templateChannel.body, variables) : input.body;
  const subject = templateChannel?.subject
    ? renderTemplate(templateChannel.subject, variables)
    : input.subject;
  const scheduledAt = input.scheduledAt || now();
  const notification = {
    _id: randomUUID(),
    ...input,
    respectQuietHours: input.respectQuietHours !== false,
    ...(body
      ? {
          body,
        }
      : {}),
    ...(subject
      ? {
          subject,
        }
      : {}),
    status: templateActive ? 'queued' : 'skipped',
    ...(templateActive
      ? {}
      : {
          skipReason:
            template?.active === false ? 'Template disabled' : 'Channel disabled for template',
        }),
    attempts: 0,
    scheduledAt,
    createdAt: now(),
    updatedAt: now(),
  };
  // A retried business action must reuse its first queue record; the unique
  // dedupe key prevents duplicate sends when payment or onboarding is replayed.
  await models.notifications.updateOne(
    {
      dedupeKey: notification.dedupeKey,
    },
    {
      $setOnInsert: notification,
    },
    {
      upsert: true,
      ...(session
        ? {
            session,
          }
        : {}),
    },
  );
  return models.notifications.findOne(
    {
      dedupeKey: notification.dedupeKey,
    },
    session
      ? {
          session,
        }
      : undefined,
  );
}
export async function createToken(
  models,
  { studentId, flow, recipient, lifetimeDays = 7 },
  session,
) {
  // Store only a digest. The raw bearer token is returned once for the link and
  // cannot be recovered from MongoDB if the database is later inspected.
  const token = makeToken();
  const createdAt = now();
  await models.onboardingTokens.insertOne(
    {
      _id: randomUUID(),
      tokenHash: hash(token),
      studentId,
      flow,
      recipient,
      status: 'active',
      createdAt,
      expiresAt: new Date(createdAt.getTime() + lifetimeDays * 86400000),
    },
    session
      ? {
          session,
        }
      : undefined,
  );
  return token;
}
export async function sendParentOnboardingLink(
  models,
  { studentId, parent, studentName, dedupePrefix = 'parent-onboarding', session, clientUrl },
) {
  const token = await createToken(
    models,
    {
      studentId,
      flow: 'parent',
      recipient: parent,
      lifetimeDays: 7,
    },
    session,
  );
  const base = String(clientUrl || process.env.CLIENT_URL || 'http://localhost:5173').replace(
    /\/+$/,
    '',
  );
  const onboardingUrl = new URL(`${base}/parent-onboarding/`);
  onboardingUrl.searchParams.set('token', token);
  const link = onboardingUrl.toString();
  const channelsForRecipient = [
    {
      channel: 'email',
      address: normalizeEmail(parent.email),
      fallbackChannel: 'sms',
      fallbackAddress: normalizePhone(parent.phone),
    },
    {
      channel: 'sms',
      address: normalizePhone(parent.phone),
      fallbackChannel: 'email',
      fallbackAddress: normalizeEmail(parent.email),
    },
    {
      channel: 'whatsapp',
      address: normalizePhone(parent.phone),
      fallbackChannel: 'email',
      fallbackAddress: normalizeEmail(parent.email),
    },
  ];
  for (const target of channelsForRecipient) {
    const body = `Hi ${parent.name}, complete ${studentName || 'your student'}'s secure Alcovia parent setup: ${link}`;
    await queueNotification(
      models,
      {
        studentId,
        action: 'parent-onboarding',
        // The initial setup link is the action that starts onboarding; quiet
        // hours apply to later reminders, so a successful payment is acted on promptly.
        respectQuietHours: false,
        template: 'parent-onboarding',
        variables: {
          studentName: studentName || 'your student',
          parentName: parent.name,
          link,
        },
        dedupeKey: `${dedupePrefix}:${studentId}:${target.channel}`,
        channel: target.channel,
        recipient: {
          name: parent.name,
          address: target.address,
        },
        subject: 'Complete your Alcovia parent setup',
        body,
        actionUrl: link,
        guard: 'parent-not-submitted',
        fallback: {
          channel: target.fallbackChannel,
          notification: {
            template: 'parent-onboarding',
            recipient: {
              name: parent.name,
              address: target.fallbackAddress,
            },
            subject: 'Complete your Alcovia parent setup',
            body,
            actionUrl: link,
            guard: 'parent-not-submitted',
          },
        },
      },
      session,
    );
  }
  return {
    token,
    link,
  };
}
export async function beginParentOnboarding(
  models,
  {
    studentId = randomUUID(),
    paymentId,
    parent,
    studentName = '',
    cro = 'Unassigned',
    source = 'payment',
    clientUrl,
  },
  session,
) {
  const students = models.students;
  const timestamp = now();
  await students.insertOne(
    {
      _id: studentId,
      name: studentName || 'New student',
      stage: 'Parent onboarding',
      stageEnteredAt: timestamp,
      parentName: parent.name,
      parentEmail: normalizeEmail(parent.email),
      parentPhone: normalizePhone(parent.phone),
      studentPhone: '',
      city: parent.city,
      relationship: '',
      cro,
      parentCro: cro,
      studentCro: cro,
      source,
      paymentId,
      parentSubmittedAt: null,
      appInstalledAt: null,
      firstLoginAt: null,
      reminderCount: 0,
      onboardingStartedAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    session
      ? {
          session,
        }
      : undefined,
  );
  const { token, link } = await sendParentOnboardingLink(models, {
    studentId,
    parent,
    studentName,
    session,
    clientUrl,
  });
  return {
    studentId,
    token,
    link,
  };
}
export async function isQuietTime(settings, instant = now()) {
  const zone = settings.timezone || 'Asia/Kolkata';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const current =
    Number(parts.find((x) => x.type === 'hour').value) * 60 +
    Number(parts.find((x) => x.type === 'minute').value);
  const [sh, sm] = String(settings.quietHours?.start || '08:00')
    .split(':')
    .map(Number);
  const [eh, em] = String(settings.quietHours?.end || '20:00')
    .split(':')
    .map(Number);
  const start = sh * 60 + sm,
    end = eh * 60 + em;
  // The second branch represents a window that crosses midnight (for example,
  // 22:00–07:00), which a simple start/end comparison would get wrong.
  return start <= end ? current >= start && current < end : current >= start || current < end;
}
export async function nextAllowedTime(settings, instant = now()) {
  const candidate = new Date(instant);
  candidate.setSeconds(0, 0);
  candidate.setMinutes(candidate.getMinutes() + 1);
  for (let i = 0; i < 24 * 60; i++, candidate.setMinutes(candidate.getMinutes() + 1)) {
    if (!(await isQuietTime(settings, candidate))) return new Date(candidate);
  }
  return new Date(instant.getTime() + 3600000);
}
function respectsQuietHours(notification) {
  return (
    notification.respectQuietHours !== false &&
    !quietHoursExemptActions.includes(notification.action)
  );
}
async function accountFor(models, channel, address, displayName) {
  const addressKey = channel === 'email' ? normalizeEmail(address) : normalizePhone(address);
  const result = await models.mockAccounts.findOneAndUpdate(
    {
      channel,
      addressKey,
    },
    {
      $setOnInsert: {
        _id: randomUUID(),
        channel,
        address: addressKey,
        addressKey,
        displayName: displayName || addressKey,
        createdAt: now(),
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
    },
  );
  return result;
}
async function actionAlreadyComplete(models, notification) {
  if (!notification.guard || !notification.studentId) return false;
  const student = await models.students.findOne({
    _id: notification.studentId,
  });
  if (!student) return true;
  // Evaluate guards at send time, not when queued: the recipient may have
  // completed the requested action while this message was waiting for a service.
  if (notification.guard === 'parent-not-submitted')
    return Boolean(
      student.parentSubmittedAt ||
      student.stage === 'Student details' ||
      student.stage === 'App install' ||
      student.stage === 'Active',
    );
  if (notification.guard === 'app-not-installed')
    return Boolean(student.appInstalledAt || student.firstLoginAt);
  if (notification.guard === 'first-login-not-complete') return Boolean(student.firstLoginAt);
  if (notification.guard === 'study-log-missing' && notification.variables?.dayKey) {
    const dayStart = new Date(`${notification.variables.dayKey}T00:00:00+05:30`);
    const dayEnd = new Date(dayStart.getTime() + 86400000);
    return Boolean(
      await models.studyLogs.findOne({
        studentId: student._id,
        createdAt: {
          $gte: dayStart,
          $lt: dayEnd,
        },
      }),
    );
  }
  return false;
}
export async function processQueue(models, { onFailed } = {}) {
  await recoverInterruptedNotifications(models);
  const settings = await getSettings(models);
  const currentTime = automationNow(settings);
  const quietTime = await isQuietTime(settings, currentTime);
  if (quietTime) {
    const scheduledAt = await nextAllowedTime(settings, currentTime);
    await models.notifications.updateMany(
      {
        status: 'queued',
        respectQuietHours: { $ne: false },
        action: { $nin: quietHoursExemptActions },
        scheduledAt: {
          $lte: currentTime,
        },
      },
      {
        $set: {
          scheduledAt,
          holdReason: 'Outside allowed notification window',
          updatedAt: now(),
        },
      },
    );
  }
  for (const channel of channels) {
    if (!settings.services?.[channel]?.enabled) continue;
    for (let count = 0; count < 30; count++) {
      const queueFilter = {
        channel,
        status: 'queued',
        scheduledAt: {
          $lte: currentTime,
        },
        ...(quietTime
          ? {
              $or: [{ respectQuietHours: false }, { action: { $in: quietHoursExemptActions } }],
            }
          : {}),
      };
      // Claim with one atomic state change so multiple worker processes cannot
      // deliver the same queued record at the same time.
      const item = await models.notifications.findOneAndUpdate(
        queueFilter,
        {
          $set: {
            status: 'processing',
            lockedAt: now(),
            updatedAt: now(),
          },
        },
        {
          sort: {
            scheduledAt: 1,
          },
          returnDocument: 'after',
        },
      );
      if (!item) break;
      try {
        // If a process stopped after writing the inbox item but before marking
        // delivery, repair the queue status instead of creating another message.
        const priorMessage = await models.mockMessages.findOne({ notificationId: item._id });
        if (priorMessage) {
          await models.notifications.updateOne(
            { _id: item._id },
            {
              $set: {
                status: 'delivered',
                deliveredAt: priorMessage.createdAt,
                mockAccountId: priorMessage.accountId,
                mockMessageId: priorMessage._id,
                updatedAt: now(),
              },
              $unset: { lockedAt: '' },
            },
          );
          continue;
        }
        const student = item.studentId
          ? await models.students.findOne({ _id: item.studentId })
          : null;
        // OTPs are required to complete an explicit login attempt, so pausing
        // background automation must not block them.
        if (student?.automationPaused && item.action !== 'otp') {
          await models.notifications.updateOne(
            { _id: item._id },
            {
              $set: {
                status: 'paused',
                holdReason: 'Student automation paused',
                updatedAt: now(),
              },
              $unset: { lockedAt: '' },
            },
          );
          continue;
        }
        if (await actionAlreadyComplete(models, item)) {
          await models.notifications.updateOne(
            {
              _id: item._id,
            },
            {
              $set: {
                status: 'skipped',
                skipReason: 'Action already completed',
                updatedAt: now(),
              },
            },
          );
          continue;
        }
        // Reload controls immediately before sending: Admin may pause the
        // provider or change quiet hours while this item was waiting in queue.
        const currentSettings = await getSettings(models);
        const service = currentSettings.services?.[channel] || {};
        if (!service.enabled) {
          await models.notifications.updateOne(
            {
              _id: item._id,
            },
            {
              $set: {
                status: 'queued',
                holdReason: 'Service paused',
                updatedAt: now(),
              },
              $unset: {
                lockedAt: '',
              },
            },
          );
          break;
        }
        const automationTime = automationNow(currentSettings);
        if (respectsQuietHours(item) && (await isQuietTime(currentSettings, automationTime))) {
          await models.notifications.updateOne(
            {
              _id: item._id,
            },
            {
              $set: {
                status: 'queued',
                scheduledAt: await nextAllowedTime(currentSettings, automationTime),
                holdReason: 'Outside allowed notification window',
                updatedAt: now(),
              },
              $unset: {
                lockedAt: '',
              },
            },
          );
          continue;
        }
        if (service.failNext > 0) {
          await models.settings.updateOne(
            {
              _id: 'automation',
            },
            {
              $inc: {
                [`services.${channel}.failNext`]: -1,
              },
            },
          );
          throw new Error('Simulated provider failure');
        }
        // Receiver accounts are provisioned lazily from the normalized address,
        // so every delivered message appears in the matching mock inbox.
        const account = await accountFor(
          models,
          channel,
          item.recipient.address,
          item.recipient.name,
        );
        const title = item.subject || item.variables?.title || item.template;
        const message = {
          _id: randomUUID(),
          notificationId: item._id,
          accountId: account._id,
          channel,
          from: 'Alcovia Launchpad',
          subject: title,
          preview: item.body?.slice(0, 180) || '',
          body: item.body || '',
          actionUrl: item.actionUrl || '',
          studentId: item.studentId,
          status: 'delivered',
          // The simulator clock controls automation decisions only. Inbox
          // timestamps must reflect when this process actually delivered it.
          createdAt: now(),
          readAt: null,
        };
        await models.mockMessages.insertOne(message);
        await models.notifications.updateOne(
          {
            _id: item._id,
          },
          {
            $set: {
              status: 'delivered',
              deliveredAt: message.createdAt,
              mockAccountId: account._id,
              mockMessageId: message._id,
              updatedAt: now(),
            },
          },
        );
      } catch (error) {
        // Retry with bounded exponential backoff. Once the configured limit is
        // reached, mark the original failed and enqueue its fallback separately.
        const attempts = (item.attempts || 0) + 1;
        const maxAttempts = Number(settings.maxAttempts || 3);
        const status = attempts >= maxAttempts ? 'failed' : 'queued';
        await models.notifications.updateOne(
          {
            _id: item._id,
          },
          {
            $set: {
              status,
              attempts,
              error: error.message,
              updatedAt: now(),
              scheduledAt: new Date(
                automationNow(settings).getTime() + Math.min(60, 2 ** attempts) * 60000,
              ),
            },
            $unset: {
              lockedAt: '',
            },
          },
        );
        if (status === 'failed' && item.fallback) {
          const fallbackChannel = item.fallback.channel;
          await queueNotification(models, {
            ...item.fallback.notification,
            variables: item.variables,
            studentId: item.studentId,
            action: item.action,
            dedupeKey: `${item.dedupeKey}:fallback`,
            channel: fallbackChannel,
            status: 'queued',
            fallback: null,
            error: undefined,
          });
        }
        if (status === 'failed' && onFailed) {
          try {
            await onFailed(item, error);
          } catch (notificationError) {
            console.error('Staff notification:', notificationError.message);
          }
        }
      }
    }
  }
}

export async function recoverInterruptedNotifications(
  models,
  recoveryTime = now(),
  staleAfterMs = 120000,
) {
  const staleBefore = new Date(recoveryTime.getTime() - staleAfterMs);
  return models.notifications.updateMany(
    {
      status: 'processing',
      $or: [{ lockedAt: { $lte: staleBefore } }, { lockedAt: { $exists: false } }],
    },
    {
      $set: {
        status: 'queued',
        scheduledAt: recoveryTime,
        updatedAt: recoveryTime,
        lastRecoveryAt: recoveryTime,
        lastRecoveryReason: 'Recovered after interrupted delivery',
      },
      $inc: { recoveryCount: 1 },
      $unset: { lockedAt: '' },
    },
  );
}
export async function enqueueOtp(
  models,
  { student, phone, email, code, challengeId = randomUUID() },
) {
  const message = `Your Alcovia verification code is ${code}. It expires in 5 minutes.`;
  const recipient = isIndianPhone(phone) ? normalizePhone(phone) : normalizeEmail(email);
  for (const channel of ['sms', 'whatsapp'])
    await queueNotification(models, {
      studentId: student._id,
      action: 'otp',
      respectQuietHours: false,
      template: 'otp',
      channel,
      dedupeKey: `otp:${challengeId}:${channel}`,
      recipient: {
        name: student.name,
        address: recipient,
      },
      subject: 'Your Alcovia sign-in code',
      body: message,
      variables: {
        code,
      },
    });
}
