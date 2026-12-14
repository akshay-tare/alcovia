/**
 * Seed Sample — data-management script.
 *
 * Keeping setup and demo-data operations explicit lets operators distinguish required system configuration from removable sample records.
 */

import { withDatabaseSeed, upsertSeedRecords } from './seed-utils.js';

const DAY = 24 * 60 * 60 * 1000;

await withDatabaseSeed(async (models) => {
  const now = new Date();
  const ago = (minutes) => new Date(now.getTime() - minutes * 60 * 1000);
  const parents = [
    {
      _id: 'sample-parent-meera',
      name: 'Meera Sharma',
      email: 'meera.sharma@example.com',
      phone: '+919820146735',
    },
    {
      _id: 'sample-parent-anjali',
      name: 'Anjali Singh',
      email: 'anjali.singh@example.com',
      phone: '+919731846205',
    },
    {
      _id: 'sample-parent-ritu',
      name: 'Ritu Mehta',
      email: 'ritu.mehta@example.com',
      phone: '+919876230541',
    },
    {
      _id: 'sample-parent-kavya',
      name: 'Kavya Rao',
      email: 'kavya.rao@example.com',
      phone: '+919842750163',
    },
    {
      _id: 'sample-parent-pooja',
      name: 'Pooja Khanna',
      email: 'pooja.khanna@example.com',
      phone: '+919614283750',
    },
  ].map((parent) => ({ ...parent, createdAt: now, updatedAt: now }));

  const cros = [
    {
      _id: 'sample-cro-neha',
      name: 'Neha Iyer',
      email: 'neha.iyer@example.com',
      status: 'Active',
    },
    {
      _id: 'sample-cro-rohit',
      name: 'Rohit Kumar',
      email: 'rohit.kumar@example.com',
      status: 'Active',
    },
    {
      _id: 'sample-cro-ananya',
      name: 'Ananya Desai',
      email: 'ananya.desai@example.com',
      status: 'Active',
    },
  ].map((cro) => ({ ...cro, createdAt: now, updatedAt: now }));

  const students = [
    {
      _id: 'stu-aarav',
      name: 'Aarav Sharma',
      email: 'aarav.sharma@example.com',
      parentId: 'sample-parent-meera',
      parentName: 'Meera Sharma',
      parentEmail: 'meera.sharma@example.com',
      parentPhone: '+919820146735',
      stage: 'Active',
      cro: 'Rohit Kumar',
      parentCro: 'Rohit Kumar',
      studentCro: 'Rohit Kumar',
      setupCompletedAt: ago(5 * 24 * 60),
      firstLoginAt: ago(4 * 24 * 60),
      nextAction: 'Review progress and suggest the next module',
    },
    {
      _id: 'stu-diya',
      name: 'Diya Singh',
      email: 'diya.singh@example.com',
      parentId: 'sample-parent-anjali',
      parentName: 'Anjali Singh',
      parentEmail: 'anjali.singh@example.com',
      parentPhone: '+919731846205',
      stage: 'Parent onboarding',
      cro: 'Neha Iyer',
      parentCro: 'Neha Iyer',
      studentCro: 'Neha Iyer',
      nextAction: 'Help complete parent setup',
    },
    {
      _id: 'stu-karan',
      name: 'Karan Mehta',
      email: 'karan.mehta@example.com',
      parentId: 'sample-parent-ritu',
      parentName: 'Ritu Mehta',
      parentEmail: 'ritu.mehta@example.com',
      parentPhone: '+919876230541',
      stage: 'Needs attention',
      cro: 'Rohit Kumar',
      parentCro: 'Rohit Kumar',
      studentCro: 'Rohit Kumar',
      nextAction: 'Follow up on study activity',
    },
    {
      _id: 'stu-ishita',
      name: 'Ishita Rao',
      email: 'ishita.rao@example.com',
      parentId: 'sample-parent-kavya',
      parentName: 'Kavya Rao',
      parentEmail: 'kavya.rao@example.com',
      parentPhone: '+919842750163',
      stage: 'Active',
      cro: 'Ananya Desai',
      parentCro: 'Ananya Desai',
      studentCro: 'Ananya Desai',
      setupCompletedAt: ago(3 * 24 * 60),
      firstLoginAt: ago(2 * 24 * 60),
      nextAction: 'Share an advanced learning resource',
    },
    {
      _id: 'stu-vivaan',
      name: 'Vivaan Khanna',
      email: 'vivaan.khanna@example.com',
      parentId: 'sample-parent-pooja',
      parentName: 'Pooja Khanna',
      parentEmail: 'pooja.khanna@example.com',
      parentPhone: '+919614283750',
      stage: 'App install',
      cro: 'Neha Iyer',
      parentCro: 'Neha Iyer',
      studentCro: 'Neha Iyer',
      nextAction: 'Install the Alcovia app',
    },
  ].map((student) => ({
    ...student,
    source: 'sample',
    createdAt: now,
    updatedAt: now,
    stageEnteredAt: ago(60),
  }));

  const payments = [
    {
      _id: 'sample-payment-aarav',
      idempotencyKey: 'sample-payment-aarav',
      status: 'captured',
      amount: 19900,
      parentName: 'Meera Sharma',
      parentEmail: 'meera.sharma@example.com',
      parentPhone: '+919820146735',
      studentName: 'Aarav Sharma',
      createdAt: ago(5 * 24 * 60),
    },
    {
      _id: 'sample-payment-diya',
      idempotencyKey: 'sample-payment-diya',
      status: 'captured',
      amount: 19900,
      parentName: 'Anjali Singh',
      parentEmail: 'anjali.singh@example.com',
      parentPhone: '+919731846205',
      studentName: 'Diya Singh',
      createdAt: ago(2 * 24 * 60),
    },
  ];

  const notifications = [
    {
      _id: 'ntf-001',
      studentId: 'stu-diya',
      student: 'Diya Singh',
      recipient: 'anjali.singh@example.com',
      channel: 'whatsapp',
      action: 'parent-onboarding',
      template: 'Parent onboarding link',
      status: 'delivered',
      sentAt: ago(42),
      deliveredAt: ago(41),
      createdAt: ago(42),
      updatedAt: ago(41),
    },
    {
      _id: 'ntf-002',
      studentId: 'stu-diya',
      student: 'Diya Singh',
      recipient: 'anjali.singh@example.com',
      channel: 'email',
      action: 'parent-onboarding',
      template: 'Parent onboarding link',
      status: 'delivered',
      sentAt: ago(42),
      deliveredAt: ago(41),
      createdAt: ago(42),
      updatedAt: ago(41),
    },
    {
      _id: 'ntf-003',
      studentId: 'stu-vivaan',
      student: 'Vivaan Khanna',
      recipient: '+919614283750',
      channel: 'sms',
      action: 'app-download',
      template: 'App download link',
      status: 'delivered',
      sentAt: ago(6),
      deliveredAt: ago(5),
      createdAt: ago(6),
      updatedAt: ago(5),
    },
    {
      _id: 'ntf-004',
      studentId: 'stu-karan',
      student: 'Karan Mehta',
      recipient: 'ritu.mehta@example.com',
      channel: 'email',
      action: 'study-log-parent',
      template: 'Daily study reminder',
      status: 'failed',
      error: 'Sample delivery failure for UI preview',
      createdAt: ago(18),
      updatedAt: ago(18),
    },
  ];

  const studyLogs = [
    {
      _id: 'sample-study-aarav-1',
      studentId: 'stu-aarav',
      studentName: 'Aarav Sharma',
      subject: 'Business',
      activity: 'Planned a small business project',
      minutes: 45,
      createdAt: ago(60),
    },
    {
      _id: 'sample-study-aarav-2',
      studentId: 'stu-aarav',
      studentName: 'Aarav Sharma',
      subject: 'Math',
      activity: 'Practice problems',
      minutes: 35,
      createdAt: ago(24 * 60),
    },
    {
      _id: 'sample-study-ishita-1',
      studentId: 'stu-ishita',
      studentName: 'Ishita Rao',
      subject: 'Coding',
      activity: 'Built a first web page',
      minutes: 50,
      createdAt: ago(3 * 60),
    },
  ];

  const istParts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  const dayKey = `${istParts.year}-${istParts.month}-${istParts.day}`;
  const engagementDaily = ['stu-aarav', 'stu-ishita'].map((studentId) => ({
    _id: `sample-engagement-${studentId}-${dayKey}`,
    studentId,
    dayKey,
    createdAt: now,
  }));

  const mentorSessions = [
    {
      _id: 'sample-session-upcoming',
      studentId: 'stu-aarav',
      studentName: 'Aarav Sharma',
      title: 'Mentor check-in',
      mentorName: 'Priya Mehta',
      startsAt: new Date(now.getTime() + DAY),
      status: 'scheduled',
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: 'sample-session-missed',
      studentId: 'stu-ishita',
      studentName: 'Ishita Rao',
      title: 'Learning plan review',
      mentorName: 'Ravi Shah',
      startsAt: ago(2 * 60),
      status: 'missed',
      createdAt: ago(DAY / 60000),
      updatedAt: now,
    },
  ];

  const staffNotifications = [
    {
      _id: 'sample-staff-admin-1',
      audience: 'admin',
      read: false,
      title: 'Sample onboarding update',
      message: 'Diya Singh has a parent onboarding link.',
      createdAt: ago(42),
    },
    {
      _id: 'sample-staff-cro-1',
      audience: 'cro',
      croId: 'sample-cro-neha',
      read: false,
      title: 'Sample family follow-up',
      message: 'Check in with the Singh family.',
      createdAt: ago(30),
    },
  ];

  const contactIssues = [
    {
      _id: 'sample-contact-issue-1',
      idempotencyKey: 'sample-contact-issue-1',
      source: 'trial',
      parentName: 'Pooja Khanna',
      parentEmail: 'pooja.khanna@example.com',
      parentPhone: '+919614283750',
      invalidFields: ['email'],
      reason: 'Sample contact review item.',
      status: 'open',
      createdAt: ago(90),
      updatedAt: ago(90),
    },
  ];

  const linkRequests = [
    {
      _id: 'sample-link-request-diya',
      studentId: 'stu-diya',
      parentName: 'Anjali Singh',
      parentEmail: 'anjali.singh@example.com',
      parentPhone: '+919731846205',
      status: 'pending',
      createdAt: ago(30),
    },
  ];

  const mockAccounts = [
    {
      _id: 'sample-account-email',
      channel: 'email',
      address: 'anjali.singh@example.com',
      addressKey: 'anjali.singh@example.com',
      displayName: 'Anjali Singh',
      createdAt: ago(42),
    },
    {
      _id: 'sample-account-sms',
      channel: 'sms',
      address: '+919614283750',
      addressKey: '+919614283750',
      displayName: 'Pooja Khanna',
      createdAt: ago(6),
    },
    {
      _id: 'sample-account-whatsapp',
      channel: 'whatsapp',
      address: '+919731846205',
      addressKey: '+919731846205',
      displayName: 'Anjali Singh',
      createdAt: ago(42),
    },
  ];

  const mockMessages = [
    {
      _id: 'sample-message-email',
      accountId: 'sample-account-email',
      notificationId: 'ntf-002',
      channel: 'email',
      from: 'Alcovia Launchpad',
      subject: 'Welcome to Alcovia — Diya’s learning journey starts here',
      body: 'Hello Anjali,\n\nThank you for choosing Alcovia to support Diya’s learning journey. Your parent setup is ready to complete. Use the personal link in your original Alcovia notification to continue securely.\n\nFor your privacy, that link is unique and expires. If you need a fresh link, please request one from Alcovia.\n\nWarm regards,\nAlcovia Team',
      text: 'Thank you for choosing Alcovia to support Diya’s learning journey. Your parent setup is ready to complete.',
      isRead: false,
      readAt: null,
      createdAt: ago(41),
    },
    {
      _id: 'sample-message-sms',
      accountId: 'sample-account-sms',
      notificationId: 'ntf-003',
      channel: 'sms',
      from: 'Alcovia Launchpad',
      body: 'Hello Pooja, Vivaan’s setup is complete and he is ready to get started with Alcovia. Open the Alcovia app and sign in with his mobile number. If he has already signed in, no action is needed.',
      text: 'Vivaan’s setup is complete and he is ready to get started with Alcovia.',
      isRead: false,
      readAt: null,
      createdAt: ago(5),
    },
    {
      _id: 'sample-message-whatsapp',
      accountId: 'sample-account-whatsapp',
      notificationId: 'ntf-001',
      channel: 'whatsapp',
      from: 'Alcovia Launchpad',
      body: 'Hello Anjali! Diya’s parent setup is ready. Please complete the secure setup using the personal link in your original Alcovia notification. The link expires for your privacy; request a fresh link if you need one. We’re here to help.',
      text: 'Diya’s parent setup is ready. Please complete the secure setup using the personal link in your original Alcovia notification.',
      isRead: false,
      readAt: null,
      createdAt: ago(41),
    },
  ];

  const collections = [
    ['parents', parents],
    ['croUsers', cros],
    ['students', students],
    ['payments', payments],
    ['notifications', notifications],
    ['studyLogs', studyLogs],
    ['engagementDaily', engagementDaily],
    ['mentorSessions', mentorSessions],
    ['staffNotifications', staffNotifications],
    ['contactIssues', contactIssues],
    ['linkRequests', linkRequests],
    ['mockAccounts', mockAccounts],
    ['mockMessages', mockMessages],
  ];

  let inserted = 0;
  for (const [modelName, records] of collections) {
    inserted += await upsertSeedRecords(models[modelName], records);
  }
  console.log(
    `Sample dataset is ready (${inserted} new records across ${collections.length} collections). Remove it with "npm run seed:sample:remove".`,
  );
});
