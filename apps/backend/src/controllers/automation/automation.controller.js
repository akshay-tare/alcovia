/**
 * Automation Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminAutomationController(dependencies) {
  // Validate and persist automation policy before workers read it on their next scheduling pass.
  const {
    asyncRoute,
    automationNow,
    channels,
    getSettings,
    models,
    notifyQueueFailure,
    now,
    processQueue,
    scheduleAppInstallReminders,
    scheduleEngagementNudges,
    scheduleMentorSessions,
    scheduleParentReminders,
  } = dependencies;
  const getAdminSettings = asyncRoute(async (_req, res) => res.json(await getSettings(models)));
  const patchAdminSettings = asyncRoute(async (req, res) => {
    const patch = req.body || {},
      set = {};
    if (patch.timezone && typeof patch.timezone === 'string') set.timezone = patch.timezone;
    if (patch.quietHours != null) {
      if (
        !['start', 'end'].every((key) =>
          /^([01]\d|2[0-3]):[0-5]\d$/.test(patch.quietHours?.[key]),
        ) ||
        patch.quietHours.start === patch.quietHours.end
      )
        return res.status(400).json({
          error: 'Choose a valid, non-empty notification window.',
        });
      set.quietHours = patch.quietHours;
    }
    if (patch.reminderIntervalHours != null) {
      const hours = Number(patch.reminderIntervalHours);
      if (!Number.isFinite(hours) || hours < 1 || hours > 168)
        return res.status(400).json({
          error: 'Reminder interval must be between 1 and 168 hours.',
        });
      set.reminderIntervalHours = hours;
    }
    if (patch.maxReminders != null) {
      const count = Number(patch.maxReminders);
      if (!Number.isInteger(count) || count < 1 || count > 10)
        return res.status(400).json({
          error: 'Maximum reminders must be between 1 and 10.',
        });
      set.maxReminders = count;
    }
    if (patch.dailyStudyNudgeTime != null) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(patch.dailyStudyNudgeTime)))
        return res.status(400).json({
          error: 'Choose a valid daily study reminder time.',
        });
      set.dailyStudyNudgeTime = String(patch.dailyStudyNudgeTime);
    }
    if (patch.parentStudyFollowUpHours != null) {
      const hours = Number(patch.parentStudyFollowUpHours);
      if (!Number.isFinite(hours) || hours < 1 || hours > 72)
        return res.status(400).json({
          error: 'Study follow-up delay must be between 1 and 72 hours.',
        });
      set.parentStudyFollowUpHours = hours;
    }
    if (patch.inactivityEscalationDays != null) {
      const days = Number(patch.inactivityEscalationDays);
      if (!Number.isInteger(days) || days < 2 || days > 30)
        return res.status(400).json({
          error: 'Inactivity escalation must be between 2 and 30 days.',
        });
      set.inactivityEscalationDays = days;
    }
    if (patch.sessionReminderHours != null) {
      const hours = Number(patch.sessionReminderHours);
      if (!Number.isFinite(hours) || hours < 0 || hours > 168)
        return res.status(400).json({
          error: 'Session reminder must be between 0 and 168 hours.',
        });
      set.sessionReminderHours = hours;
    }
    if (patch.escalation != null) {
      if (
        typeof patch.escalation !== 'string' ||
        !patch.escalation.trim() ||
        patch.escalation.length > 500
      )
        return res.status(400).json({
          error: 'Enter an escalation rule up to 500 characters.',
        });
      set.escalation = patch.escalation.trim();
    }
    set.updatedAt = now();
    await models.settings.updateOne(
      {
        _id: 'automation',
      },
      {
        $set: set,
      },
      {
        upsert: true,
      },
    );
    res.json(await getSettings(models));
  });
  const getAdminSimulator = asyncRoute(async (_req, res) => {
    const settings = await getSettings(models);
    const [
      pendingParents,
      pendingInstalls,
      queuedReminders,
      recentReminders,
      queuedInstallReminders,
      recentInstallReminders,
    ] = await Promise.all([
      models.students
        .find({
          source: {
            $in: ['payment', 'trial'],
          },
          stage: 'Parent onboarding',
          parentSubmittedAt: null,
          reminderEscalatedAt: {
            $exists: false,
          },
        })
        .sort({
          createdAt: 1,
        })
        .limit(50)
        .select({
          name: 1,
          parentName: 1,
          reminderCount: 1,
          onboardingStartedAt: 1,
          createdAt: 1,
          lastReminderAt: 1,
          reminderNotBefore: 1,
        })
        .exec(),
      models.students
        .find({
          source: {
            $in: ['payment', 'trial'],
          },
          stage: 'App install',
          firstLoginAt: null,
          appReminderEscalatedAt: {
            $exists: false,
          },
        })
        .sort({
          appInstallStartedAt: 1,
        })
        .limit(50)
        .select({
          name: 1,
          parentName: 1,
          appReminderCount: 1,
          appInstallStartedAt: 1,
          updatedAt: 1,
          lastAppReminderAt: 1,
          appReminderNotBefore: 1,
          appInstalledAt: 1,
        })
        .exec(),
      models.notifications.countDocuments({
        action: 'parent-onboarding-reminder',
        status: 'queued',
      }),
      models.notifications
        .find({
          action: 'parent-onboarding-reminder',
        })
        .sort({
          createdAt: -1,
        })
        .limit(20)
        .exec(),
      models.notifications.countDocuments({
        action: 'app-install-reminder',
        status: 'queued',
      }),
      models.notifications
        .find({
          action: 'app-install-reminder',
        })
        .sort({
          createdAt: -1,
        })
        .limit(20)
        .exec(),
    ]);
    const intervalHours = Number(settings.reminderIntervalHours) || 4;
    res.json({
      simulatedAt: settings.simulatedAt || null,
      currentTime: automationNow(settings),
      timezone: settings.timezone || 'Asia/Kolkata',
      reminderIntervalHours: intervalHours,
      maxReminders: Number(settings.maxReminders) || 3,
      pendingParents: pendingParents.map((student) => ({
        ...student,
        nextReminderAt:
          student.reminderNotBefore ||
          new Date(
            new Date(
              student.lastReminderAt || student.onboardingStartedAt || student.createdAt,
            ).getTime() +
              intervalHours * 3600000,
          ),
      })),
      pendingInstalls: pendingInstalls.map((student) => ({
        ...student,
        nextReminderAt:
          student.appReminderNotBefore ||
          new Date(
            new Date(
              student.lastAppReminderAt || student.appInstallStartedAt || student.updatedAt,
            ).getTime() +
              intervalHours * 3600000,
          ),
      })),
      queuedReminders,
      recentReminders,
      queuedInstallReminders,
      recentInstallReminders,
    });
  });
  // Compare the previous clock value so simultaneous requests cannot move it backward.
  const moveSimulatorClock = async (settings, simulatedAt) => {
    const result = await models.settings.updateOne(
      { _id: 'automation', simulatedAt: settings.simulatedAt || null },
      { $set: { simulatedAt, updatedAt: now() } },
    );
    return result.modifiedCount > 0;
  };
  const clockChanged = (res) => res.status(409).json({ error: 'The clock changed. Refresh and try again.' });
  const postAdminSimulatorStart = asyncRoute(async (_req, res) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
        .formatToParts(now())
        .map((part) => [part.type, part.value]),
    );
    const day = `${parts.year}-${parts.month}-${parts.day}`;
    const settings = await getSettings(models);
    const current = new Date(Math.max(now().getTime(), automationNow(settings).getTime()));
    let simulatedAt = new Date(`${day}T19:45:00+05:30`);
    // The shortcut must also move forward when today's 7:45 PM has passed.
    if (simulatedAt <= current) {
      const localDay = new Date(current.getTime() + 330 * 60000).toISOString().slice(0, 10);
      simulatedAt = new Date(`${localDay}T19:45:00+05:30`);
      if (simulatedAt <= current) simulatedAt = new Date(simulatedAt.getTime() + 86400000);
    }
    if (!(await moveSimulatorClock(settings, simulatedAt))) return clockChanged(res);
    await scheduleParentReminders();
    await scheduleAppInstallReminders();
    await scheduleEngagementNudges();
    await scheduleMentorSessions();
    await processQueue(models, {
      onFailed: notifyQueueFailure,
    });
    res.json({
      simulatedAt,
      currentTime: simulatedAt,
      timezone: 'Asia/Kolkata',
    });
  });
  const postAdminSimulatorAdvance = asyncRoute(async (req, res) => {
    const hours = Number(req.body?.hours ?? 4);
    if (!Number.isFinite(hours) || hours < 1 || hours > 72)
      return res.status(400).json({
        error: 'Advance time by 1 to 72 hours.',
      });
    const settings = await getSettings(models),
      simulatedAt = new Date(Math.max(now().getTime(), automationNow(settings).getTime()) + hours * 3600000);
    if (!(await moveSimulatorClock(settings, simulatedAt))) return clockChanged(res);
    await scheduleParentReminders();
    await scheduleAppInstallReminders();
    await scheduleEngagementNudges();
    await scheduleMentorSessions();
    await processQueue(models, {
      onFailed: notifyQueueFailure,
    });
    res.json({
      simulatedAt,
      currentTime: simulatedAt,
      timezone: 'Asia/Kolkata',
    });
  });
  const postAdminSimulatorSet = asyncRoute(async (req, res) => {
    const value = req.body?.dateTime;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
      return res.status(400).json({ error: 'Select a valid date and time in IST.' });
    }
    const simulatedAt = new Date(`${value}:00+05:30`);
    // Reject normalized invalid dates such as February 30 as well as invalid times.
    if (!Number.isFinite(simulatedAt.getTime()) ||
      new Date(simulatedAt.getTime() + 330 * 60000).toISOString().slice(0, 16) !== value) {
      return res.status(400).json({ error: 'Select a valid date and time in IST.' });
    }
    const settings = await getSettings(models);
    if (simulatedAt.getTime() <= Math.max(now().getTime(), automationNow(settings).getTime())) {
      return res.status(400).json({ error: 'Select a time after the current live and simulated clock.' });
    }
    if (!(await moveSimulatorClock(settings, simulatedAt))) return clockChanged(res);
    await scheduleParentReminders();
    await scheduleAppInstallReminders();
    await scheduleEngagementNudges();
    await scheduleMentorSessions();
    await processQueue(models, { onFailed: notifyQueueFailure });
    res.json({ simulatedAt, currentTime: simulatedAt, timezone: 'Asia/Kolkata' });
  });
  const postAdminSimulatorReset = asyncRoute(async (_req, res) => {
    const realNow = now();
    await models.settings.updateOne(
      {
        _id: 'automation',
      },
      {
        $unset: {
          simulatedAt: '',
        },
        $set: {
          updatedAt: realNow,
        },
      },
    );
    await models.students.updateMany(
      {
        stage: 'Parent onboarding',
        parentSubmittedAt: null,
        lastReminderAt: {
          $gt: realNow,
        },
      },
      [
        {
          $set: {
            lastReminderAt: realNow,
          },
        },
        {
          $unset: 'reminderNotBefore',
        },
      ],
    );
    await models.students.updateMany(
      {
        stage: 'Parent onboarding',
        parentSubmittedAt: null,
        reminderNotBefore: {
          $exists: true,
        },
      },
      {
        $unset: {
          reminderNotBefore: '',
        },
      },
    );
    await models.students.updateMany(
      {
        stage: 'App install',
        firstLoginAt: null,
        lastAppReminderAt: {
          $gt: realNow,
        },
      },
      [
        {
          $set: {
            lastAppReminderAt: realNow,
          },
        },
        {
          $unset: 'appReminderNotBefore',
        },
      ],
    );
    await models.students.updateMany(
      {
        stage: 'App install',
        firstLoginAt: null,
        appReminderNotBefore: {
          $exists: true,
        },
      },
      {
        $unset: {
          appReminderNotBefore: '',
        },
      },
    );
    await models.notifications.updateMany(
      {
        status: 'queued',
        holdReason: 'Outside allowed notification window',
      },
      {
        $set: {
          scheduledAt: realNow,
        },
        $unset: {
          holdReason: '',
        },
      },
    );
    await scheduleParentReminders();
    await scheduleAppInstallReminders();
    await scheduleEngagementNudges();
    await scheduleMentorSessions();
    await processQueue(models, {
      onFailed: notifyQueueFailure,
    });
    res.json({
      simulatedAt: null,
      currentTime: realNow,
      timezone: 'Asia/Kolkata',
    });
  });
  const patchAdminServicesBychannel = asyncRoute(async (req, res) => {
    const { channel } = req.params;
    if (!channels.includes(channel) || typeof req.body?.enabled !== 'boolean')
      return res.status(400).json({
        error: 'Choose a valid notification channel and enabled state.',
      });
    await models.settings.updateOne(
      {
        _id: 'automation',
      },
      {
        $set: {
          [`services.${channel}.enabled`]: req.body.enabled,
          updatedAt: now(),
        },
      },
    );
    if (req.body.enabled)
      processQueue(models, {
        onFailed: notifyQueueFailure,
      }).catch((error) => console.error('Notification worker:', error.message));
    res.json(await getSettings(models));
  });
  const postAdminServicesBychannelFailNext = asyncRoute(async (req, res) => {
    const { channel } = req.params,
      count = Math.max(1, Math.min(10, Number(req.body?.count || 1)));
    if (!channels.includes(channel))
      return res.status(400).json({
        error: 'Invalid channel.',
      });
    await models.settings.updateOne(
      {
        _id: 'automation',
      },
      {
        $inc: {
          [`services.${channel}.failNext`]: count,
        },
      },
    );
    res.json(await getSettings(models));
  });
  return {
    getAdminSettings,
    patchAdminSettings,
    getAdminSimulator,
    postAdminSimulatorStart,
    postAdminSimulatorAdvance,
    postAdminSimulatorSet,
    postAdminSimulatorReset,
    patchAdminServicesBychannel,
    postAdminServicesBychannelFailNext,
  };
}
