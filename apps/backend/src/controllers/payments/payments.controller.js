/**
 * Payments Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

import {
  recordContactIssue,
  resolveContactIssue,
} from '../../services/contacts/contact-issues.service.js';

export function createPaymentController(dependencies) {
  // Convert the simulated checkout payload into the same idempotent pipeline used by payment events.
  const {
    asyncRoute,
    clientBaseUrl,
    createPaymentPipeline,
    isEmail,
    isIndianPhone,
    models,
    notifyQueueFailure,
    processQueue,
    now,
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
    const invalidFields = [];
    if (!parent?.name?.trim()) invalidFields.push('name');
    if (!isEmail(parent?.email)) invalidFields.push('email');
    if (!isIndianPhone(parent?.phone)) invalidFields.push('phone');
    if (!parent?.city?.trim()) invalidFields.push('city');
    if (invalidFields.length) {
      await recordContactIssue(models, {
        source: 'payment',
        idempotencyKey,
        parent,
        invalidFields,
        reason: 'Payment setup contains invalid or missing parent contact details.',
        now,
      });
      return res.status(400).json({
        error: 'Enter a name, valid email, Indian mobile number, and city.',
      });
    }
    await resolveContactIssue(models, 'payment', idempotencyKey, now);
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
