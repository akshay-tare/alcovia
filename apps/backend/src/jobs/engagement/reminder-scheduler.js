/**
 * Reminder Scheduler — background job.
 *
 * Scheduled work is kept outside request handlers so due work can be retried and recovered independently of browser traffic.
 */

export function createReminderScheduler(dependencies) {
  const {
    automationNow,
    client,
    getSettings,
    isEmail,
    isIndianPhone,
    isQuietTime,
    models,
    nextAllowedTime,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro,
    now,
    queueNotification,
    staffNotificationBus,
  } = dependencies;
  async function scheduleParentReminders() {
    // Parent setup reminders use stage, pause, completion, interval, and quiet-hour state as eligibility rules.
    const settings = await getSettings(models),
      currentTime = automationNow(settings);
    const intervalHours = Math.max(1, Math.min(168, Number(settings.reminderIntervalHours) || 4));
    const maxReminders = Math.max(1, Math.min(10, Number(settings.maxReminders) || 3));
    const candidates = await models.students
      .find({
        source: {
          $in: ['payment', 'trial'],
        },
        stage: 'Parent onboarding',
        automationPaused: { $ne: true },
        parentSubmittedAt: null,
        reminderEscalatedAt: {
          $exists: false,
        },
      })
      .sort({
        updatedAt: 1,
      })
      .limit(500)
      .exec();
    // This initial query limits work to plausible candidates. The transaction
    // below checks each record again because parent submission, pause, or another
    // scheduler tick can change eligibility after this snapshot was read.
    for (const candidate of candidates) {
      const count = Number(candidate.reminderCount || 0);
      const origin =
        candidate.lastReminderAt || candidate.onboardingStartedAt || candidate.createdAt;
      if (!origin) continue;
      const intervalDue = new Date(new Date(origin).getTime() + intervalHours * 3600000);
      const dueAt =
        candidate.reminderNotBefore && candidate.reminderNotBefore > intervalDue
          ? candidate.reminderNotBefore
          : intervalDue;
      if (currentTime < dueAt) continue;
      if (await isQuietTime(settings, currentTime)) {
        const allowedAt = await nextAllowedTime(settings, currentTime);
        await models.students.updateOne(
          {
            _id: candidate._id,
            stage: 'Parent onboarding',
            parentSubmittedAt: null,
            reminderCount: count,
          },
          {
            $max: {
              reminderNotBefore: allowedAt,
            },
          },
        );
        continue;
      }
      const session = client.startSession();
      let emitted = [];
      try {
        await session.withTransaction(async () => {
          emitted = [];
          // Revalidate the stage and reminder count inside the transaction so
          // concurrent scheduler instances cannot send the same reminder twice.
          const student = await models.students.findOne(
            {
              _id: candidate._id,
              source: {
                $in: ['payment', 'trial'],
              },
              stage: 'Parent onboarding',
              automationPaused: { $ne: true },
              parentSubmittedAt: null,
              reminderCount: count,
              reminderEscalatedAt: {
                $exists: false,
              },
            },
            {
              session,
            },
          );
          if (!student) return;
          const studentOrigin =
            student.lastReminderAt || student.onboardingStartedAt || student.createdAt;
          const studentIntervalDue = new Date(
            new Date(studentOrigin).getTime() + intervalHours * 3600000,
          );
          const studentDueAt =
            student.reminderNotBefore && student.reminderNotBefore > studentIntervalDue
              ? student.reminderNotBefore
              : studentIntervalDue;
          if (currentTime < studentDueAt || (await isQuietTime(settings, currentTime))) return;
          if (count >= maxReminders) {
            // Claim escalation with a conditional update; only the transaction
            // that still sees the expected count creates the CRO notification.
            const claimed = await models.students.updateOne(
              {
                _id: student._id,
                stage: 'Parent onboarding',
                parentSubmittedAt: null,
                reminderCount: count,
                reminderEscalatedAt: {
                  $exists: false,
                },
              },
              {
                $set: {
                  reminderEscalatedAt: currentTime,
                  updatedAt: now(),
                },
                $unset: {
                  reminderNotBefore: '',
                },
              },
              {
                session,
              },
            );
            if (claimed.matchedCount)
              emitted =
                (await notifyAssignedCro(
                  student._id,
                  {
                    type: 'parent_reminder_escalation',
                    title: 'Parent onboarding needs follow-up',
                    message: `${maxReminders} parent reminders have already been sent. Automated reminders are stopped. ${settings.escalation || ''}`,
                  },
                  {
                    session,
                    eventKey: `${student._id}:parent-reminder:escalation:${maxReminders}`,
                  },
                )) || [];
            return;
          }
          const original = await models.notifications.findOne(
            {
              studentId: student._id,
              action: 'parent-onboarding',
              channel: 'email',
              actionUrl: {
                $type: 'string',
              },
            },
            {
              sort: {
                createdAt: -1,
              },
              session,
            },
          );
          if (!original?.actionUrl) return;
          const parent = {
            name: student.parentName || 'Parent',
            email: normalizeEmail(student.parentEmail),
            phone: normalizePhone(student.parentPhone),
          };
          const targets = [];
          if (isEmail(parent.email))
            targets.push({
              channel: 'email',
              address: parent.email,
              fallbackChannel: 'sms',
              fallbackAddress: parent.phone,
            });
          if (isIndianPhone(parent.phone)) {
            targets.push({
              channel: 'sms',
              address: parent.phone,
              fallbackChannel: 'email',
              fallbackAddress: parent.email,
            });
            targets.push({
              channel: 'whatsapp',
              address: parent.phone,
              fallbackChannel: 'email',
              fallbackAddress: parent.email,
            });
          }
          if (!targets.length) return;
          const reminderNumber = count + 1,
            finalReminder = reminderNumber >= maxReminders;
          const update = {
            $set: {
              lastReminderAt: currentTime,
              updatedAt: now(),
            },
            $inc: {
              reminderCount: 1,
            },
            $unset: {
              reminderNotBefore: '',
            },
          };
          if (finalReminder) update.$set.reminderEscalatedAt = currentTime;
          const claimed = await models.students.updateOne(
            {
              _id: student._id,
              stage: 'Parent onboarding',
              automationPaused: { $ne: true },
              parentSubmittedAt: null,
              reminderCount: count,
              reminderEscalatedAt: {
                $exists: false,
              },
            },
            update,
            {
              session,
            },
          );
          if (!claimed.matchedCount) return;
          const message = `Hi ${parent.name}, this is reminder ${reminderNumber} of ${maxReminders} to complete ${student.name || 'your student'}'s Alcovia parent setup: ${original.actionUrl}`;
          for (const target of targets)
            await queueNotification(
              models,
              {
                studentId: student._id,
                action: 'parent-onboarding-reminder',
                template: 'parent-onboarding-reminder',
                variables: {
                  studentName: student.name,
                  parentName: parent.name,
                  reminderNumber,
                  maxReminders,
                },
                dedupeKey: `parent-reminder:${student._id}:${reminderNumber}:${target.channel}`,
                channel: target.channel,
                recipient: {
                  name: parent.name,
                  address: target.address,
                },
                subject: 'Reminder: complete your Alcovia parent setup',
                body: message,
                actionUrl: original.actionUrl,
                guard: 'parent-not-submitted',
                fallback:
                  isEmail(target.fallbackAddress) || isIndianPhone(target.fallbackAddress)
                    ? {
                        channel: target.fallbackChannel,
                        notification: {
                          template: 'parent-onboarding-reminder',
                          recipient: {
                            name: parent.name,
                            address: target.fallbackAddress,
                          },
                          subject: 'Reminder: complete your Alcovia parent setup',
                          body: message,
                          actionUrl: original.actionUrl,
                          guard: 'parent-not-submitted',
                        },
                      }
                    : null,
                scheduledAt: currentTime,
              },
              session,
            );
          emitted =
            (await notifyAssignedCro(
              student._id,
              {
                type: finalReminder ? 'parent_reminder_escalation' : 'parent_reminder',
                title: finalReminder
                  ? 'Parent onboarding needs follow-up'
                  : `Parent reminder ${reminderNumber} sent`,
                message: finalReminder
                  ? `${maxReminders} reminders have been queued for ${parent.name}. Automated parent reminders are stopped. ${settings.escalation || ''}`
                  : `Reminder ${reminderNumber} of ${maxReminders} has been queued for ${parent.name} to complete ${student.name || 'their student'}'s onboarding.`,
              },
              {
                session,
                eventKey: `${student._id}:parent-reminder:${reminderNumber}`,
              },
            )) || [];
        });
        for (const item of emitted)
          staffNotificationBus.emit(
            item.audience === 'admin' ? 'admin' : `cro:${item.croId}`,
            item,
          );
      } finally {
        await session.endSession();
      }
    }
  }
  async function scheduleAppInstallReminders() {
    // App install follow-ups stop at first login and share the same persisted dedupe protection as parent reminders.
    const settings = await getSettings(models),
      currentTime = automationNow(settings);
    const intervalHours = Math.max(1, Math.min(168, Number(settings.reminderIntervalHours) || 4));
    const maxReminders = Math.max(1, Math.min(10, Number(settings.maxReminders) || 3));
    const candidates = await models.students
      .find({
        source: {
          $in: ['payment', 'trial'],
        },
        stage: 'App install',
        automationPaused: { $ne: true },
        firstLoginAt: null,
        appReminderEscalatedAt: {
          $exists: false,
        },
      })
      .sort({
        appInstallStartedAt: 1,
      })
      .limit(500)
      .exec();
    for (const candidate of candidates) {
      const count = Number(candidate.appReminderCount || 0);
      const origin =
        candidate.lastAppReminderAt || candidate.appInstallStartedAt || candidate.updatedAt;
      if (!origin) continue;
      const intervalDue = new Date(new Date(origin).getTime() + intervalHours * 3600000);
      const dueAt =
        candidate.appReminderNotBefore && candidate.appReminderNotBefore > intervalDue
          ? candidate.appReminderNotBefore
          : intervalDue;
      if (currentTime < dueAt) continue;
      if (await isQuietTime(settings, currentTime)) {
        await models.students.updateOne(
          {
            _id: candidate._id,
            stage: 'App install',
            firstLoginAt: null,
            appReminderCount: count,
          },
          {
            $max: {
              appReminderNotBefore: await nextAllowedTime(settings, currentTime),
            },
          },
        );
        continue;
      }
      const session = client.startSession();
      let emitted = [];
      try {
        await session.withTransaction(async () => {
          emitted = [];
          const student = await models.students.findOne(
            {
              _id: candidate._id,
              source: {
                $in: ['payment', 'trial'],
              },
              stage: 'App install',
              automationPaused: { $ne: true },
              firstLoginAt: null,
              appReminderCount: count,
              appReminderEscalatedAt: {
                $exists: false,
              },
            },
            {
              session,
            },
          );
          if (!student) return;
          const installOrigin =
            student.lastAppReminderAt || student.appInstallStartedAt || student.updatedAt;
          const installDue = new Date(new Date(installOrigin).getTime() + intervalHours * 3600000);
          const allowedDue =
            student.appReminderNotBefore && student.appReminderNotBefore > installDue
              ? student.appReminderNotBefore
              : installDue;
          if (currentTime < allowedDue || (await isQuietTime(settings, currentTime))) return;
          const parent = {
            name: student.parentName || 'Parent',
            email: normalizeEmail(student.parentEmail),
            phone: normalizePhone(student.parentPhone),
          };
          // Each family member has a different access link. Never reuse the latest
          // student's link in a parent reminder (or the reverse).
          const findAccessMessage = (addresses) => models.notifications.findOne(
            {
              studentId: student._id,
              action: 'app-download',
              'recipient.address': { $in: addresses.filter(Boolean) },
              actionUrl: {
                $type: 'string',
              },
            },
            {
              sort: {
                createdAt: -1,
              },
              session,
            },
          );
          const original = await findAccessMessage([parent.email, parent.phone]);
          if (!original?.actionUrl) return;
          const recipients = [
            {
              label: 'parent',
              name: parent.name,
              email: parent.email,
              phone: parent.phone,
              actionUrl: original.actionUrl,
            },
          ];
          const studentPhone = normalizePhone(student.studentPhone);
          if (isIndianPhone(studentPhone) && studentPhone !== parent.phone) {
            const studentAccess = await findAccessMessage([studentPhone]);
            if (studentAccess?.actionUrl)
              recipients.push({
                label: 'student',
                name: student.name || 'Student',
                phone: studentPhone,
                actionUrl: studentAccess.actionUrl,
              });
          }
          const targets = recipients.flatMap((recipient) => {
            const channelsForRecipient = [];
            if (recipient.email && isEmail(recipient.email))
              channelsForRecipient.push({
                channel: 'email',
                address: recipient.email,
                fallbackChannel: 'sms',
                fallbackAddress: recipient.phone,
              });
            if (isIndianPhone(recipient.phone)) {
              channelsForRecipient.push({
                channel: 'sms',
                address: recipient.phone,
                fallbackChannel: 'email',
                fallbackAddress: recipient.email,
              });
              channelsForRecipient.push({
                channel: 'whatsapp',
                address: recipient.phone,
                fallbackChannel: 'email',
                fallbackAddress: recipient.email,
              });
            }
            return channelsForRecipient.map((target) => ({
              ...target,
              recipient,
            }));
          });
          if (!targets.length) return;
          const reminderNumber = count + 1,
            finalReminder = reminderNumber >= maxReminders;
          const set = {
            lastAppReminderAt: currentTime,
            updatedAt: now(),
          };
          if (finalReminder) set.appReminderEscalatedAt = currentTime;
          const claimed = await models.students.updateOne(
            {
              _id: student._id,
              stage: 'App install',
              firstLoginAt: null,
              appReminderCount: count,
              appReminderEscalatedAt: {
                $exists: false,
              },
            },
            {
              $set: set,
              $inc: {
                appReminderCount: 1,
              },
              $unset: {
                appReminderNotBefore: '',
              },
            },
            {
              session,
            },
          );
          if (!claimed.matchedCount) return;
          for (const target of targets) {
            const recipient = target.recipient;
            const body = recipient.label === 'student'
              ? `Hi ${recipient.name}, sign in to Alcovia to start learning: ${recipient.actionUrl}`
              : `Hi ${recipient.name}, ${student.name || 'your student'} has not completed their first Alcovia app login yet. Download the app and sign in: ${recipient.actionUrl}`;
            await queueNotification(
              models,
              {
                studentId: student._id,
                action: 'app-install-reminder',
                template: recipient.label === 'student' ? 'student-app-install-reminder' : 'app-install-reminder',
                variables: {
                  studentName: student.name,
                  parentName: parent.name,
                  link: recipient.actionUrl,
                  reminderNumber,
                  maxReminders,
                },
                dedupeKey: `app-install-reminder:${student._id}:${reminderNumber}:${recipient.label}:${target.channel}`,
                channel: target.channel,
                recipient: {
                  name: recipient.name,
                  address: target.address,
                },
                subject: 'Reminder: finish your first Alcovia app login',
                body,
                actionUrl: recipient.actionUrl,
                guard: 'first-login-not-complete',
                fallback:
                  isEmail(target.fallbackAddress) || isIndianPhone(target.fallbackAddress)
                    ? {
                        channel: target.fallbackChannel,
                        notification: {
                          template: recipient.label === 'student' ? 'student-app-install-reminder' : 'app-install-reminder',
                          recipient: {
                            name: recipient.name,
                            address: target.fallbackAddress,
                          },
                          subject: 'Reminder: finish your first Alcovia app login',
                          body,
                          actionUrl: recipient.actionUrl,
                          guard: 'first-login-not-complete',
                        },
                      }
                    : null,
                scheduledAt: currentTime,
              },
              session,
            );
          }
          emitted =
            (await notifyAssignedCro(
              student._id,
              {
                type: finalReminder ? 'app_install_escalation' : 'app_install_reminder',
                title: finalReminder
                  ? 'Student app setup needs follow-up'
                  : `App setup reminder ${reminderNumber} sent`,
                message: finalReminder
                  ? `${maxReminders} app setup reminders have been sent to ${parent.name} and the student where a mobile number was provided. Automated reminders are stopped. ${settings.escalation || ''}`
                  : `Reminder ${reminderNumber} of ${maxReminders} has been queued for ${parent.name} and the student where a mobile number was provided.`,
              },
              {
                session,
                eventKey: `${student._id}:app-install-reminder:${reminderNumber}`,
              },
            )) || [];
        });
        for (const item of emitted)
          staffNotificationBus.emit(
            item.audience === 'admin' ? 'admin' : `cro:${item.croId}`,
            item,
          );
      } finally {
        await session.endSession();
      }
    }
  }
  const istDayKey = (instant) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(instant);
  const istDayRange = (dayKey) => ({
    start: new Date(`${dayKey}T00:00:00+05:30`),
    end: new Date(`${dayKey}T00:00:00+05:30`).getTime() + 86400000,
  });
  const timeOfDay = (instant) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(instant);
    return (
      Number(parts.find((part) => part.type === 'hour').value) * 60 +
      Number(parts.find((part) => part.type === 'minute').value)
    );
  };
  const minuteOf = (value) => {
    const [hour, minute] = String(value || '18:00')
      .split(':')
      .map(Number);
    return hour * 60 + minute;
  };
  const validParentChannels = (student) => [
    ...(isEmail(student.parentEmail)
      ? [
          {
            channel: 'email',
            address: normalizeEmail(student.parentEmail),
          },
        ]
      : []),
    ...(isIndianPhone(student.parentPhone)
      ? [
          {
            channel: 'sms',
            address: normalizePhone(student.parentPhone),
          },
          {
            channel: 'whatsapp',
            address: normalizePhone(student.parentPhone),
          },
        ]
      : []),
  ];
  async function queueStudyNudge(student, dayKey, audience, session, scheduledAt) {
    const recipient =
      audience === 'student'
        ? {
            name: student.name || 'Student',
            address: normalizePhone(student.studentPhone),
          }
        : {
            name: student.parentName || 'Parent',
            address: '',
          };
    const targets =
      audience === 'student'
        ? isIndianPhone(recipient.address)
          ? ['sms', 'whatsapp'].map((channel) => ({
              channel,
              address: recipient.address,
            }))
          : []
        : validParentChannels(student);
    for (const target of targets)
      await queueNotification(
        models,
        {
          studentId: student._id,
          action: `study-log-${audience}`,
          template: `study-log-${audience}`,
          dedupeKey: `study-log:${student._id}:${dayKey}:${audience}:${target.channel}`,
          channel: target.channel,
          recipient: {
            name: audience === 'student' ? recipient.name : student.parentName || 'Parent',
            address: target.address,
          },
          subject:
            audience === 'student'
              ? 'Add your study log today'
              : `Study log reminder for ${student.name || 'your student'}`,
          body:
            audience === 'student'
              ? `Hi ${student.name || 'there'}, remember to add your study log for today in Alcovia.`
              : `Hi ${student.parentName || 'Parent'}, ${student.name || 'your student'} has not added today's study log yet. Please check in with them.`,
          guard: 'study-log-missing',
          scheduledAt,
          variables: {
            studentName: student.name || 'your student',
            parentName: student.parentName || 'Parent',
            dayKey,
          },
        },
        session,
      );
  }
  async function scheduleEngagementNudges() {
    // Daily nudges use IST day keys so a second worker run cannot enqueue a duplicate for that student/day.
    const settings = await getSettings(models),
      currentTime = automationNow(settings),
      dayKey = istDayKey(currentTime),
      minute = timeOfDay(currentTime);
    const { start, end } = istDayRange(dayKey);
    const activeStudents = await models.students
      .find({
        stage: 'Active',
        setupCompletedAt: {
          $type: 'date',
        },
        engagementAutomationPaused: {
          $ne: true,
        },
        automationPaused: { $ne: true },
      })
      .sort({
        updatedAt: -1,
      })
      .limit(1000)
      .exec();
    for (const student of activeStudents) {
      const loggedToday = await models.studyLogs.findOne({
        studentId: student._id,
        createdAt: {
          $gte: start,
          $lt: new Date(end),
        },
      });
      if (loggedToday) {
        await models.engagementDaily.updateOne(
          {
            studentId: student._id,
            dayKey,
          },
          {
            $set: {
              studentId: student._id,
              dayKey,
              completedAt: loggedToday.createdAt,
              updatedAt: now(),
            },
          },
          {
            upsert: true,
          },
        );
        await models.students.updateOne(
          {
            _id: student._id,
          },
          {
            $set: {
              engagementMissedDays: 0,
              engagementLastCheckedDate: dayKey,
            },
            $unset: {
              engagementInactivityEscalatedAt: '',
            },
          },
        );
        await models.notifications.updateMany(
          {
            studentId: student._id,
            'variables.dayKey': dayKey,
            guard: 'study-log-missing',
            status: 'queued',
          },
          {
            $set: {
              status: 'skipped',
              skipReason: 'Study log submitted',
              updatedAt: now(),
            },
          },
        );
        continue;
      }
      if (minute >= minuteOf(settings.dailyStudyNudgeTime || '18:00')) {
        const transaction = client.startSession();
        let emitted = [];
        try {
          await transaction.withTransaction(async () => {
            const tracking = models.engagementDaily;
            await tracking.updateOne(
              {
                studentId: student._id,
                dayKey,
              },
              {
                $setOnInsert: {
                  studentId: student._id,
                  dayKey,
                  createdAt: now(),
                },
              },
              {
                upsert: true,
                session: transaction,
              },
            );
            const current = await tracking.findOne(
              {
                studentId: student._id,
                dayKey,
              },
              {
                session: transaction,
              },
            );
            if (current.studentNudgeAt || current.completedAt) return;
            const claim = await tracking.updateOne(
              {
                studentId: student._id,
                dayKey,
                studentNudgeAt: {
                  $exists: false,
                },
                completedAt: {
                  $exists: false,
                },
              },
              {
                $set: {
                  studentNudgeAt: currentTime,
                  updatedAt: now(),
                },
              },
              {
                session: transaction,
              },
            );
            if (!claim.modifiedCount) return;
            await queueStudyNudge(student, dayKey, 'student', transaction, currentTime);
            const streak = await models.students.updateOne(
              {
                _id: student._id,
                engagementLastCheckedDate: {
                  $ne: dayKey,
                },
              },
              {
                $inc: {
                  engagementMissedDays: 1,
                },
                $set: {
                  engagementLastCheckedDate: dayKey,
                  updatedAt: now(),
                },
              },
              {
                session: transaction,
              },
            );
            if (streak.modifiedCount) {
              const refreshed = await models.students.findOne(
                {
                  _id: student._id,
                },
                {
                  session: transaction,
                },
              );
              const threshold = Math.max(
                2,
                Math.min(30, Number(settings.inactivityEscalationDays) || 3),
              );
              if (
                Number(refreshed.engagementMissedDays || 0) >= threshold &&
                !refreshed.engagementInactivityEscalatedAt
              ) {
                await models.students.updateOne(
                  {
                    _id: student._id,
                    engagementInactivityEscalatedAt: {
                      $exists: false,
                    },
                  },
                  {
                    $set: {
                      engagementInactivityEscalatedAt: currentTime,
                    },
                  },
                  {
                    session: transaction,
                  },
                );
                emitted =
                  (await notifyAssignedCro(
                    student._id,
                    {
                      type: 'engagement_inactivity_escalation',
                      title: 'Repeated study inactivity',
                      message: `${student.name || 'A student'} has missed study logs for ${refreshed.engagementMissedDays} consecutive days. Last activity: ${
                        student.lastActivityAt
                          ? new Date(student.lastActivityAt).toLocaleDateString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                            })
                          : 'none recorded'
                      }. ${settings.escalation || ''}`,
                    },
                    {
                      session: transaction,
                      eventKey: `${student._id}:study-inactivity:${dayKey}`,
                    },
                  )) || [];
              }
            }
          });
        } finally {
          await transaction.endSession();
        }
        for (const item of emitted)
          staffNotificationBus.emit(
            item.audience === 'admin' ? 'admin' : `cro:${item.croId}`,
            item,
          );
      }
      const followUpHours = Math.max(
        1,
        Math.min(168, Number(settings.parentStudyFollowUpHours) || 4),
      );
      const pendingFollowUps = await models.engagementDaily
        .find({
          studentId: student._id,
          parentNudgeAt: {
            $exists: false,
          },
          completedAt: {
            $exists: false,
          },
          studentNudgeAt: {
            $type: 'date',
          },
        })
        .sort({
          studentNudgeAt: 1,
        })
        .limit(30)
        .exec();
      for (const pending of pendingFollowUps) {
        const sentStudentNudge = await models.notifications.findOne(
          {
            studentId: student._id,
            action: 'study-log-student',
            'variables.dayKey': pending.dayKey,
            status: 'delivered',
          },
          {
            sort: {
              deliveredAt: 1,
            },
          },
        );
        if (
          !sentStudentNudge?.deliveredAt ||
          new Date(sentStudentNudge.deliveredAt).getTime() + followUpHours * 3600000 >
            currentTime.getTime()
        )
          continue;
        const pendingRange = istDayRange(pending.dayKey);
        const followUpLog = await models.studyLogs.findOne({
          studentId: student._id,
          createdAt: {
            $gte: pendingRange.start,
            $lt: new Date(pendingRange.end),
          },
        });
        if (followUpLog) {
          await models.engagementDaily.updateOne(
            {
              _id: pending._id,
            },
            {
              $set: {
                completedAt: followUpLog.createdAt,
                updatedAt: now(),
              },
            },
          );
          continue;
        }
        const tx = client.startSession();
        try {
          await tx.withTransaction(async () => {
            const claimed = await models.engagementDaily.updateOne(
              {
                _id: pending._id,
                parentNudgeAt: {
                  $exists: false,
                },
                completedAt: {
                  $exists: false,
                },
              },
              {
                $set: {
                  parentNudgeAt: currentTime,
                  updatedAt: now(),
                },
              },
              {
                session: tx,
              },
            );
            if (claimed.modifiedCount)
              await queueStudyNudge(student, pending.dayKey, 'parent', tx, currentTime);
          });
        } finally {
          await tx.endSession();
        }
      }
    }
  }
  async function queueSessionNotice(sessionRecord, student, status, transaction, scheduledAt) {
    const at = new Date(sessionRecord.startsAt),
      sessionTime = at.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    const targets = [
      ...(isIndianPhone(student.studentPhone)
        ? [
            {
              who: 'student',
              name: student.name || 'Student',
              phone: normalizePhone(student.studentPhone),
              email: '',
            },
          ]
        : []),
      {
        who: 'parent',
        name: student.parentName || 'Parent',
        phone: normalizePhone(student.parentPhone),
        email: normalizeEmail(student.parentEmail),
      },
    ];
    const variablesFor = (target) => ({
      studentName: student.name || 'Student',
      recipientName: target.name,
      sessionStatus: status,
      sessionTitle: sessionRecord.title,
      mentorName: sessionRecord.mentorName || 'your mentor',
      sessionTime,
    });
    for (const target of targets) {
      const channelsToUse = [
        ...(isIndianPhone(target.phone) ? ['sms', 'whatsapp'] : []),
        ...(isEmail(target.email) ? ['email'] : []),
      ];
      for (const channel of channelsToUse)
        await queueNotification(
          models,
          {
            studentId: student._id,
            action: `mentor-session-${status}`,
            template: target.who === 'student' ? 'student-mentor-session-reminder' : 'mentor-session-reminder',
            variables: variablesFor(target),
            dedupeKey: `mentor-session:${sessionRecord._id}:${status}:${target.who}:${channel}`,
            channel,
            recipient: {
              name: target.name,
              address: channel === 'email' ? target.email : target.phone,
            },
            subject: `${status === 'missed' ? 'Missed' : 'Upcoming'} session: ${sessionRecord.title}`,
            body: target.who === 'student'
              ? `Your session ${sessionRecord.title} with ${sessionRecord.mentorName || 'your mentor'} is ${status}. Session time: ${sessionTime}.`
              : `${student.name || 'Student'} has a ${status} session: ${sessionRecord.title} with ${sessionRecord.mentorName || 'your mentor'} at ${sessionTime}.`,
            scheduledAt,
          },
          transaction,
        );
    }
  }
  async function scheduleMentorSessions() {
    // Upcoming and missed session alerts are keyed to session/status to stay idempotent across scheduler restarts.
    const settings = await getSettings(models),
      currentTime = automationNow(settings),
      configuredThreshold = Number(settings.sessionReminderHours),
      threshold = Math.max(
        0,
        Math.min(168, Number.isFinite(configuredThreshold) ? configuredThreshold : 24),
      );
    const records = await models.mentorSessions
      .find({
        status: 'scheduled',
        startsAt: {
          $lte: new Date(currentTime.getTime() + threshold * 3600000),
        },
      })
      .sort({
        startsAt: 1,
      })
      .limit(500)
      .exec();
    for (const item of records) {
      const student = await models.students.findOne({
        _id: item.studentId,
      });
      if (!student || student.engagementAutomationPaused || student.automationPaused) continue;
      if (new Date(item.startsAt) <= currentTime) {
        const tx = client.startSession();
        let emitted = [];
        try {
          await tx.withTransaction(async () => {
            const changed = await models.mentorSessions.updateOne(
              {
                _id: item._id,
                status: 'scheduled',
              },
              {
                $set: {
                  status: 'missed',
                  missedAt: currentTime,
                  updatedAt: now(),
                },
              },
              {
                session: tx,
              },
            );
            if (!changed.modifiedCount) return;
            await queueSessionNotice(
              {
                ...item,
                status: 'missed',
              },
              student,
              'missed',
              tx,
              currentTime,
            );
            emitted =
              (await notifyAssignedCro(
                student._id,
                {
                  type: 'mentor_session_missed',
                  title: 'Mentor session missed',
                  message: `${student.name || 'A student'} missed “${item.title}” with ${item.mentorName || 'their mentor'} scheduled for ${new Date(
                    item.startsAt,
                  ).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}.`,
                },
                {
                  session: tx,
                  eventKey: `${item._id}:missed`,
                },
              )) || [];
          });
        } finally {
          await tx.endSession();
        }
        for (const notification of emitted)
          staffNotificationBus.emit(
            notification.audience === 'admin' ? 'admin' : `cro:${notification.croId}`,
            notification,
          );
      } else if (
        !item.reminderSentAt &&
        new Date(item.startsAt).getTime() - currentTime.getTime() <= threshold * 3600000
      ) {
        const tx = client.startSession();
        let emitted = [];
        try {
          await tx.withTransaction(async () => {
            const changed = await models.mentorSessions.updateOne(
              {
                _id: item._id,
                status: 'scheduled',
                reminderSentAt: {
                  $exists: false,
                },
              },
              {
                $set: {
                  reminderSentAt: currentTime,
                  updatedAt: now(),
                },
              },
              {
                session: tx,
              },
            );
            if (!changed.modifiedCount) return;
            await queueSessionNotice(item, student, 'upcoming', tx, currentTime);
            emitted =
              (await notifyAssignedCro(
                student._id,
                {
                  type: 'mentor_session_pending',
                  title: 'Upcoming mentor session',
                  message: `${student.name || 'A student'} has “${item.title}” with ${item.mentorName || 'their mentor'} at ${new Date(
                    item.startsAt,
                  ).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}.`,
                },
                {
                  session: tx,
                  eventKey: `${item._id}:upcoming`,
                },
              )) || [];
          });
        } finally {
          await tx.endSession();
        }
        for (const notification of emitted)
          staffNotificationBus.emit(
            notification.audience === 'admin' ? 'admin' : `cro:${notification.croId}`,
            notification,
          );
      }
    }
  }
  return {
    scheduleParentReminders,
    scheduleAppInstallReminders,
    scheduleEngagementNudges,
    scheduleMentorSessions,
    istDayKey,
  };
}
