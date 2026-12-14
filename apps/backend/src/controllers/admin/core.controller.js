/**
 * Core Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminWorkspaceController(dependencies) {
  // Assemble Admin reads and operational actions from shared repositories and workflow services.
  const { asyncRoute, getSettings, models } = dependencies;
  const getMockPayments = asyncRoute(async (_req, res) =>
    res.json(
      await models.payments
        .find()
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
    ),
  );
  const getDemo = asyncRoute(async (_req, res) => {
    const [students, notifications, settings] = await Promise.all([
      models.students
        .find()
        .sort({
          updatedAt: -1,
        })
        .limit(500)
        .exec(),
      models.notifications
        .find()
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
      getSettings(models),
    ]);
    res.json({
      students,
      notifications,
      settings,
    });
  });
  const getAdminOverview = asyncRoute(async (_req, res) => {
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const weekStart = (instant) => {
      const dateParts = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        })
          .formatToParts(instant)
          .map((part) => [part.type, part.value]),
      );
      const midnight = new Date(
        `${dateParts.year}-${dateParts.month}-${dateParts.day}T00:00:00+05:30`,
      );
      const localDate = new Date(
        Date.UTC(Number(dateParts.year), Number(dateParts.month) - 1, Number(dateParts.day)),
      );
      const daysSinceMonday = (localDate.getUTCDay() + 6) % 7;
      return new Date(midnight.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000);
    };
    const currentWeek = weekStart(new Date());
    const firstWeek = new Date(currentWeek.getTime() - 7 * weekMs);
    const lastSevenDays = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const buckets = Array.from({ length: 8 }, (_, index) => {
      const start = new Date(firstWeek.getTime() + index * weekMs);
      return {
        start,
        label: new Date(start.getTime() + 330 * 60 * 1000).toLocaleDateString('en-IN', {
          timeZone: 'UTC',
          day: 'numeric',
          month: 'short',
        }),
        firstLogins: 0,
        studyLogs: 0,
      };
    });
    const bucketIndex = (instant) =>
      Math.floor((weekStart(instant).getTime() - firstWeek.getTime()) / weekMs);
    const [
      students,
      activeStudents,
      studentsLoggedIn,
      setupCompletedStudents,
      onboardingStudents,
      payments,
      notifications,
      notificationsDelivered,
      notificationsFailed,
      settings,
      stages,
      firstLogins,
      studyLogs,
    ] = await Promise.all([
      models.students.countDocuments(),
      models.students.countDocuments({ stage: 'Active' }),
      models.students.countDocuments({ firstLoginAt: { $type: 'date' } }),
      models.students.countDocuments({ setupCompletedAt: { $type: 'date' } }),
      models.students.countDocuments({
        stage: { $in: ['Parent onboarding', 'Student details', 'App install'] },
      }),
      models.payments.countDocuments({
        status: 'captured',
      }),
      getAttentionRows(models).then((rows) => rows.length),
      models.notifications.countDocuments({
        status: 'delivered',
        deliveredAt: { $gte: lastSevenDays },
      }),
      models.notifications.countDocuments({
        status: 'failed',
        updatedAt: { $gte: lastSevenDays },
      }),
      getSettings(models),
      models.students
        .aggregate([
          {
            $group: {
              _id: { $ifNull: ['$stage', 'Unassigned'] },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ])
        .exec(),
      models.students
        .find({ firstLoginAt: { $gte: firstWeek } })
        .select({ firstLoginAt: 1 })
        .exec(),
      models.studyLogs
        .find({ createdAt: { $gte: firstWeek } })
        .select({ createdAt: 1 })
        .exec(),
    ]);
    for (const student of firstLogins) {
      const index = bucketIndex(student.firstLoginAt);
      if (buckets[index]) buckets[index].firstLogins += 1;
    }
    for (const log of studyLogs) {
      const index = bucketIndex(log.createdAt);
      if (buckets[index]) buckets[index].studyLogs += 1;
    }
    res.json({
      students,
      activeStudents,
      studentsLoggedIn,
      setupCompletedStudents,
      onboardingStudents,
      capturedPayments: payments,
      attention: notifications,
      notificationHealth: {
        deliveredLast7Days: notificationsDelivered,
        failedLast7Days: notificationsFailed,
      },
      stages,
      activity: buckets.map(({ label, firstLogins: logins, studyLogs }) => ({
        label,
        logins,
        studyLogs,
      })),
      generatedAt: new Date(),
      settings,
    });
  });
  const getAdminStudents = asyncRoute(async (req, res) => {
    const query = String(req.query.q || '').trim();
    const filter = query
      ? {
          $or: [
            {
              name: {
                $regex: query,
                $options: 'i',
              },
            },
            {
              parentName: {
                $regex: query,
                $options: 'i',
              },
            },
            {
              parentEmail: {
                $regex: query,
                $options: 'i',
              },
            },
          ],
        }
      : {};
    const students = await models.students
      .find(filter)
      .sort({
        updatedAt: -1,
      })
      .limit(500)
      .exec();
    res.json(students);
  });
  const getAdminOnboarding = asyncRoute(async (_req, res) => {
    const students = await models.students
      .find({
        $or: [
          { firstLoginAt: { $exists: true } },
          { setupCompletedAt: { $exists: true } },
          { onboardingAnswers: { $exists: true } },
        ],
      })
      .sort({ updatedAt: -1 })
      .limit(500)
      .exec();
    res.json(
      students.map((student) => ({
        _id: student._id,
        name: student.name,
        email: student.email,
        studentPhone: student.studentPhone,
        parentName: student.parentName,
        parentEmail: student.parentEmail,
        parentPhone: student.parentPhone,
        stage: student.stage,
        cro: student.studentCro || student.cro,
        firstLoginAt: student.firstLoginAt,
        setupCompletedAt: student.setupCompletedAt,
        updatedAt: student.updatedAt,
        responseCount: Array.isArray(student.onboardingResponses)
          ? student.onboardingResponses.length
          : Object.keys(student.onboardingAnswers || {}).length,
        flowVersion:
          student.onboardingFlowVersion || student.onboardingFlowSnapshot?.version || null,
      })),
    );
  });
  const getAdminOnboardingDetail = asyncRoute(async (req, res) => {
    const student = await models.students.findOne({ _id: req.params.studentId });
    if (!student) return res.status(404).json({ error: 'Student onboarding record not found.' });
    const savedFlow = await models.questionFlows.findOne({ _id: 'student-onboarding' });
    const flow = student.onboardingFlowSnapshot || savedFlow?.publishedFlow;
    const storedResponses = Array.isArray(student.onboardingResponses)
      ? student.onboardingResponses
      : [];
    const responses = storedResponses.length
      ? storedResponses
      : Object.entries(student.onboardingAnswers || {}).map(([nodeId, answer]) => {
          const node = flow?.nodes?.find((item) => item.id === nodeId);
          const values = Array.isArray(answer) ? answer : [answer];
          return {
            nodeId,
            questionId: node?.questionId || nodeId,
            key: node?.key || '',
            title: node?.title || 'Saved onboarding response',
            description: node?.description || '',
            answer,
            answerLabels:
              answer == null
                ? ['Skipped']
                : values.map(
                    (value) =>
                      node?.options?.find((option) => option.value === value)?.label || value,
                  ),
            flowVersion: student.onboardingFlowVersion || flow?.version || null,
            answeredAt: null,
          };
        });
    res.json({
      student: {
        _id: student._id,
        name: student.name,
        email: student.email,
        studentPhone: student.studentPhone,
        parentName: student.parentName,
        parentEmail: student.parentEmail,
        parentPhone: student.parentPhone,
        stage: student.stage,
        cro: student.studentCro || student.cro,
        firstLoginAt: student.firstLoginAt,
        setupCompletedAt: student.setupCompletedAt,
        createdAt: student.createdAt,
        updatedAt: student.updatedAt,
      },
      flow: flow
        ? { id: flow.id, name: flow.name, version: student.onboardingFlowVersion || flow.version }
        : null,
      responses,
    });
  });
  const getAdminParents = asyncRoute(async (req, res) => {
    const query = String(req.query.q || '').trim();
    const filter = query
      ? {
          $or: [
            {
              parentName: {
                $regex: query,
                $options: 'i',
              },
            },
            {
              parentEmail: {
                $regex: query,
                $options: 'i',
              },
            },
            {
              parentPhone: {
                $regex: query,
                $options: 'i',
              },
            },
          ],
        }
      : {};
    const parents = await models.students
      .aggregate([
        {
          $match: {
            ...filter,
            $or: filter.$or || [
              {
                parentPhone: {
                  $type: 'string',
                  $ne: '',
                },
              },
              {
                parentEmail: {
                  $type: 'string',
                  $ne: '',
                },
              },
            ],
          },
        },
        {
          $addFields: {
            parentKey: {
              $cond: [
                {
                  $and: [
                    {
                      $ne: [
                        {
                          $ifNull: ['$parentPhone', ''],
                        },
                        '',
                      ],
                    },
                  ],
                },
                '$parentPhone',
                '$parentEmail',
              ],
            },
          },
        },
        {
          $group: {
            _id: '$parentKey',
            name: {
              $first: '$parentName',
            },
            email: {
              $first: '$parentEmail',
            },
            phone: {
              $first: '$parentPhone',
            },
            cro: {
              $first: {
                $ifNull: ['$parentCro', '$cro'],
              },
            },
            students: {
              $push: {
                id: '$_id',
                name: '$name',
                stage: '$stage',
                cro: {
                  $ifNull: ['$studentCro', '$cro'],
                },
                source: '$source',
                createdAt: '$createdAt',
              },
            },
            lastUpdatedAt: {
              $max: '$updatedAt',
            },
          },
        },
        {
          $sort: {
            lastUpdatedAt: -1,
            name: 1,
          },
        },
        {
          $limit: 500,
        },
      ])
      .exec();
    res.json(parents);
  });
  const getAdminPayments = asyncRoute(async (_req, res) =>
    res.json(
      await models.payments
        .find()
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
    ),
  );
  const getAdminNotifications = asyncRoute(async (req, res) => {
    const studentId = req.query.studentId ? String(req.query.studentId) : null;
    const items = await models.notifications
      .find(
        studentId
          ? {
              studentId,
            }
          : {},
      )
      .sort({
        createdAt: -1,
      })
      .limit(1000)
      .exec();
    const fallbackKeys = items
      .filter((item) => item.fallback && item.dedupeKey)
      .map((item) => `${item.dedupeKey}:fallback`);
    const fallbacks = fallbackKeys.length
      ? await models.notifications
          .find({ dedupeKey: { $in: fallbackKeys } })
          .select({ dedupeKey: 1, status: 1, channel: 1, updatedAt: 1 })
          .exec()
      : [];
    const fallbackByKey = new Map(fallbacks.map((item) => [item.dedupeKey, item]));
    res.json(
      items.map((item) => ({
        ...item,
        fallbackDelivery:
          item.fallback && item.dedupeKey
            ? fallbackByKey.get(`${item.dedupeKey}:fallback`) || null
            : null,
      })),
    );
  });
  const getAdminAttention = asyncRoute(async (_req, res) =>
    res.json(await getAttentionRows(models)),
  );
  const patchContactIssueResolved = asyncRoute(async (req, res) => {
    const updatedAt = new Date();
    const result = await models.contactIssues.updateOne(
      { _id: req.params.issueId, status: 'open' },
      { $set: { status: 'resolved', resolvedAt: updatedAt, updatedAt } },
    );
    res.json({ ok: result.matchedCount > 0 });
  });
  const patchStudentContactReviewed = asyncRoute(async (req, res) => {
    const reviewedAt = new Date();
    const result = await models.students.updateOne(
      { _id: req.params.studentId },
      { $set: { contactReviewAt: reviewedAt } },
    );
    res.json({ ok: result.matchedCount > 0 });
  });
  return {
    getMockPayments,
    getDemo,
    getAdminOverview,
    getAdminStudents,
    getAdminOnboarding,
    getAdminOnboardingDetail,
    getAdminParents,
    getAdminPayments,
    getAdminNotifications,
    getAdminAttention,
    patchContactIssueResolved,
    patchStudentContactReviewed,
  };
}

async function getAttentionRows(models) {
  const now = new Date();
  const [students, failures, contacts] = await Promise.all([
    models.students
      .find({ automationPaused: { $ne: true } })
      .sort({ updatedAt: -1 })
      .limit(1000)
      .exec(),
    models.notifications.find({ status: 'failed' }).sort({ updatedAt: -1 }).limit(300).exec(),
    models.contactIssues.find({ status: 'open' }).sort({ createdAt: -1 }).limit(300).exec(),
  ]);
  const byId = new Map(students.map((student) => [String(student._id), student]));
  const rows = contacts.map((issue) => ({
    _id: `contact:${issue._id}`,
    kind: 'contact',
    issueId: issue._id,
    title: `Invalid ${Array.isArray(issue.invalidFields) ? issue.invalidFields.join(', ') : 'contact'}`,
    parentName: issue.parentName,
    parentEmail: issue.parentEmail,
    parentPhone: issue.parentPhone,
    detail: issue.reason,
    createdAt: issue.createdAt,
    severity: 'High',
    status: issue.status,
  }));
  for (const notification of failures) {
    const student = byId.get(String(notification.studentId));
    rows.push({
      _id: `notification:${notification._id}`,
      kind: 'notification',
      notificationId: notification._id,
      title: `${notification.channel || 'Notification'} delivery failed`,
      studentName: student?.name,
      parentName: student?.parentName || notification.recipient?.name,
      parentEmail: student?.parentEmail,
      parentPhone: student?.parentPhone || notification.recipient?.address,
      detail: notification.error || 'Delivery failed after retry attempts.',
      createdAt: notification.updatedAt || notification.createdAt,
      severity: 'High',
      status: notification.status,
      studentId: notification.studentId,
    });
  }
  for (const student of students) {
    const invalidFields = [];
    if (!String(student.parentEmail || '').match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/))
      invalidFields.push('email');
    if (!/^\+?91[6-9]\d{9}$/.test(String(student.parentPhone || '').replace(/[\s()-]/g, '')))
      invalidFields.push('mobile');
    if (
      invalidFields.length &&
      !student.contactReviewAt &&
      ['payment', 'trial'].includes(student.source)
    ) {
      rows.push({
        _id: `student-contact:${student._id}`,
        kind: 'student-contact',
        studentId: student._id,
        studentName: student.name,
        parentName: student.parentName,
        parentEmail: student.parentEmail,
        parentPhone: student.parentPhone,
        title: `Review parent ${invalidFields.join(' and ')}`,
        detail: `Saved parent contact needs review: ${invalidFields.join(', ')}.`,
        createdAt: student.updatedAt || student.createdAt,
        severity: 'High',
        status: 'open',
      });
    }
    const stageTime = student.stageEnteredAt || student.updatedAt || student.createdAt;
    const elapsed = now - new Date(stageTime || now);
    const threshold =
      student.stage === 'Parent onboarding'
        ? 8 * 3600000
        : student.stage === 'App install'
          ? 24 * 3600000
          : 0;
    if (threshold && elapsed >= threshold)
      rows.push({
        _id: `stage:${student._id}`,
        kind: 'stage',
        studentId: student._id,
        studentName: student.name,
        parentName: student.parentName,
        parentEmail: student.parentEmail,
        parentPhone: student.parentPhone,
        title:
          student.stage === 'Parent onboarding'
            ? 'Parent setup overdue'
            : 'First app login overdue',
        detail: `${student.stage} has been in progress for ${Math.floor(elapsed / 3600000)} hours.`,
        createdAt: stageTime,
        severity: 'Medium',
        status: 'open',
      });
  }
  return rows.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}
