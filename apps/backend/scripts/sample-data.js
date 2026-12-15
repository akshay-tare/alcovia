/**
 * Connected, removable demo records. Dates are relative to the seed run so the
 * dashboard has a useful recent history. No live credentials or links are generated.
 */
import { defaultQuestionFlow } from '../src/services/questions/question-flow.service.js';

const DAY = 86400000;
const families = [
  ['Aarav Sharma', 'Meera Sharma', 'Pune', 'Active'],
  ['Diya Singh', 'Anjali Singh', 'Jaipur', 'Parent onboarding'],
  ['Karan Mehta', 'Ritu Mehta', 'Mumbai', 'Active'],
  ['Ishita Rao', 'Kavya Rao', 'Hyderabad', 'Active'],
  ['Vivaan Khanna', 'Pooja Khanna', 'Delhi', 'App install'],
  ['Anaya Kulkarni', 'Nisha Kulkarni', 'Pune', 'Active'],
  ['Reyansh Patel', 'Jinal Patel', 'Ahmedabad', 'Active'],
  ['Myra Kapoor', 'Neelam Kapoor', 'Chandigarh', 'Active'],
  ['Aditya Bansal', 'Shweta Bansal', 'Noida', 'Active'],
  ['Sara Nair', 'Latha Nair', 'Kochi', 'Active'],
  ['Kabir Sethi', 'Rashmi Sethi', 'Delhi', 'Active'],
  ['Avni Deshmukh', 'Sneha Deshmukh', 'Nagpur', 'Active'],
  ['Dhruv Joshi', 'Amrita Joshi', 'Indore', 'Active'],
  ['Tara Menon', 'Deepa Menon', 'Bengaluru', 'Active'],
  ['Arjun Verma', 'Pallavi Verma', 'Lucknow', 'Active'],
  ['Mehak Chawla', 'Simran Chawla', 'Amritsar', 'Active'],
  ['Rohan Das', 'Madhuri Das', 'Kolkata', 'Active'],
  ['Aisha Mirza', 'Farah Mirza', 'Hyderabad', 'Active'],
  ['Neil Mathew', 'Anu Mathew', 'Kochi', 'Student details'],
  ['Pari Shah', 'Hetal Shah', 'Surat', 'Student details'],
  ['Vihaan Ghosh', 'Rina Ghosh', 'Kolkata', 'App install'],
  ['Anvi Reddy', 'Lakshmi Reddy', 'Hyderabad', 'App install'],
  ['Yash Jain', 'Rekha Jain', 'Jaipur', 'Parent onboarding'],
  ['Naina Kapoor', 'Priya Kapoor', 'Delhi', 'Parent onboarding'],
  ['Dev Malhotra', 'Radhika Malhotra', 'Mumbai', 'Parent onboarding'],
];

const legacyStudentIds = ['stu-aarav', 'stu-diya', 'stu-karan', 'stu-ishita', 'stu-vivaan'];
const legacyParentIds = [
  'sample-parent-meera',
  'sample-parent-anjali',
  'sample-parent-ritu',
  'sample-parent-kavya',
  'sample-parent-pooja',
];
const slug = (name) => name.toLowerCase().replace(/ /g, '.');

export function buildSampleData(now = new Date()) {
  const ago = (days, minutes = 0) => new Date(now.getTime() - days * DAY - minutes * 60000);
  const cros = [
    { _id: 'sample-cro-neha', name: 'Aditi Rao', email: 'aditi.rao@example.com' },
    { _id: 'sample-cro-rohit', name: 'Rohit Kumar', email: 'rohit.kumar@example.com' },
    { _id: 'sample-cro-ananya', name: 'Ananya Desai', email: 'ananya.desai@example.com' },
  ].map((cro, i) => ({
    ...cro,
    phone: `+91900000000${i + 1}`,
    status: 'Active',
    capacity: 40,
    autoAssignment: false,
    createdAt: ago(70),
    updatedAt: now,
  }));

  const parents = [],
    students = [],
    payments = [],
    studyLogs = [],
    engagementDaily = [];
  const notifications = [],
    mockAccounts = [],
    mockMessages = [],
    mentorSessions = [];
  const staffNotifications = [],
    contactIssues = [],
    linkRequests = [];
  const accounts = new Map();
  const legacyAccounts = new Map([
    ['email:anjali.singh@example.com', 'sample-account-email'],
    ['sms:+919614283750', 'sample-account-sms'],
    ['whatsapp:+919731846205', 'sample-account-whatsapp'],
  ]);
  const legacyMessages = {
    'ntf-001': 'sample-message-whatsapp',
    'ntf-002': 'sample-message-email',
    'ntf-003': 'sample-message-sms',
  };

  function addNotification(student, channel, action, status, time, body, id) {
    const address = channel === 'email' ? student.parentEmail : student.parentPhone;
    const notification = {
      _id: id,
      studentId: student._id,
      action,
      channel,
      recipient: { name: student.parentName, address },
      dedupeKey: `sample:notification:${id}`,
      status,
      body,
      subject: action === 'parent-onboarding' ? 'Your Alcovia setup' : 'Alcovia learning update',
      attempts: status === 'failed' ? 3 : 1,
      scheduledAt: time,
      createdAt: time,
      updatedAt: time,
      ...(status === 'failed' ? { error: 'Simulated provider timeout after three attempts' } : {}),
      ...(status === 'delivered' ? { sentAt: time, deliveredAt: time } : {}),
    };
    notifications.push(notification);
    if (status !== 'delivered') return;
    const key = `${channel}:${address}`;
    if (!accounts.has(key)) {
      const account = {
        _id: legacyAccounts.get(key) || `sample-account-${channel}-${student._id}`,
        channel,
        address,
        addressKey: address,
        displayName: student.parentName,
        createdAt: time,
      };
      accounts.set(key, account);
      mockAccounts.push(account);
    }
    const account = accounts.get(key);
    const isRead = notifications.length % 3 !== 0;
    const message = {
      _id: legacyMessages[id] || `sample-message-${id}`,
      notificationId: id,
      accountId: account._id,
      studentId: student._id,
      channel,
      from: 'Alcovia Launchpad',
      subject: notification.subject,
      body,
      preview: body.slice(0, 180),
      status: 'delivered',
      createdAt: time,
      isRead,
      readAt: isRead ? time : null,
    };
    mockMessages.push(message);
    Object.assign(notification, { mockAccountId: account._id, mockMessageId: message._id });
  }

  families.forEach(([name, parentName, city, stage], i) => {
    const id = legacyStudentIds[i] || `sample-student-${i + 1}`;
    const parentId = legacyParentIds[i] || `sample-parent-${i + 1}`;
    const parentEmail = `${slug(parentName)}@example.com`;
    // Preserve the original demo contacts for existing receiver account IDs.
    const phones = [
      '+919820146735',
      '+919731846205',
      '+919876230541',
      '+919842750163',
      '+919614283750',
    ];
    const parentPhone = phones[i] || `+91900000${String(1000 + i)}`;
    const cro = cros[i % cros.length].name;
    const source = i % 5 === 3 ? 'trial' : 'payment';
    const paymentId =
      i === 0
        ? 'sample-payment-aarav'
        : i === 1
          ? 'sample-payment-diya'
          : `sample-payment-${i + 1}`;
    const startedAt = ago(stage === 'Active' ? 18 + i * 3 : 1 + (i % 4), 20);
    const firstLoginAt = ago(15 + i * 2, 30);
    const setupCompletedAt = new Date(firstLoginAt.getTime() + 20 * 60000);
    const student = {
      _id: id,
      name,
      email: `${slug(name)}@example.com`,
      studentPhone: ['Active', 'App install'].includes(stage) ? `+91910000${String(1000 + i)}` : '',
      grade: ['Active', 'App install'].includes(stage) ? `Grade ${8 + (i % 5)}` : '',
      parentId,
      parentName,
      parentEmail,
      parentPhone,
      city,
      relationship: 'Mother',
      cro,
      parentCro: cro,
      studentCro: cro,
      source,
      paymentId,
      stage,
      createdAt: startedAt,
      stageEnteredAt:
        stage === 'Active'
          ? firstLoginAt
          : new Date(
              startedAt.getTime() +
                (stage === 'Student details' ? 30 : stage === 'App install' ? 60 : 0) * 60000,
            ),
      updatedAt: ago(0, 20 + i),
      onboardingStartedAt: startedAt,
      ...(stage !== 'Parent onboarding'
        ? {
            parentSubmittedAt:
              stage === 'Active'
                ? new Date(firstLoginAt.getTime() - 2 * DAY)
                : new Date(startedAt.getTime() + 30 * 60000),
          }
        : {}),
      ...(['Active', 'App install'].includes(stage)
        ? {
            appInstallStartedAt:
              stage === 'Active'
                ? new Date(firstLoginAt.getTime() - DAY)
                : new Date(startedAt.getTime() + 60 * 60000),
          }
        : {}),
      ...(stage === 'Parent onboarding'
        ? { reminderCount: 3, reminderEscalatedAt: ago(0, 120) }
        : {}),
      ...(stage === 'App install'
        ? { appReminderCount: 3, appReminderEscalatedAt: ago(0, 120) }
        : {}),
      ...(stage === 'Active'
        ? {
            firstLoginAt,
            appInstalledAt: firstLoginAt,
            setupCompletedAt,
            onboardingFlowSnapshot: defaultQuestionFlow,
            onboardingFlowVersion: 1,
            onboardingAnswers:
              i % 2
                ? { q1: 'No', q3: ['Coding', 'Art'] }
                : { q1: 'Yes', q2: 'JEE', q3: ['Business', 'Coding'] },
            examPreparation: i % 2 === 0,
            exam: i % 2 ? '' : 'JEE',
            interests: i % 2 ? ['Coding', 'Art'] : ['Business', 'Coding'],
          }
        : {}),
      ...(stage === 'Active' && [2, 12, 16].includes(i) ? { engagementMissedDays: 3 } : {}),
    };
    students.push(student);
    parents.push({
      _id: parentId,
      name: parentName,
      email: parentEmail,
      phone: parentPhone,
      city,
      cro,
      createdAt: startedAt,
      updatedAt: now,
    });
    payments.push({
      _id: paymentId,
      idempotencyKey: paymentId,
      studentId: id,
      status: source === 'trial' ? 'trial' : 'captured',
      amount: source === 'trial' ? 0 : 2500000,
      currency: 'INR',
      source,
      customer: { name: parentName, email: parentEmail, phone: parentPhone, city },
      createdAt: startedAt,
      updatedAt: startedAt,
    });

    if (stage === 'Active') {
      // Store the same response shape that the student API writes.
      student.onboardingResponses = defaultQuestionFlow.nodes
        .filter((node) => Object.hasOwn(student.onboardingAnswers, node.id))
        .map((node) => {
          const answer = student.onboardingAnswers[node.id];
          const values = Array.isArray(answer) ? answer : [answer];
          return {
            nodeId: node.id,
            questionId: node.questionId,
            key: node.key,
            title: node.title,
            description: node.description,
            type: node.type,
            answer,
            answerLabels: values.map(
              (value) => node.options.find((option) => option.value === value)?.label || value,
            ),
            flowVersion: 1,
            answeredAt: setupCompletedAt,
          };
        });
      // A rolling 14-day history with a few learners missing recent days.
      for (let day = 0; day < 14; day++) {
        const at = ago(day, 30 + i * 2);
        const parts = Object.fromEntries(
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          })
            .formatToParts(at)
            .map((p) => [p.type, p.value]),
        );
        const key = `${parts.year}-${parts.month}-${parts.day}`;
        if (
          ([2, 12, 16].includes(i) && day < 3) ||
          ((day + i) % 7 === 0 && !(i === 0 && day === 0))
        )
          continue;
        const legacyLog =
          i === 0 && day < 2
            ? `sample-study-aarav-${day + 1}`
            : i === 3 && day === 0
              ? 'sample-study-ishita-1'
              : null;
        studyLogs.push({
          _id: legacyLog || `sample-log-${id}-${key}`,
          studentId: id,
          studentName: name,
          subject: ['Math', 'Coding', 'Business', 'Science'][i % 4],
          activity: [
            'Practice problems',
            'Built a small project',
            'Reviewed lesson notes',
            'Completed a worksheet',
          ][day % 4],
          minutes: 25 + ((i + day * 3) % 7) * 5,
          createdAt: at,
        });
        engagementDaily.push({
          _id: `sample-engagement-${id}-${key}`,
          studentId: id,
          dayKey: key,
          loggedAt: at,
          createdAt: at,
        });
      }
      student.lastActivityAt = ago(
        [2, 12, 16].includes(i) ? 3 : i % 7 === 0 && i !== 0 ? 1 : 0,
        30 + i * 2,
      );
    }

    const time = stage === 'Active' ? ago(1 + (i % 12), 45 + i * 3) : ago(0, 45 + i * 3);
    if (i === 1) {
      addNotification(
        student,
        'whatsapp',
        'parent-onboarding',
        'delivered',
        time,
        'Hello Anjali, Diya’s parent setup is ready. Please use your secure Alcovia link to continue.',
        'ntf-001',
      );
      addNotification(
        student,
        'email',
        'parent-onboarding',
        'delivered',
        time,
        'Hello Anjali, your secure parent setup for Diya is ready. Please request a fresh link if the previous one has expired.',
        'ntf-002',
      );
    } else if (i === 4) {
      addNotification(
        student,
        'sms',
        'app-download',
        'delivered',
        time,
        'Hello Pooja, Vivaan’s Alcovia setup is ready. Please help him sign in to begin.',
        'ntf-003',
      );
    } else if (i === 2) {
      addNotification(
        student,
        'email',
        'study-log-parent',
        'failed',
        time,
        'Hello Ritu, please check in with Karan about his study log.',
        'ntf-004',
      );
    } else {
      const action = ['Parent onboarding', 'Student details'].includes(stage)
        ? 'parent-onboarding'
        : stage === 'App install'
          ? 'app-download'
          : 'study-log-parent';
      const body =
        action === 'parent-onboarding'
          ? `Hello ${parentName.split(' ')[0]}, ${name.split(' ')[0]}’s parent setup is ready. Please use your personal Alcovia link to continue.`
          : action === 'app-download'
            ? `Hello ${parentName.split(' ')[0]}, please help ${name.split(' ')[0]} sign in to Alcovia.`
            : `Hello ${parentName.split(' ')[0]}, please check in with ${name.split(' ')[0]} about today’s learning log.`;
      addNotification(
        student,
        ['email', 'sms', 'whatsapp'][i % 3],
        action,
        'delivered',
        time,
        body,
        `sample-notification-${i + 1}`,
      );
    }
    if (stage === 'Active' && i % 3 === 0) {
      mentorSessions.push({
        _id: i === 0 ? 'sample-session-upcoming' : `sample-session-future-${i}`,
        studentId: id,
        studentName: name,
        parentName,
        title: 'Learning plan check-in',
        mentorName: ['Priya Mehta', 'Ravi Shah'][i % 2],
        startsAt: new Date(now.getTime() + (i + 1) * DAY),
        status: 'scheduled',
        createdAt: ago(1),
        updatedAt: now,
      });
    }
  });

  mentorSessions.push({
    _id: 'sample-session-missed',
    studentId: students[3]._id,
    studentName: students[3].name,
    parentName: students[3].parentName,
    title: 'Learning plan review',
    mentorName: 'Ravi Shah',
    startsAt: ago(2),
    status: 'missed',
    createdAt: ago(3),
    updatedAt: ago(2),
  });
  mentorSessions.push({
    _id: 'sample-session-completed',
    studentId: students[0]._id,
    studentName: students[0].name,
    parentName: students[0].parentName,
    title: 'Study goals review',
    mentorName: 'Priya Mehta',
    startsAt: ago(4),
    status: 'completed',
    completedAt: ago(4),
    createdAt: ago(6),
    updatedAt: ago(4),
  });

  linkRequests.push({
    _id: 'sample-link-request-diya',
    studentId: students[1]._id,
    parentName: students[1].parentName,
    parentEmail: students[1].parentEmail,
    parentPhone: students[1].parentPhone,
    status: 'pending',
    createdAt: ago(0, 40),
  });
  contactIssues.push({
    _id: 'sample-contact-issue-1',
    idempotencyKey: 'sample-contact-issue-1',
    source: 'trial',
    parentName: 'Pooja Khanna',
    parentEmail: 'pooja.khanna@',
    parentPhone: students[4].parentPhone,
    invalidFields: ['email'],
    reason: 'Trial submission was rejected because the email is incomplete.',
    status: 'open',
    createdAt: ago(0, 90),
    updatedAt: ago(0, 90),
  });
  staffNotifications.push(
    {
      _id: 'sample-staff-admin-1',
      audience: 'admin',
      read: false,
      title: 'Parent link requested',
      message: 'Anjali Singh requested a fresh link for Diya.',
      studentId: students[1]._id,
      createdAt: ago(0, 40),
    },
    {
      _id: 'sample-staff-cro-1',
      audience: 'cro',
      croId: cros[1]._id,
      read: false,
      title: 'Study follow-up needed',
      message: 'Karan Mehta has missed three study days.',
      studentId: students[2]._id,
      createdAt: ago(0, 50),
    },
  );
  for (const i of [0, 2, 4, 12, 16, 20]) {
    staffNotifications.push({
      _id: `sample-staff-followup-${i}`,
      audience: 'cro',
      croId: cros[i % cros.length]._id,
      studentId: students[i]._id,
      read: i % 4 === 0,
      title: 'Family follow-up',
      message: `Review ${students[i].name}’s latest learning or setup activity.`,
      createdAt: ago(i % 5, 60 + i * 2),
    });
  }
  for (const [i, status] of ['pending', 'failed'].entries()) {
    payments.push({
      _id: `sample-payment-${status}`,
      idempotencyKey: `sample-payment-${status}`,
      status,
      amount: 2500000,
      currency: 'INR',
      source: 'payment',
      customer: {
        name: ['Shalini Rao', 'Vivek Shah'][i],
        email: ['shalini.rao@example.com', 'vivek.shah@example.com'][i],
        phone: ['+919000002001', '+919000002002'][i],
        city: ['Pune', 'Surat'][i],
      },
      createdAt: ago(i + 1),
      updatedAt: ago(i + 1),
    });
  }
  return {
    parents,
    croUsers: cros,
    students,
    payments,
    notifications,
    studyLogs,
    engagementDaily,
    mentorSessions,
    staffNotifications,
    contactIssues,
    linkRequests,
    mockAccounts,
    mockMessages,
  };
}
