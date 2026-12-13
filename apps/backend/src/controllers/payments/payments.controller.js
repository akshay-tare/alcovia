export function createPaymentController(dependencies) {
  const {
    asyncRoute,
    clientBaseUrl,
    createPaymentPipeline,
    isEmail,
    isIndianPhone,
    models,
    notifyQueueFailure,
    processQueue,
  } = dependencies;
  const postPaymentsMock = asyncRoute(async (req, res) => {
    const {
      idempotencyKey,
      status = 'captured',
      parent,
      studentName = '',
      amount = 2500000,
    } = req.body || {};
    if (!idempotencyKey || !/^[\w:.-]{8,160}$/.test(idempotencyKey))
      return res.status(400).json({
        error: 'A valid idempotencyKey is required.',
      });
    if (!['captured', 'failed', 'pending'].includes(status))
      return res.status(400).json({
        error: 'Unsupported payment status.',
      });
    if (
      !parent?.name?.trim() ||
      !isEmail(parent.email) ||
      !isIndianPhone(parent.phone) ||
      !parent?.city?.trim()
    )
      return res.status(400).json({
        error: 'Enter a name, valid email, Indian mobile number, and city.',
      });
    const result = await createPaymentPipeline({
      idempotencyKey,
      status,
      amount,
      parent,
      studentName,
      clientUrl: clientBaseUrl(req),
    });
    if (status === 'captured')
      await processQueue(models, {
        onFailed: notifyQueueFailure,
      });
    const delivery = result.studentId
      ? await models.notifications
          .find({
            studentId: result.studentId,
            action: 'parent-onboarding',
          })
          .sort({
            createdAt: -1,
          })
          .exec()
      : [];
    res.status(result.duplicate ? 200 : 201).json({
      payment: result.payment,
      studentId: result.studentId || null,
      duplicate: result.duplicate,
      delivery,
    });
  });
  return {
    postPaymentsMock,
  };
}
