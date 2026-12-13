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
    const [students, payments, notifications, settings] = await Promise.all([
      models.students.countDocuments(),
      models.payments.countDocuments({
        status: 'captured',
      }),
      models.notifications.countDocuments({
        status: {
          $in: ['queued', 'failed'],
        },
      }),
      getSettings(models),
    ]);
    res.json({
      students,
      capturedPayments: payments,
      attention: notifications,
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
