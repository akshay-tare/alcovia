/**
 * Engagement Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminEngagementController(dependencies) {
  // Session and engagement writes also create notification work through the shared queue service.
  const { asyncRoute, getSettings, istDayKey, models, now, randomUUID } = dependencies;
  const getAdminEngagement = asyncRoute(async (_req, res) => {
    const settings = await getSettings(models),
      students = await models.students
        .find({
          stage: 'Active',
          setupCompletedAt: {
            $type: 'date',
          },
        })
        .sort({
          updatedAt: -1,
        })
        .limit(1000)
        .exec();
    const ids = students.map((student) => student._id),
      since = new Date(Date.now() - 7 * 86400000);
    const [logs, sessions] = await Promise.all([
      models.studyLogs
        .find({
          studentId: {
            $in: ids,
          },
          createdAt: {
            $gte: since,
          },
        })
        .sort({
          createdAt: -1,
        })
        .limit(10000)
        .exec(),
      models.mentorSessions
        .find({
          status: {
            $in: ['scheduled', 'missed'],
          },
        })
        .sort({
          startsAt: 1,
        })
        .limit(250)
        .exec(),
    ]);
    const activeIds = new Set(logs.map((log) => log.studentId)),
      minutes = logs.reduce((sum, log) => sum + Number(log.minutes || 0), 0),
      studyDays = new Set(logs.map((log) => `${log.studentId}:${istDayKey(log.createdAt)}`)).size;
    const atRisk = students
      .filter(
        (student) => Number(student.engagementMissedDays || 0) > 0 || !activeIds.has(student._id),
      )
      .map((student) => ({
        ...student,
        missedDays: Number(student.engagementMissedDays || 0),
        lastActivityAt: student.lastActivityAt || null,
      }));
    res.json({
      total: students.length,
      weeklyActive: activeIds.size,
      weeklyActivePct: students.length ? Math.round((activeIds.size * 100) / students.length) : 0,
      averageDailyHours: studyDays ? (minutes / studyDays / 60).toFixed(1) : '0.0',
      loggedStudySessions: logs.length,
      atRisk,
      recentLogs: logs.slice(0, 25),
      sessions,
      settings: {
        dailyStudyNudgeTime: settings.dailyStudyNudgeTime || '18:00',
        parentStudyFollowUpHours: settings.parentStudyFollowUpHours || 4,
        inactivityEscalationDays: settings.inactivityEscalationDays || 3,
        sessionReminderHours: settings.sessionReminderHours ?? 24,
      },
    });
  });
  const getAdminSessions = asyncRoute(async (_req, res) =>
    res.json(
      await models.mentorSessions
        .find()
        .sort({
          startsAt: 1,
        })
        .limit(500)
        .exec(),
    ),
  );
  const postAdminSessions = asyncRoute(async (req, res) => {
    const studentId = String(req.body?.studentId || ''),
      title = String(req.body?.title || '').trim(),
      mentorName = String(req.body?.mentorName || '').trim(),
      rawStart = String(req.body?.startsAt || ''),
      startsAt = new Date(
        /(?:Z|[+-]\d\d:\d\d)$/.test(rawStart) ? rawStart : `${rawStart}:00+05:30`,
      );
    const student = await models.students.findOne({
      _id: studentId,
      stage: 'Active',
    });
    if (
      !student ||
      !title ||
      title.length > 120 ||
      !mentorName ||
      mentorName.length > 100 ||
      !Number.isFinite(startsAt.getTime()) ||
      startsAt <= now()
    )
      return res.status(400).json({
        error: 'Choose an active student, session name, mentor and future start time.',
      });
    const record = {
      _id: randomUUID(),
      studentId,
      studentName: student.name || 'Student',
      parentName: student.parentName || '',
      title,
      mentorName,
      startsAt,
      status: 'scheduled',
      createdAt: now(),
      updatedAt: now(),
    };
    await models.mentorSessions.insertOne(record);
    res.status(201).json(record);
  });
  const patchAdminSessionsBysessionId = asyncRoute(async (req, res) => {
    const status = String(req.body?.status || '');
    if (!['completed', 'cancelled'].includes(status))
      return res.status(400).json({
        error: 'Session status must be completed or cancelled.',
      });
    const fields = {
      status,
      updatedAt: now(),
    };
    if (status === 'completed') fields.completedAt = now();
    const updated = await models.mentorSessions.findOneAndUpdate(
      {
        _id: req.params.sessionId,
        status: {
          $in: ['scheduled', 'missed'],
        },
      },
      {
        $set: fields,
      },
      {
        returnDocument: 'after',
      },
    );
    if (!updated)
      return res.status(404).json({
        error: 'Open session not found.',
      });
    await models.notifications.updateMany(
      {
        dedupeKey: {
          $regex: `^mentor-session:${req.params.sessionId}:`,
        },
        status: 'queued',
      },
      {
        $set: {
          status: 'skipped',
          skipReason: `Session ${status}`,
          updatedAt: now(),
        },
      },
    );
    res.json(updated);
  });
  const patchAdminStudentsBystudentIdEngagement = asyncRoute(async (req, res) => {
    if (typeof req.body?.paused !== 'boolean')
      return res.status(400).json({
        error: 'Set paused to true or false.',
      });
    const result = await models.students.updateOne(
      {
        _id: req.params.studentId,
        stage: 'Active',
      },
      {
        $set: {
          automationPaused: req.body.paused,
          automationPausedAt: req.body.paused ? now() : null,
          engagementAutomationPaused: req.body.paused,
          engagementAutomationUpdatedAt: now(),
          updatedAt: now(),
        },
      },
    );
    if (!result.matchedCount)
      return res.status(404).json({
        error: 'Active student not found.',
      });
    if (req.body.paused)
      await models.notifications.updateMany(
        {
          studentId: req.params.studentId,
          action: {
            $in: [
              'study-log-student',
              'study-log-parent',
              'mentor-session-upcoming',
              'mentor-session-missed',
            ],
          },
          status: 'queued',
        },
        {
          $set: {
            status: 'paused',
            holdReason: 'Student automation paused',
            updatedAt: now(),
          },
        },
      );
    else
      await models.notifications.updateMany(
        {
          studentId: req.params.studentId,
          status: 'paused',
          holdReason: 'Student automation paused',
        },
        {
          $set: { status: 'queued', scheduledAt: now(), updatedAt: now() },
          $unset: { holdReason: '' },
        },
      );
    res.json({
      ok: true,
      paused: req.body.paused,
    });
  });
  return {
    getAdminEngagement,
    getAdminSessions,
    postAdminSessions,
    patchAdminSessionsBysessionId,
    patchAdminStudentsBystudentIdEngagement,
  };
}
