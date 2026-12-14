/**
 * Students Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createStudentController(dependencies) {
  // Student endpoints persist first-login answers, app setup, study activity, and the student dashboard.
  const {
    asyncRoute,
    automationNow,
    currentQuestion,
    defaultQuestionFlow,
    getSettings,
    istDayKey,
    models,
    now,
    publicStudent,
    randomUUID,
  } = dependencies;
  const getStudentMe = asyncRoute(async (req, res) => {
    const student = await models.students.findOne({
      _id: req.studentId,
    });
    if (!student)
      return res.status(404).json({
        error: 'Student account not found.',
      });
    res.json(publicStudent(student));
  });
  const getStudentQuestionFlow = asyncRoute(async (req, res) => {
    const [saved, studentRecord] = await Promise.all([
      models.questionFlows.findOne({
        _id: 'student-onboarding',
      }),
      models.students.findOne({
        _id: req.studentId,
      }),
    ]);
    if (!studentRecord)
      return res.status(404).json({
        error: 'Student account not found.',
      });
    // Pin each learner to the published version they first open. Publishing a
    // new graph should affect new onboarding sessions, not strand students in
    // the middle of an older graph.
    const flow =
      studentRecord.onboardingFlowSnapshot || saved?.publishedFlow || defaultQuestionFlow;
    if (!studentRecord.onboardingFlowSnapshot) {
      await models.students.updateOne(
        { _id: studentRecord._id, onboardingFlowSnapshot: { $exists: false } },
        { $set: { onboardingFlowSnapshot: flow, onboardingFlowVersion: flow.version || 1 } },
      );
    }
    const student = studentRecord.onboardingFlowSnapshot
        ? studentRecord
        : { ...studentRecord, onboardingFlowSnapshot: flow },
      answers = student.onboardingAnswers || {};
    const question = currentQuestion(flow, answers);
    res.json({
      flow: {
        id: flow.id,
        name: flow.name,
        version: student.onboardingFlowVersion || flow.version || 1,
      },
      question,
      answers,
      completed: !question,
    });
  });
  const postStudentQuestionFlowAnswer = asyncRoute(async (req, res) => {
    const [saved, student] = await Promise.all([
      models.questionFlows.findOne({
        _id: 'student-onboarding',
      }),
      models.students.findOne({
        _id: req.studentId,
      }),
    ]);
    if (!student)
      return res.status(404).json({
        error: 'Student account not found.',
      });
    const flow = student.onboardingFlowSnapshot || saved?.publishedFlow || defaultQuestionFlow,
      answers = student.onboardingAnswers || {};
    const question = currentQuestion(flow, answers);
    if (!question || req.body?.nodeId !== question.id)
      return res.status(409).json({
        error:
          'This question is not the next question for your answers. Reload your onboarding flow.',
      });
    let answer = req.body?.answer;
    if (question.type === 'message') {
      if (answer !== true)
        return res.status(400).json({
          error: 'Continue to the next onboarding step.',
        });
      answer = true;
    } else if (answer == null || answer === '') {
      if (question.required !== false || !question.skipNodeId)
        return res.status(400).json({
          error: 'Choose an answer for this question.',
        });
      answer = null;
    } else if (question.answerType === 'multi') {
      if (!Array.isArray(answer))
        return res.status(400).json({
          error: 'Choose one or more answers.',
        });
      answer = [...new Set(answer.map((value) => String(value)))];
      if (
        !answer.length ||
        answer.some((value) => !question.options.some((option) => option.value === value))
      )
        return res.status(400).json({
          error: 'Choose valid answers for this question.',
        });
    } else {
      answer = String(answer ?? '');
      if (!question.options.some((option) => option.value === answer))
        return res.status(400).json({
          error: 'Choose a valid answer for this question.',
        });
    }
    const answerLabels =
      question.type === 'message'
        ? ['Continue']
        : answer == null
          ? ['Skipped']
          : (Array.isArray(answer) ? answer : [answer]).map(
              (value) => question.options.find((option) => option.value === value)?.label || value,
            );
    const answeredAt = now();
    const response = {
      nodeId: question.id,
      questionId: question.questionId || question.id,
      key: question.key || '',
      title: question.title,
      description: question.description || '',
      type: question.type,
      answer,
      answerLabels,
      flowVersion: student.onboardingFlowVersion || flow.version || 1,
      answeredAt,
    };
    const updates = {
      [`onboardingAnswers.${question.id}`]: answer,
      onboardingFlowSnapshot: flow,
      onboardingFlowVersion: student.onboardingFlowVersion || flow.version || 1,
      updatedAt: answeredAt,
    };
    if (question.key === 'examPreparation') {
      updates.examPreparation = answer === 'Yes';
      if (answer === 'No') updates.exam = '';
    }
    if (question.key === 'exam') updates.exam = answer;
    if (question.key === 'interests') updates.interests = answer;
    const nextAnswers = {
        ...answers,
        [question.id]: answer,
      },
      nextQuestion = currentQuestion(flow, nextAnswers);
    if (!nextQuestion) updates.setupCompletedAt = answeredAt;
    const savedAnswer = await models.students.updateOne(
      {
        _id: student._id,
        [`onboardingAnswers.${question.id}`]: {
          $exists: false,
        },
      },
      {
        $set: updates,
        $push: { onboardingResponses: response },
      },
    );
    if (!savedAnswer.matchedCount)
      return res.status(409).json({
        error: 'This answer was already saved. Reload your onboarding flow.',
      });
    res.json({
      question: nextQuestion,
      answers: nextAnswers,
      completed: !nextQuestion,
    });
  });
  const patchStudentSetup = asyncRoute(async (req, res) => {
    res.status(410).json({
      error: 'This setup endpoint has been replaced by the active branching question flow.',
    });
  });
  const getStudentDashboard = asyncRoute(async (req, res) => {
    const [student, logs] = await Promise.all([
      models.students.findOne({
        _id: req.studentId,
      }),
      models.studyLogs
        .find({
          studentId: req.studentId,
        })
        .sort({
          createdAt: -1,
        })
        .limit(30)
        .exec(),
    ]);
    res.json({
      student: publicStudent(student),
      logs,
    });
  });
  const getStudentSessions = asyncRoute(async (req, res) => {
    const sessions = await models.mentorSessions
      .find({
        studentId: req.studentId,
        status: {
          $in: ['scheduled', 'missed'],
        },
      })
      .sort({
        startsAt: 1,
      })
      .limit(50)
      .exec();
    res.json(sessions);
  });
  const postStudentLogs = asyncRoute(async (req, res) => {
    const subject = String(req.body?.subject || '').trim(),
      activity = String(req.body?.activity || '').trim(),
      minutes = Number(req.body?.minutes);
    if (!subject || !activity || !Number.isFinite(minutes) || minutes < 1 || minutes > 1440)
      return res.status(400).json({
        error: 'Enter a subject, activity, and valid time spent.',
      });
    const eventTime = automationNow(await getSettings(models));
    const log = {
      _id: randomUUID(),
      studentId: req.studentId,
      subject,
      activity,
      minutes,
      createdAt: eventTime,
    };
    await models.studyLogs.insertOne(log);
    await models.students.updateOne(
      {
        _id: req.studentId,
      },
      {
        $set: {
          lastActivityAt: log.createdAt,
          updatedAt: eventTime,
        },
      },
    );
    const dayKey = istDayKey(log.createdAt),
      trackingId = `${req.studentId}:${dayKey}`;
    await models.engagementDaily.updateOne(
      {
        _id: trackingId,
      },
      {
        $setOnInsert: {
          _id: trackingId,
          studentId: req.studentId,
          dayKey,
          createdAt: log.createdAt,
        },
        $set: {
          completedAt: log.createdAt,
          updatedAt: eventTime,
        },
      },
      {
        upsert: true,
      },
    );
    await models.students.updateOne(
      {
        _id: req.studentId,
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
        studentId: req.studentId,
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
    res.status(201).json(log);
  });
  return {
    getStudentMe,
    getStudentQuestionFlow,
    postStudentQuestionFlowAnswer,
    patchStudentSetup,
    getStudentDashboard,
    getStudentSessions,
    postStudentLogs,
  };
}
