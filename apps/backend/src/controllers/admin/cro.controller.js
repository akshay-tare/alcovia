/**
 * Cro Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createCroController(dependencies) {
  // All controller queries are filtered by the signed-in CRO before records are returned or changed.
  const {
    asyncRoute,
    clientBaseUrl,
    croStudentScope,
    models,
    notifyQueueFailure,
    now,
    processQueue,
    randomUUID,
    sendParentOnboardingLink,
    staffNotificationBus,
  } = dependencies;
  const getCroDashboard = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    if (!cro)
      return res.status(404).json({
        error: 'CRO account not found.',
      });
    // Scope the database query itself, not only the rows shown in React. This
    // is the access boundary that prevents a CRO from reading another CRO's families.
    const students = await models.students
      .find(croStudentScope(cro))
      .sort({
        updatedAt: -1,
      })
      .limit(500)
      .exec();
    const studentIds = students.map((student) => student._id);
    const [deliveryCount, pending, unreadNotifications, stages] = await Promise.all([
      models.notifications.countDocuments({
        studentId: {
          $in: studentIds,
        },
      }),
      models.notifications.countDocuments({
        studentId: {
          $in: studentIds,
        },
        status: {
          $in: ['queued', 'failed'],
        },
      }),
      models.staffNotifications.countDocuments({
        audience: 'cro',
        croId: cro._id,
        read: false,
      }),
      models.students
        .aggregate([
          {
            $match: croStudentScope(cro),
          },
          {
            $group: {
              _id: '$stage',
              count: {
                $sum: 1,
              },
            },
          },
        ])
        .exec(),
    ]);
    const active = students.filter((student) => student.stage === 'Active').length;
    res.json({
      cro: {
        name: cro.name,
        email: cro.email,
      },
      students,
      total: students.length,
      active,
      onboarding: students.length - active,
      attention: students.filter((student) => student.stage === 'Needs attention').length,
      deliveryCount,
      pending,
      unreadNotifications,
      stages,
    });
  });
  const getCroStudents = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    if (!cro)
      return res.status(404).json({
        error: 'CRO account not found.',
      });
    const q = String(req.query.q || '')
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const clauses = [croStudentScope(cro)];
    if (q)
      clauses.push({
        $or: [
          {
            name: {
              $regex: q,
              $options: 'i',
            },
          },
          {
            parentName: {
              $regex: q,
              $options: 'i',
            },
          },
          {
            parentEmail: {
              $regex: q,
              $options: 'i',
            },
          },
          {
            parentPhone: {
              $regex: q,
              $options: 'i',
            },
          },
        ],
      });
    res.json(
      await models.students
        .find({
          $and: clauses,
        })
        .sort({
          updatedAt: -1,
        })
        .limit(500)
        .exec(),
    );
  });
  const getCroParents = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    if (!cro)
      return res.status(404).json({
        error: 'CRO account not found.',
      });
    const q = String(req.query.q || '')
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const clauses = [
      croStudentScope(cro),
      {
        $or: [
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
    ];
    if (q)
      clauses.push({
        $or: [
          {
            parentName: {
              $regex: q,
              $options: 'i',
            },
          },
          {
            parentEmail: {
              $regex: q,
              $options: 'i',
            },
          },
          {
            parentPhone: {
              $regex: q,
              $options: 'i',
            },
          },
        ],
      });
    const parents = await models.students
      .aggregate([
        {
          $match: {
            $and: clauses,
          },
        },
        {
          $addFields: {
            parentKey: {
              $cond: [
                {
                  $ne: [
                    {
                      $ifNull: ['$parentPhone', ''],
                    },
                    '',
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
              $first: cro.name,
            },
            students: {
              $push: {
                id: '$_id',
                name: '$name',
                stage: '$stage',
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
  const getCroAttention = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    if (!cro)
      return res.status(404).json({
        error: 'CRO account not found.',
      });
    const staleBefore = new Date(Date.now() - 8 * 3600000);
    const [assignedStudents, pendingLinks] = await Promise.all([
      models.students
        .find(croStudentScope(cro))
        .sort({
          updatedAt: 1,
        })
        .limit(500)
        .exec(),
      models.linkRequests
        .find({
          status: 'pending',
        })
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
    ]);
    const owned = assignedStudents
      .filter(
        (student) =>
          student.stage === 'Needs attention' ||
          (student.stage === 'Parent onboarding' && student.updatedAt <= staleBefore),
      )
      .map((student) => ({
        ...student,
        attentionReason:
          student.stage === 'Parent onboarding'
            ? 'Parent onboarding is waiting for more than 8 hours.'
            : 'This student is marked as needing attention.',
      }));
    const assignedIds = new Set(owned.map((student) => student._id));
    for (const request of pendingLinks) {
      const student = assignedStudents.find((row) => row._id === request.studentId);
      if (student && !assignedIds.has(student._id)) {
        owned.push({
          ...student,
          attentionReason: 'Parent requested a fresh onboarding link.',
          attentionAt: request.createdAt,
        });
        assignedIds.add(student._id);
      }
    }
    const assignedStudentIds = assignedStudents.map((student) => student._id);
    const failures = await models.notifications
      .find({
        studentId: {
          $in: assignedStudentIds,
        },
        status: 'failed',
      })
      .sort({
        updatedAt: -1,
      })
      .limit(200)
      .exec();
    for (const failure of failures) {
      const student = assignedStudents.find((row) => row._id === failure.studentId);
      if (!student) continue;
      const existing = owned.find((row) => row._id === student._id);
      const reason = `${failure.channel || 'A'} ${failure.channel ? 'notification' : ''} delivery failed${failure.error ? `: ${failure.error}` : '.'}`;
      if (existing) existing.attentionReason += ` ${reason}`;
      else {
        owned.push({
          ...student,
          attentionReason: reason,
          attentionAt: failure.updatedAt,
        });
        assignedIds.add(student._id);
      }
    }
    res.json(owned);
  });
  const getCroEngagement = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    if (!cro)
      return res.status(404).json({
        error: 'CRO account not found.',
      });
    const students = await models.students
      .find(croStudentScope(cro))
      .sort({
        updatedAt: -1,
      })
      .limit(500)
      .exec();
    const studentIds = students.map((student) => student._id),
      since = new Date(Date.now() - 7 * 86400000);
    const logs = await models.studyLogs
      .find({
        studentId: {
          $in: studentIds,
        },
        createdAt: {
          $gte: since,
        },
      })
      .sort({
        createdAt: -1,
      })
      .limit(10000)
      .exec();
    const activeIds = new Set(logs.map((log) => log.studentId));
    const totalMinutes = logs.reduce((sum, log) => sum + Number(log.minutes || 0), 0);
    const activeDays = new Set(
      logs.map((log) => `${log.studentId}:${log.createdAt.toISOString().slice(0, 10)}`),
    ).size;
    const goalsMet = new Set(
      logs.filter((log) => Number(log.minutes || 0) >= 45).map((log) => log.studentId),
    ).size;
    res.json({
      total: students.length,
      weeklyActive: activeIds.size,
      weeklyActivePct: students.length ? Math.round((activeIds.size * 100) / students.length) : 0,
      averageDailyHours: activeDays ? (totalMinutes / activeDays / 60).toFixed(1) : '0.0',
      longSessionPct: students.length ? Math.round((goalsMet * 100) / students.length) : 0,
      atRisk: students
        .filter((student) => !activeIds.has(student._id))
        .map((student) => ({
          ...student,
          lastActivityAt: student.lastActivityAt || null,
        })),
      activity: {
        studyLogs: logs.length,
        weeklyActive: activeIds.size,
        minutes: totalMinutes,
      },
    });
  });
  const getCroNotifications = asyncRoute(async (req, res) => {
    const rows = await models.staffNotifications
      .find({
        audience: 'cro',
        croId: req.staffSession.croId,
      })
      .sort({
        createdAt: -1,
      })
      .limit(100)
      .exec();
    res.json({
      items: rows,
      unread: rows.filter((item) => !item.read).length,
    });
  });
  const patchCroNotificationsReadAll = asyncRoute(async (req, res) => {
    await models.staffNotifications.updateMany(
      {
        audience: 'cro',
        croId: req.staffSession.croId,
        read: false,
      },
      {
        $set: {
          read: true,
          readAt: now(),
        },
      },
    );
    res.json({
      ok: true,
    });
  });
  const patchCroNotificationsBynotificationIdRead = asyncRoute(async (req, res) => {
    const result = await models.staffNotifications.updateOne(
      {
        _id: req.params.notificationId,
        audience: 'cro',
        croId: req.staffSession.croId,
      },
      {
        $set: {
          read: true,
          readAt: now(),
        },
      },
    );
    res.json({
      ok: result.matchedCount > 0,
    });
  });
  const getStaffNotificationsStream = (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    const eventName = req.staffSession.role === 'admin' ? 'admin' : `cro:${req.staffSession.croId}`;
    const send = (notification) =>
      res.write(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`);
    const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 25000);
    staffNotificationBus.on(eventName, send);
    req.on('close', () => {
      clearInterval(heartbeat);
      staffNotificationBus.off(eventName, send);
    });
  };
  const getCroStudentsBystudentIdNotifications = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    const student =
      cro &&
      (await models.students.findOne({
        _id: req.params.studentId,
        ...croStudentScope(cro),
      }));
    if (!student)
      return res.status(404).json({
        error: 'Assigned student not found.',
      });
    res.json(
      await models.notifications
        .find({
          studentId: student._id,
        })
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
    );
  });
  const postCroStudentsBystudentIdResend = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({
      _id: req.staffSession.croId,
      status: 'Active',
    });
    const student =
      cro &&
      (await models.students.findOne({
        _id: req.params.studentId,
        ...croStudentScope(cro),
        stage: 'Parent onboarding',
        source: {
          $in: ['payment', 'trial'],
        },
      }));
    if (!student)
      return res.status(404).json({
        error: 'Assigned pending student not found.',
      });
    await sendParentOnboardingLink(models, {
      studentId: student._id,
      parent: {
        name: student.parentName,
        email: student.parentEmail,
        phone: student.parentPhone,
      },
      studentName: student.name,
      dedupePrefix: `cro-resend:${randomUUID()}`,
      clientUrl: clientBaseUrl(req),
    });
    processQueue(models, {
      onFailed: notifyQueueFailure,
    }).catch((error) => console.error('Notification worker:', error.message));
    res.status(202).json({
      ok: true,
    });
  });
  return {
    getCroDashboard,
    getCroStudents,
    getCroParents,
    getCroAttention,
    getCroEngagement,
    getCroNotifications,
    patchCroNotificationsReadAll,
    patchCroNotificationsBynotificationIdRead,
    getStaffNotificationsStream,
    getCroStudentsBystudentIdNotifications,
    postCroStudentsBystudentIdResend,
  };
}
