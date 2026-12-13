export function createAdminWorkspaceController(dependencies) {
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
      onboardingStudents,
      payments,
      notifications,
      settings,
      stages,
      firstLogins,
      studyLogs,
    ] = await Promise.all([
      models.students.countDocuments(),
      models.students.countDocuments({ stage: 'Active' }),
      models.students.countDocuments({
        stage: { $in: ['Parent onboarding', 'Student details', 'App install'] },
      }),
      models.payments.countDocuments({
        status: 'captured',
      }),
      models.notifications.countDocuments({
        status: {
          $in: ['queued', 'failed'],
        },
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
      onboardingStudents,
      capturedPayments: payments,
      attention: notifications,
      stages,
      activity: buckets.map(({ label, firstLogins: logins, studyLogs: completions }) => ({
        label,
        logins,
        completions,
      })),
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
    res.json(
      await models.notifications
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
        .exec(),
    );
  });
  return {
    getMockPayments,
    getDemo,
    getAdminOverview,
    getAdminStudents,
    getAdminParents,
    getAdminPayments,
    getAdminNotifications,
  };
}
