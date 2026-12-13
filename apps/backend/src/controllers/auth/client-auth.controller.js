export function createClientAuthController(dependencies) {
  const {
    asyncRoute,
    enqueueOtp,
    hash,
    isIndianPhone,
    makeOtp,
    makeToken,
    models,
    normalizePhone,
    notifyAssignedCro,
    notifyQueueFailure,
    now,
    processQueue,
    publicStudent,
    randomUUID,
  } = dependencies;
  const postAuthOtpRequest = asyncRoute(async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    const role = req.body?.role === 'parent' ? 'parent' : 'student';
    if (!isIndianPhone(phone))
      return res.status(400).json({
        error: 'Enter a valid Indian mobile number.',
      });
    const student = await models.students.findOne({
        source: {
          $in: ['payment', 'trial'],
        },
        stage: {
          $in: ['App install', 'Active'],
        },
        [role === 'parent' ? 'parentPhone' : 'studentPhone']: phone,
      }, {
        sort: {
          updatedAt: -1,
        },
      },
    );
    if (!student)
      return res.status(404).json({
        error: `No ${role} account is available for this mobile number. Check the selected account type and number.`,
      });
    if (role === 'student' && !student.appInstalledAt)
      await models.students.updateOne(
        {
          _id: student._id,
          firstLoginAt: null,
        },
        {
          $set: {
            appInstalledAt: now(),
            updatedAt: now(),
          },
        },
      );
    const activeChallenges = models.otpChallenges;
    const recent = await activeChallenges.countDocuments({
      phone,
      createdAt: {
        $gte: new Date(Date.now() - 10 * 60000),
      },
      consumedAt: null,
    });
    if (recent >= 3)
      return res.status(429).json({
        error: 'Too many codes requested. Please wait a few minutes.',
      });
    const code = makeOtp(),
      challengeId = randomUUID();
    await activeChallenges.insertOne({
      _id: challengeId,
      studentId: student._id,
      role,
      phone,
      codeHash: hash(code),
      attempts: 0,
      createdAt: now(),
      expiresAt: new Date(Date.now() + 5 * 60000),
      consumedAt: null,
    });
    await enqueueOtp(models, {
      student,
      phone,
      code,
    });
    processQueue(models, {
      onFailed: notifyQueueFailure,
    }).catch((error) => console.error('Notification worker:', error.message));
    res.status(202).json({
      ok: true,
      message: 'If this number is registered, a verification code will arrive shortly.',
    });
  });
  const postAuthOtpVerify = asyncRoute(async (req, res) => {
    const phone = normalizePhone(req.body?.phone),
      code = String(req.body?.code || ''),
      role = req.body?.role === 'parent' ? 'parent' : 'student';
    if (!isIndianPhone(phone) || !/^\d{6}$/.test(code))
      return res.status(400).json({
        error: 'Enter the valid mobile number and six-digit code.',
      });
    const challenge = await models.otpChallenges.findOne(
      {
        phone,
        role,
        consumedAt: null,
        expiresAt: {
          $gt: now(),
        },
      },
      {
        sort: {
          createdAt: -1,
        },
      },
    );
    if (!challenge)
      return res.status(401).json({
        error: 'The verification code is invalid or expired.',
      });
    if (challenge.attempts >= 5)
      return res.status(429).json({
        error: 'Too many incorrect codes. Request another code.',
      });
    if (hash(code) !== challenge.codeHash) {
      await models.otpChallenges.updateOne(
        {
          _id: challenge._id,
        },
        {
          $inc: {
            attempts: 1,
          },
        },
      );
      return res.status(401).json({
        error: 'The verification code is invalid or expired.',
      });
    }
    await models.otpChallenges.updateOne(
      {
        _id: challenge._id,
        consumedAt: null,
      },
      {
        $set: {
          consumedAt: now(),
        },
      },
    );
    const student = await models.students.findOne({
      _id: challenge.studentId,
    });
    if (!student)
      return res.status(404).json({
        error: 'Student account not found.',
      });
    if (role === 'parent') {
      const sessionToken = makeToken(),
        expiresAt = new Date(Date.now() + 30 * 86400000);
      await models.sessions.insertOne({
        _id: randomUUID(),
        role: 'parent',
        studentId: student._id,
        tokenHash: hash(sessionToken),
        createdAt: now(),
        expiresAt,
      });
      return res.json({ token: sessionToken, expiresAt, role: 'parent' });
    }
    const loginAt = now();
    await models.students.updateOne(
      {
        _id: student._id,
      },
      {
        $set: {
          studentPhone: student.studentPhone || challenge.phone,
          firstLoginAt: student.firstLoginAt || loginAt,
          appInstalledAt: student.appInstalledAt || loginAt,
          stage: 'Active',
          stageEnteredAt: loginAt,
          updatedAt: loginAt,
        },
      },
    );
    if (!student.firstLoginAt)
      await notifyAssignedCro(student._id, {
        type: 'student_activated',
        title: 'Student is now active',
        message: `${student.name || 'Your student'} completed their first login.`,
      });
    const sessionToken = makeToken(),
      expiresAt = new Date(Date.now() + 30 * 86400000);
    await models.sessions.insertOne({
      _id: randomUUID(),
      role: 'student',
      studentId: student._id,
      tokenHash: hash(sessionToken),
      createdAt: now(),
      expiresAt,
    });
    await models.notifications.updateMany(
      {
        studentId: student._id,
        guard: 'first-login-not-complete',
        status: 'queued',
      },
      {
        $set: {
          status: 'skipped',
          skipReason: 'Student logged in',
          updatedAt: now(),
        },
      },
    );
    res.json({
      token: sessionToken,
      expiresAt,
      student: publicStudent(student),
    });
  });
  return {
    postAuthOtpRequest,
    postAuthOtpVerify,
  };
}
