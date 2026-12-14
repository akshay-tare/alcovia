/**
 * Admin Onboarding Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

import {
  recordContactIssue,
  resolveContactIssue,
} from '../../services/contacts/contact-issues.service.js';

export function createAdminOnboardingController(dependencies) {
  // Inject services and models so the controller stays testable without starting Express or Mongo.
  const {
    asyncRoute,
    clientBaseUrl,
    createPaymentPipeline,
    isEmail,
    isIndianPhone,
    models,
    notifyQueueFailure,
    processQueue,
    randomUUID,
    sendParentOnboardingLink,
    now,
  } = dependencies;
  const postAdminStudentsTrial = asyncRoute(async (req, res) => {
    const { parent, studentName = '', cro = 'Unassigned', idempotencyKey } = req.body || {};
    // Trials use the same onboarding pipeline as captured payments, but retain
    // a separate idempotency namespace and are explicitly marked as Admin-created.
    if (!idempotencyKey || !/^[\w:.-]{8,160}$/.test(idempotencyKey))
      return res.status(400).json({
        error:
          'A valid idempotencyKey is required so a repeated trial request cannot create a duplicate.',
      });
    const invalidFields = [];
    if (!parent?.name?.trim()) invalidFields.push('name');
    if (!isEmail(parent?.email)) invalidFields.push('email');
    if (!isIndianPhone(parent?.phone)) invalidFields.push('phone');
    if (invalidFields.length) {
      await recordContactIssue(models, {
        source: 'trial',
        idempotencyKey,
        parent,
        invalidFields,
        reason: 'Trial setup contains invalid or missing parent contact details.',
        now,
      });
      return res.status(400).json({
        error: 'Enter the parent name, valid email, and Indian mobile number.',
      });
    }
    const result = await createPaymentPipeline({
      idempotencyKey: `trial:${idempotencyKey}`,
      status: 'trial',
      amount: 0,
      parent,
      studentName,
      cro,
      source: 'trial',
      clientUrl: clientBaseUrl(req),
    });
    await resolveContactIssue(models, 'trial', idempotencyKey, now);
    await processQueue(models, {
      onFailed: notifyQueueFailure,
    });
    res.status(result.duplicate ? 200 : 201).json({
      payment: result.payment,
      studentId: result.studentId,
      duplicate: result.duplicate,
    });
  });
  const patchAdminStudentAutomation = asyncRoute(async (req, res) => {
    if (typeof req.body?.paused !== 'boolean')
      return res.status(400).json({ error: 'Set paused to true or false.' });
    const studentId = req.params.studentId;
    const updatedAt = now();
    const studentResult = await models.students.updateOne(
      { _id: studentId },
      {
        $set: {
          automationPaused: req.body.paused,
          automationPausedAt: req.body.paused ? updatedAt : null,
          updatedAt,
        },
      },
    );
    if (!studentResult.matchedCount) return res.status(404).json({ error: 'Student not found.' });
    const automationActions = [
      'parent-onboarding',
      'parent-onboarding-reminder',
      'app-download',
      'app-install-reminder',
      'study-log-student',
      'study-log-parent',
      'mentor-session-upcoming',
      'mentor-session-missed',
    ];
    await models.notifications.updateMany(
      {
        studentId,
        action: { $in: automationActions },
        status: req.body.paused ? 'queued' : 'paused',
      },
      req.body.paused
        ? { $set: { status: 'paused', holdReason: 'Student automation paused', updatedAt } }
        : {
            $set: { status: 'queued', scheduledAt: updatedAt, updatedAt },
            $unset: { holdReason: '' },
          },
    );
    res.json({ ok: true, paused: req.body.paused });
  });
  const getAdminLinkRequests = asyncRoute(async (_req, res) =>
    res.json(
      await models.linkRequests
        .find()
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
    ),
  );
  const postAdminLinkRequestsByrequestIdSend = asyncRoute(async (req, res) => {
    const request = await models.linkRequests.findOne({
      _id: req.params.requestId,
      status: 'pending',
    });
    if (!request)
      return res.status(404).json({
        error: 'Pending link request not found.',
      });
    const student = await models.students.findOne({
      _id: request.studentId,
      stage: 'Parent onboarding',
    });
    if (!student)
      return res.status(409).json({
        error: 'The student is no longer pending parent onboarding.',
      });
    await sendParentOnboardingLink(models, {
      studentId: student._id,
      parent: {
        name: student.parentName,
        email: student.parentEmail,
        phone: student.parentPhone,
      },
      studentName: student.name,
      dedupePrefix: `link-request:${request._id}`,
      clientUrl: clientBaseUrl(req),
    });
    await models.linkRequests.updateOne(
      {
        _id: request._id,
        status: 'pending',
      },
      {
        $set: {
          status: 'sent',
          sentAt: now(),
          sentBy: String(req.body?.sentBy || 'Admin'),
        },
      },
    );
    processQueue(models, {
      onFailed: notifyQueueFailure,
    }).catch((error) => console.error('Notification worker:', error.message));
    res.json({
      ok: true,
    });
  });
  const postAdminStudentsBystudentIdResend = asyncRoute(async (req, res) => {
    const student = await models.students.findOne({
      _id: req.params.studentId,
      stage: 'Parent onboarding',
      source: {
        $in: ['payment', 'trial'],
      },
    });
    if (!student)
      return res.status(404).json({
        error: 'Student not found.',
      });
    await sendParentOnboardingLink(models, {
      studentId: student._id,
      parent: {
        name: student.parentName,
        email: student.parentEmail,
        phone: student.parentPhone,
      },
      studentName: student.name,
      dedupePrefix: `manual-resend:${randomUUID()}`,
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
    postAdminStudentsTrial,
    patchAdminStudentAutomation,
    getAdminLinkRequests,
    postAdminLinkRequestsByrequestIdSend,
    postAdminStudentsBystudentIdResend,
  };
}
