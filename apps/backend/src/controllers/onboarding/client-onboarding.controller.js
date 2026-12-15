/**
 * Client Onboarding Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

import { studentPhoneInUse } from '../../services/students/student-phone.service.js';

export function createOnboardingController(dependencies) {
  // Secure-link handlers advance one onboarding stage at a time and reject expired or already-completed links.
  const {
    asyncRoute,
    automationNow,
    client,
    clientBaseUrl,
    enqueueOtp,
    getSettings,
    hash,
    isEmail,
    isIndianPhone,
    makeOtp,
    makeToken,
    models,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro,
    notifyQueueFailure,
    now,
    processQueue,
    queueNotification,
    randomUUID,
    validToken,
  } = dependencies;
  // Verification belongs to the browser that entered the OTP, not to everyone
  // holding the same onboarding URL. Grants are short lived and link scoped.
  const hasOnboardingGrant = async (req, token) => {
    const raw = req.get?.('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!raw) return false;
    return Boolean(
      await models.sessions.findOne({
        tokenHash: hash(raw),
        role: 'parent-onboarding',
        onboardingTokenId: token._id,
        expiresAt: { $gt: now() },
      }),
    );
  };
  const getOnboardingBytoken = asyncRoute(async (req, res) => {
    // Opaque links are looked up by digest and expiry, then all later actions
    // derive the recipient from this record rather than trusting browser fields.
    const token = await models.onboardingTokens.findOne({
      tokenHash: hash(req.params.token),
      status: {
        $in: ['active', 'completed'],
      },
      expiresAt: {
        $gt: now(),
      },
    });
    if (!token)
      return res.status(410).json({
        error: 'This onboarding link is invalid or expired.',
      });
    const student = await models.students.findOne({
      _id: token.studentId,
    });
    if (!student)
      return res.status(404).json({
        error: 'Onboarding record not found.',
      });
    res.json({
      flow: token.flow,
      verified: Boolean(token.verifiedAt && (await hasOnboardingGrant(req, token))),
      stage: student.stage,
      parent: {
        name: student.parentName,
        email: student.parentEmail,
        phone: student.parentPhone,
      },
      student: {
        name: student.name === 'New student' ? '' : student.name,
        grade: student.grade || '',
        phone: student.studentPhone || '',
      },
    });
  });
  const postOnboardingBytokenOtpRequest = asyncRoute(async (req, res) => {
    const token = await validToken(req.params.token, 'parent');
    if (!token)
      return res.status(410).json({
        error: 'This onboarding link is invalid or expired.',
      });
    const student = await models.students.findOne({
      _id: token.studentId,
      stage: { $in: ['Parent onboarding', 'Student details'] },
    });
    if (!student)
      return res.status(409).json({
        error: 'This parent onboarding has already been completed.',
      });
    // An onboarding URL alone is not proof of eligibility: parent verification
    // is allowed only for a successful payment or an Admin-authorized trial.
    const payment = await models.payments.findOne({
      _id: student.paymentId,
      status: {
        $in: ['captured', 'trial'],
      },
    });
    if (!payment)
      return res.status(403).json({
        error: 'A successful payment or authorized trial is required.',
      });
    if (!isIndianPhone(student.parentPhone))
      return res.status(409).json({
        error: 'No valid parent mobile number is associated with this payment.',
      });
    const challenges = models.otpChallenges;
    // Bound OTP sends per secure link to prevent repeated requests from
    // spamming the mock inbox or being used as an unbounded code generator.
    const recent = await challenges.countDocuments({
      tokenId: token._id,
      createdAt: {
        $gte: new Date(Date.now() - 10 * 60000),
      },
    });
    if (recent >= 5)
      return res.status(429).json({
        error: 'Too many codes requested. Please wait a few minutes.',
      });
    const active = await challenges.findOne(
      {
        tokenId: token._id,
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
    if (!active || Date.now() - active.createdAt.getTime() > 60000) {
      const code = makeOtp(),
        challengeId = randomUUID();
      await challenges.insertOne({
        _id: challengeId,
        tokenId: token._id,
        studentId: student._id,
        phone: student.parentPhone,
        flow: 'parent',
        codeHash: hash(code),
        attempts: 0,
        createdAt: now(),
        expiresAt: new Date(Date.now() + 5 * 60000),
        consumedAt: null,
      });
      await enqueueOtp(models, {
        student,
        phone: student.parentPhone,
        code,
        challengeId,
      });
      processQueue(models, {
        onFailed: notifyQueueFailure,
      }).catch((error) => console.error('Notification worker:', error.message));
    }
    res.status(202).json({
      ok: true,
      phone: student.parentPhone,
      message: 'Verification codes have been sent to your SMS and WhatsApp inboxes.',
    });
  });
  const postOnboardingBytokenOtpVerify = asyncRoute(async (req, res) => {
    const token = await validToken(req.params.token, 'parent');
    if (!token)
      return res.status(410).json({
        error: 'This onboarding link is invalid or expired.',
      });
    const code = String(req.body?.code || '');
    if (!/^\d{6}$/.test(code))
      return res.status(400).json({
        error: 'Enter the six-digit verification code.',
      });
    const challenge = await models.otpChallenges.findOne(
      {
        tokenId: token._id,
        flow: 'parent',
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
    await models.onboardingTokens.updateOne(
      {
        _id: token._id,
        status: 'active',
      },
      {
        $set: {
          verifiedAt: now(),
          verifiedPhone: challenge.phone,
        },
      },
    );
    const onboardingSessionToken = makeToken();
    await models.sessions.insertOne({
      _id: randomUUID(),
      role: 'parent-onboarding',
      onboardingTokenId: token._id,
      tokenHash: hash(onboardingSessionToken),
      createdAt: now(),
      expiresAt: new Date(Date.now() + 30 * 60000),
    });
    res.json({ ok: true, onboardingSessionToken });
  });
  const postOnboardingLinkRequest = asyncRoute(async (req, res) => {
    const raw = String(req.body?.token || '');
    const token =
      raw.length >= 32
        ? await models.onboardingTokens.findOne({
            tokenHash: hash(raw),
            flow: 'parent',
          })
        : null;
    if (!token)
      return res.status(404).json({
        error: 'We could not match this link to a family. Please contact Alcovia support.',
      });
    if (token.status === 'active' && token.expiresAt > now())
      return res.status(409).json({
        error: 'This link is still valid. Open the original link to continue.',
      });
    const student = await models.students.findOne({
      _id: token.studentId,
    });
    if (!student || student.stage !== 'Parent onboarding')
      return res.status(409).json({
        error: 'This onboarding is already complete or no longer pending.',
      });
    const newerLink = await models.onboardingTokens.findOne({
      studentId: token.studentId,
      flow: 'parent',
      status: 'active',
      expiresAt: { $gt: now() },
    });
    if (newerLink)
      return res.status(409).json({
        error: 'A newer onboarding link is already available. Please use the latest link.',
      });
    const request = {
      _id: randomUUID(),
      studentId: student._id,
      parentName: student.parentName,
      parentEmail: student.parentEmail,
      parentPhone: student.parentPhone,
      status: 'pending',
      createdAt: now(),
    };
    try {
      await models.linkRequests.insertOne(request);
      await notifyAssignedCro(student._id, {
        type: 'link_requested',
        title: 'Parent requested a new link',
        message: `${student.parentName || 'A parent'} requested a fresh onboarding link for ${student.name || 'their student'}.`,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    res.status(202).json({
      ok: true,
      message: 'Your request is waiting for the Alcovia team to send a new secure link.',
    });
  });
  const postOnboardingBytokenParent = asyncRoute(async (req, res) => {
    const token = await validToken(req.params.token, 'parent');
    if (!token)
      return res.status(410).json({
        error: 'This onboarding link is invalid or expired.',
      });
    if (!token.verifiedAt || !(await hasOnboardingGrant(req, token)))
      return res.status(403).json({
        error: 'Verify the payment mobile number before continuing.',
      });
    const name = String(req.body?.name || '').trim(),
      email = normalizeEmail(req.body?.email),
      relationship = String(req.body?.relationship || '').trim();
    if (
      !name ||
      !isEmail(email) ||
      !['Mother', 'Father', 'Guardian', 'Other'].includes(relationship)
    )
      return res.status(400).json({
        error: 'Enter the required parent information.',
      });
    const result = await models.students.updateOne(
      {
        _id: token.studentId,
        parentSubmittedAt: null,
      },
      {
        $set: {
          parentName: name,
          parentEmail: email,
          relationship,
          stage: 'Student details',
          stageEnteredAt: now(),
          parentSubmittedAt: now(),
          updatedAt: now(),
        },
      },
    );
    if (!result.matchedCount)
      return res.status(409).json({
        error: 'Parent information has already been submitted.',
      });
    await notifyAssignedCro(token.studentId, {
      type: 'parent_onboarding_complete',
      title: 'Parent onboarding completed',
      message: `${name} completed parent onboarding.`,
    });
    res.json({
      ok: true,
      stage: 'Student details',
    });
  });
  const postOnboardingBytokenStudent = asyncRoute(async (req, res) => {
    const token = await validToken(req.params.token, 'parent');
    if (!token)
      return res.status(410).json({
        error: 'This onboarding link is invalid or expired.',
      });
    if (!token.verifiedAt || !(await hasOnboardingGrant(req, token)))
      return res.status(403).json({
        error: 'Verify the payment mobile number before continuing.',
      });
    const name = String(req.body?.name || '').trim(),
      grade = String(req.body?.grade || '').trim();
    const studentPhone = req.body?.phone ? normalizePhone(req.body.phone) : '';
    if (!name || !grade || req.body?.consent !== true || !isIndianPhone(studentPhone))
      return res.status(400).json({
        error:
          'Enter the student name, grade and a valid Indian mobile number, and accept the parent/guardian consent.',
      });
    const student = await models.students.findOne({
      _id: token.studentId,
    });
    if (!student || student.parentSubmittedAt == null)
      return res.status(409).json({
        error: 'Complete the parent information first.',
      });
    if (await studentPhoneInUse(models, studentPhone, student._id, student.parentPhone))
      return res
        .status(409)
        .json({
          error:
            'This mobile number is already linked to another account. Enter a different student mobile number.',
        });
    const installStartedAt = automationNow && getSettings
      ? automationNow(await getSettings(models))
      : now();
    const parentSessionToken = makeToken();
    const parentSessionExpiresAt = new Date(Date.now() + 30 * 86400000);
    const recipients = [
      {
        label: 'parent',
        name: student.parentName,
        phone: student.parentPhone,
        email: student.parentEmail,
      },
    ];
    if (studentPhone)
      recipients.push({
        label: 'student',
        name,
        phone: studentPhone,
      });
    const onboardingSession = client.startSession();
    let submitted = false;
    try {
      await onboardingSession.withTransaction(async () => {
        submitted = false;
        const result = await models.students.updateOne(
          {
            _id: token.studentId,
            stage: 'Student details',
            firstLoginAt: null,
          },
          {
            $set: {
              name,
              grade,
              studentPhone,
              stage: 'App install',
              stageEnteredAt: installStartedAt,
              appInstallStartedAt: installStartedAt,
              appReminderCount: 0,
              updatedAt: now(),
            },
          },
          {
            session: onboardingSession,
          },
        );
        if (!result.matchedCount) return;
        submitted = true;
        await models.onboardingTokens.updateOne(
          {
            _id: token._id,
            status: 'active',
          },
          {
            $set: {
              status: 'completed',
              completedAt: now(),
            },
          },
          {
            session: onboardingSession,
          },
        );
        await models.sessions.insertOne(
          {
            _id: randomUUID(),
            role: 'parent',
            studentId: student._id,
            parentPhone: student.parentPhone,
            tokenHash: hash(parentSessionToken),
            createdAt: now(),
            expiresAt: parentSessionExpiresAt,
          },
          { session: onboardingSession },
        );
        for (const recipient of recipients) {
          const suffix = `${token.studentId}:${recipient.label}`;
          const accessToken = makeToken();
          const accessPhone = normalizePhone(recipient.phone);
          const accessUrl = new URL('/app-access/', clientBaseUrl(req));
          accessUrl.searchParams.set('token', accessToken);
          const appLink = accessUrl.toString();
          await models.appAccessTokens.insertOne(
            {
              _id: randomUUID(),
              tokenHash: hash(accessToken),
              studentId: token.studentId,
              role: recipient.label,
              phone: accessPhone,
              createdAt: now(),
              expiresAt: new Date(Date.now() + 90 * 86400000),
            },
            { session: onboardingSession },
          );
          const channelsToSend = recipient.email
            ? ['email', 'sms', 'whatsapp']
            : ['sms', 'whatsapp'];
          for (const channel of channelsToSend)
            await queueNotification(
              models,
              {
                studentId: token.studentId,
                action: 'app-download',
                respectQuietHours: false,
                template: recipient.label === 'student' ? 'student-app-download' : 'app-download',
                channel,
                variables: {
                  parentName: student.parentName,
                  studentName: name,
                  link: appLink,
                },
                dedupeKey: `app-download:${suffix}:${channel}`,
                recipient: {
                  name: recipient.name,
                  address: channel === 'email' ? recipient.email : recipient.phone,
                },
                subject: 'Download the Alcovia app',
                body: recipient.label === 'student'
                  ? `Hi ${recipient.name}, your Alcovia profile is ready. Open the app or continue on the web: ${appLink}`
                  : `Hi ${recipient.name}, ${name}'s Alcovia profile is ready. Download the app: ${appLink}`,
                actionUrl: appLink,
                guard: 'app-not-installed',
                fallback: (
                  channel === 'email' ? isIndianPhone(recipient.phone) : isEmail(recipient.email)
                )
                  ? {
                      channel: channel === 'email' ? 'sms' : 'email',
                      notification: {
                        template: recipient.label === 'student' ? 'student-app-download' : 'app-download',
                        recipient: {
                          name: recipient.name,
                          address:
                            channel === 'email' ? recipient.phone : normalizeEmail(recipient.email),
                        },
                        subject: 'Download the Alcovia app',
                        body: recipient.label === 'student'
                          ? `Hi ${recipient.name}, your Alcovia profile is ready. Open the app or continue on the web: ${appLink}`
                          : `Hi ${recipient.name}, ${name}'s Alcovia profile is ready. Download the app: ${appLink}`,
                        actionUrl: appLink,
                        guard: 'app-not-installed',
                      },
                    }
                  : null,
              },
              onboardingSession,
            );
        }
        await notifyAssignedCro(
          token.studentId,
          {
            type: 'student_profile_complete',
            title: 'Student profile completed',
            message: `${name}'s profile is ready and app download instructions have been queued for the family.`,
          },
          {
            session: onboardingSession,
            eventKey: `${student._id}:student-profile-complete`,
          },
        );
      });
    } finally {
      await onboardingSession.endSession();
    }
    if (!submitted)
      return res.status(409).json({
        error: 'Student details have already been submitted.',
      });
    processQueue(models, {
      onFailed: notifyQueueFailure,
    }).catch((error) => console.error('Notification worker:', error.message));
    res.json({
      ok: true,
      stage: 'App install',
      parentSessionToken,
      parentSessionExpiresAt,
    });
  });
  return {
    getOnboardingBytoken,
    postOnboardingBytokenOtpRequest,
    postOnboardingBytokenOtpVerify,
    postOnboardingLinkRequest,
    postOnboardingBytokenParent,
    postOnboardingBytokenStudent,
  };
}
