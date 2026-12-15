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
        body: 'Hello {{parentName}}! Thank you for choosing Alcovia for {{studentName}}. Please complete your secure parent setup here: {{link}}',
      },
      sms: {
        body: 'Hello {{parentName}}, thank you for choosing Alcovia for {{studentName}}. Complete your secure parent setup: {{link}}',
      },
      email: {
        subject: 'Welcome to Alcovia — let’s set up {{studentName}}’s learning journey',
        body: 'Hello {{parentName}},\n\nThank you for choosing Alcovia to support {{studentName}}’s learning journey. The next step is to complete your parent setup using your personal, secure link:\n\n{{link}}\n\nFor your privacy, this link is intended for you and will expire. If it has expired, you can request a new one from Alcovia.\n\nWarm regards,\nAlcovia Team',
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
        body: 'Hello {{parentName}}, this is a quick reminder to finish {{studentName}}’s Alcovia parent setup. It only takes a few minutes: {{link}} If you have already completed it, please ignore this message.',
      },
      sms: {
        body: 'Hello {{parentName}}, please finish {{studentName}}’s Alcovia parent setup when convenient: {{link}} If you have already completed it, please ignore this reminder.',
      },
      email: {
        subject: 'A quick reminder to finish {{studentName}}’s Alcovia setup',
        body: 'Hello {{parentName}},\n\nWe’re looking forward to welcoming {{studentName}} to Alcovia. Your parent setup is still awaiting completion. You can continue securely using your personal link:\n\n{{link}}\n\nIf you have already completed the setup, thank you — you can disregard this reminder.\n\nWarm regards,\nAlcovia Team',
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
        body: 'Great news, {{parentName}}! {{studentName}}’s Alcovia setup is complete. Download the app to continue the learning journey: {{link}}',
      },
      sms: {
        body: 'Good news, {{parentName}} — {{studentName}} is ready to get started with Alcovia. Download the app: {{link}}',
      },
      email: {
        subject: '{{studentName}} is ready to get started with Alcovia',
        body: 'Hello {{parentName}},\n\n{{studentName}}’s setup is complete and the Alcovia app is ready. Download the app to continue with learning activities, progress updates and support in one place:\n\n{{link}}\n\nYou can also continue on the web using the same link.\n\nWarm regards,\nAlcovia Team',
      },
    },
  },
  {
    _id: 'student-app-download',
    name: 'Student App Download Link',
    description: 'App access message sent directly to the student',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      sms: {
        body: 'Good news, {{studentName}}! Your Alcovia account is ready. Open the app or continue on the web: {{link}}',
      },
      whatsapp: {
        body: 'Hi {{studentName}}, your Alcovia account is ready. Open the app or continue on the web to start learning: {{link}}',
      },
      email: {
        subject: 'Your Alcovia account is ready',
        body: 'Hello {{studentName}},\n\nYour Alcovia account is ready. Open the app or continue on the web here:\n\n{{link}}\n\nWarm regards,\nAlcovia Team',
      },
    },
  },
  {
    _id: 'student-app-install-reminder',
    name: 'Student App Sign-in Reminder',
    description: 'First sign-in reminder sent directly to the student',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      sms: {
        body: 'Hi {{studentName}}, your Alcovia account is ready. Sign in to start learning: {{link}}',
      },
      whatsapp: {
        body: 'Hi {{studentName}}, a quick reminder to sign in to Alcovia and start your learning journey: {{link}}',
      },
      email: {
        subject: 'Your Alcovia sign-in reminder',
        body: 'Hello {{studentName}},\n\nYour Alcovia account is ready. Sign in to start learning: {{link}}\n\nWarm regards,\nAlcovia Team',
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
        body: 'Hello {{parentName}}, {{studentName}} has not signed in to Alcovia yet. Please help them get started here: {{link}} If they have already signed in, please ignore this message.',
      },
      whatsapp: {
        body: 'Hello {{parentName}}, a quick reminder that {{studentName}} can begin learning on Alcovia. Open the app or continue on the web: {{link}} If they have already signed in, you can ignore this reminder.',
      },
      email: {
        subject: 'Help {{studentName}} get started on Alcovia',
        body: 'Hello {{parentName}},\n\n{{studentName}}’s Alcovia account is ready, but the first sign-in is still pending. Please help them install the app or continue on the web using this link:\n\n{{link}}\n\nIf they have already signed in, thank you — no further action is needed.\n\nWarm regards,\nAlcovia Team',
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
        body: 'Your Alcovia sign-in code is {{code}}. It expires in 5 minutes. For your security, do not share this code.',
      },
      whatsapp: {
        body: 'Your Alcovia sign-in code is {{code}}. It expires in 5 minutes. For your security, do not share this code.',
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
        body: 'Hello,\n\nUse this one-time code to sign in to the Alcovia Admin workspace:\n\n{{code}}\n\nThis code expires in 5 minutes. If you did not request it, you can ignore this email. Please do not share your code with anyone.\n\nAlcovia Support',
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
        body: 'Hi {{studentName}}, your learning progress grows one day at a time. Take a moment to add today’s study log in Alcovia when you finish your session.',
      },
      whatsapp: {
        body: 'Hi {{studentName}}, your learning progress grows one day at a time. Take a moment to add today’s study log in Alcovia when you finish your session.',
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
        body: 'Hello {{parentName}}, {{studentName}}’s study log for today has not been added yet. A gentle reminder from you can help them keep their learning routine on track. Please check in when convenient.',
      },
      whatsapp: {
        body: 'Hello {{parentName}}, {{studentName}}’s study log for today has not been added yet. A gentle reminder from you can help them keep their learning routine on track. Please check in when convenient.',
      },
      email: {
        subject: 'A quick check-in on {{studentName}}’s learning today',
        body: 'Hello {{parentName}},\n\n{{studentName}}’s study log for today has not been added yet. A gentle reminder from you can help them keep their learning routine on track. Please check in when convenient.\n\nWarm regards,\nAlcovia Team',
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
        body: 'Hello {{recipientName}}, a reminder that {{studentName}} has a {{sessionStatus}} session, “{{sessionTitle}},” with {{mentorName}} on {{sessionTime}}. We look forward to seeing you.',
      },
      whatsapp: {
        body: 'Hello {{recipientName}}, a reminder that {{studentName}} has a {{sessionStatus}} session, “{{sessionTitle}},” with {{mentorName}} on {{sessionTime}}. We look forward to seeing you.',
      },
      email: {
        subject: 'Session {{sessionStatus}}: {{sessionTitle}} for {{studentName}}',
        body: 'Hello {{recipientName}},\n\nThis is a reminder that {{studentName}} has a {{sessionStatus}} session, “{{sessionTitle}},” with {{mentorName}} on {{sessionTime}}.\n\nWe look forward to seeing you. If you need to make a change, please contact your Alcovia coordinator.\n\nWarm regards,\nAlcovia Team',
      },
    },
  },
  {
    _id: 'student-mentor-session-reminder',
    name: 'Student Mentor Session Update',
    description: 'Upcoming or missed session update sent directly to the student',
    channels: ['sms', 'whatsapp', 'email'],
    content: {
      sms: {
        body: 'Hi {{studentName}}, your session “{{sessionTitle}}” with {{mentorName}} is {{sessionStatus}}. Session time: {{sessionTime}}. Contact your Alcovia coordinator if you need help.',
      },
      whatsapp: {
        body: 'Hi {{studentName}}, your session “{{sessionTitle}}” with {{mentorName}} is {{sessionStatus}}. Session time: {{sessionTime}}. Contact your Alcovia coordinator if you need help.',
      },
      email: {
        subject: 'Session {{sessionStatus}}: {{sessionTitle}}',
        body: 'Hello {{studentName}},\n\nYour session “{{sessionTitle}}” with {{mentorName}} is {{sessionStatus}}. Session time: {{sessionTime}}.\n\nContact your Alcovia coordinator if you need help.\n\nWarm regards,\nAlcovia Team',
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
      body: 'Hello {{parentName}}, a payment of ₹{{amount}} for {{studentName}} is due on {{date}}. You can review the details and available payment options here: {{link}} If you have already paid, please disregard this reminder. For assistance, contact the Alcovia team.',
    },
    {
      id: 'attendance-alert',
      name: 'Attendance Alert',
      description: 'Notify a parent about a student absence',
      preferred: 'sms',
      subject: 'Attendance update for {{studentName}}',
      body: 'Hello {{parentName}}, we recorded {{studentName}} as absent on {{date}}. We hope everything is well. Please reply or contact the Alcovia team if you would like to share an update.',
    },
    {
      id: 'event-announcement',
      name: 'Event Announcement',
      description: 'Share upcoming school events and participation details',
      preferred: 'whatsapp',
      subject: 'Upcoming event: {{event}}',
      body: 'Hello {{parentName}}, {{studentName}} is invited to {{event}} on {{date}} at {{time}}. {{message}} We hope you can join us. Please contact the Alcovia team if you have any questions.',
    },
    {
      id: 'exam-schedule',
      name: 'Exam Schedule',
      description: 'Share examination dates and preparation instructions',
      preferred: 'email',
      subject: '{{event}} schedule for {{studentName}}',
      body: 'Hello {{parentName}}, here are the details for {{studentName}}’s {{event}}:\n\nDate: {{date}}\nTime: {{time}}\n\n{{message}} Please review the schedule together and contact the Alcovia team if anything needs clarification.',
    },
    {
      id: 'result-update',
      name: 'Result Update',
      description: 'Let a family know when exam results are available',
      preferred: 'sms',
      subject: 'Results are ready for {{studentName}}',
      body: 'Hello {{parentName}}, {{studentName}}’s results for {{event}} are now available. {{message}} View the update securely here: {{link}} We’re here if you need help understanding the next steps.',
    },
    {
      id: 'general-update',
      name: 'General Update',
      description: 'Send an important school or program announcement',
      preferred: 'whatsapp',
      subject: 'An update from Alcovia',
      body: 'Hello {{parentName}}, we have an update about {{studentName}}: {{message}} Please reply or contact your Alcovia coordinator if you have any questions. We’re happy to help.',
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
  // Seed new installations and backfill newly introduced fields without replacing Admin edits.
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
  // Render from the current template once, then persist the exact content the recipient will see.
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
  // One recipient gets the same token across channels; each channel has its own delivery and dedupe record.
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
  // Business intervals follow the simulator clock; audit timestamps remain real.
  const settings = await models.settings?.findOne?.({ _id: 'automation' }, session ? { session } : undefined);
  const workflowTime = automationNow(settings, timestamp);
  await students.insertOne(
    {
      _id: studentId,
      name: studentName || 'New student',
      stage: 'Parent onboarding',
      stageEnteredAt: workflowTime,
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
      onboardingStartedAt: workflowTime,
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
  // Convert the instant to the configured local clock before comparing daily quiet-hour boundaries.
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
  // Upsert by normalized address so every delivered channel creates at most one mock receiver account.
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
  // This late check removes stale reminders when the parent/student completed the requested action in the meantime.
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
  // A worker claims, validates, and delivers one queued item at a time so retries remain restart-safe.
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
              $unset: { lockedAt: '', holdReason: '' },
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
            $unset: { lockedAt: '', holdReason: '' },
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
            scheduledAt: automationNow(settings),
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
  // Release timed-out processing locks after a crash, preserving any message already written to the inbox.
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
