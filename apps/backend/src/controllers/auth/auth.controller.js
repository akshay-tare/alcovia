/**
 * Auth Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAuthController(dependencies) {
  // Staff auth distinguishes environment-backed Admin credentials from invite-based CRO accounts.
  const {
    asyncRoute,
    hash,
    isEmail,
    makeOtp,
    makeToken,
    models,
    normalizeEmail,
    notifyQueueFailure,
    now,
    processQueue,
    queueNotification,
    randomUUID,
    secureEqual,
  } = dependencies;
  const postAdminAuthLogin = asyncRoute(async (req, res) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD)
      return res.status(503).json({
        error: 'Admin credentials are not configured in the local environment.',
      });
    if (
      !secureEqual(username, process.env.ADMIN_USERNAME) ||
      !secureEqual(password, process.env.ADMIN_PASSWORD)
    )
      return res.status(401).json({
        error: 'Username or password is incorrect.',
      });
    const token = makeToken();
    const expiresAt = new Date(Date.now() + 30 * 86400000);
    const name = process.env.ADMIN_NAME || 'Admin';
    await models.sessions.insertOne({
      _id: randomUUID(),
      role: 'admin',
      name,
      tokenHash: hash(token),
      createdAt: now(),
      expiresAt,
    });
    res.json({
      token,
      expiresAt,
      role: 'admin',
      name,
    });
  });
  const postCroAuthOtpRequest = asyncRoute(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isEmail(email))
      return res.status(400).json({
        error: 'Enter a valid email address.',
      });
    const cro = await models.croUsers.findOne({
      email,
      status: 'Active',
    });
    if (!cro)
      return res.status(202).json({
        ok: true,
        message: 'If this is an active CRO email, a code will arrive in the mock email inbox.',
      });
    const recent = await models.otpChallenges.countDocuments({
      flow: 'cro',
      email,
      createdAt: {
        $gte: new Date(Date.now() - 10 * 60000),
      },
    });
    if (recent >= 5)
      return res.status(429).json({
        error: 'Too many codes requested. Please wait a few minutes.',
      });
    const code = makeOtp();
    const challengeId = randomUUID();
    await models.otpChallenges.insertOne({
      _id: challengeId,
      flow: 'cro',
      email,
      croId: cro._id,
      codeHash: hash(code),
      attempts: 0,
      consumedAt: null,
      createdAt: now(),
      expiresAt: new Date(Date.now() + 5 * 60000),
    });
    await queueNotification(models, {
      action: 'cro-login-otp',
      template: 'cro-login-otp',
      channel: 'email',
      dedupeKey: `cro-login:${challengeId}`,
      recipient: {
        name: cro.name,
        address: email,
      },
      subject: 'Your Alcovia admin sign-in code',
      variables: {
        code,
      },
      body: `Your Alcovia sign-in code is ${code}. It expires in 5 minutes.`,
    });
    processQueue(models, {
      onFailed: notifyQueueFailure,
    }).catch((error) => console.error('Notification worker:', error.message));
    res.status(202).json({
      ok: true,
      message: 'A sign-in code was sent to the mock email inbox.',
    });
  });
  const postCroAuthOtpVerify = asyncRoute(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const code = String(req.body?.code || '');
    if (!isEmail(email) || !/^\d{6}$/.test(code))
      return res.status(400).json({
        error: 'Enter the email and six-digit code.',
      });
    const challenge = await models.otpChallenges.findOne(
      {
        flow: 'cro',
        email,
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
        error: 'The sign-in code is invalid or expired.',
      });
    if (challenge.attempts >= 5)
      return res.status(429).json({
        error: 'Too many incorrect codes. Request a new code.',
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
        error: 'The sign-in code is invalid or expired.',
      });
    }
    const cro = await models.croUsers.findOne({
      _id: challenge.croId,
      status: 'Active',
    });
    if (!cro)
      return res.status(403).json({
        error: 'This CRO account is not active.',
      });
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
    const token = makeToken();
    const expiresAt = new Date(Date.now() + 30 * 86400000);
    await models.sessions.insertOne({
      _id: randomUUID(),
      role: 'cro',
      croId: cro._id,
      name: cro.name,
      email: cro.email,
      tokenHash: hash(token),
      createdAt: now(),
      expiresAt,
    });
    res.json({
      token,
      expiresAt,
      role: 'cro',
      name: cro.name,
      email: cro.email,
      croId: cro._id,
    });
  });
  return {
    postAdminAuthLogin,
    postCroAuthOtpRequest,
    postCroAuthOtpVerify,
  };
}
