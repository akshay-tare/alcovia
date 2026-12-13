export function createAdminOnboardingController(dependencies) {
  const {
    asyncRoute,
    clientBaseUrl,
    createPaymentPipeline,
    isEmail,
    isIndianPhone,
    models,
    notifyQueueFailure,
    now,
    processQueue,
    randomUUID,
    sendParentOnboardingLink,
  } = dependencies;
  const postAdminStudentsTrial = asyncRoute(async (req, res) => {
    const { parent, studentName = '', cro = 'Unassigned', idempotencyKey } = req.body || {};
    if (!idempotencyKey || !/^[\w:.-]{8,160}$/.test(idempotencyKey))
      return res.status(400).json({
        error:
          'A valid idempotencyKey is required so a repeated trial request cannot create a duplicate.',
      });
    if (!parent?.name?.trim() || !isEmail(parent.email) || !isIndianPhone(parent.phone))
      return res.status(400).json({
        error: 'Enter the parent name, valid email, and Indian mobile number.',
      });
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
    await processQueue(models, {
      onFailed: notifyQueueFailure,
    });
    res.status(result.duplicate ? 200 : 201).json({
      payment: result.payment,
      studentId: result.studentId,
      duplicate: result.duplicate,
    });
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
    getAdminLinkRequests,
    postAdminLinkRequestsByrequestIdSend,
    postAdminStudentsBystudentIdResend,
  };
}
