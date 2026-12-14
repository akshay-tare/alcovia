/**
 * Payment Pipeline Service — backend domain service.
 *
 * This module owns reusable workflow rules so callers can share the same state transitions and safeguards.
 */

export function createPaymentPipelineService(dependencies) {
  const {
    beginParentOnboarding,
    chooseCroForPayment,
    client,
    models,
    normalizeEmail,
    normalizePhone,
    notifyAssignedCro,
    now,
    randomUUID,
  } = dependencies;

  return async function createPaymentPipeline({
    idempotencyKey,
    status,
    amount,
    parent,
    studentName,
    cro = 'Unassigned',
    source = 'payment',
    clientUrl,
  }) {
    // A caller-supplied key makes provider retries safe even when the first response was lost.
    const payments = models.payments;
    const existing = await payments.findOne({ idempotencyKey });
    if (existing)
      return {
        payment: existing,
        studentId: existing.studentId,
        duplicate: true,
      };

    // Payment, student, onboarding token, and first notifications form one
    // business event; a transaction prevents a paid record without a pipeline.
    const session = client.startSession();
    let created;
    try {
      await session.withTransaction(async () => {
        const payment = {
          _id: randomUUID(),
          idempotencyKey,
          status,
          amount: Number(amount ?? 2500000),
          currency: 'INR',
          customer: {
            ...parent,
            email: normalizeEmail(parent.email),
            phone: normalizePhone(parent.phone),
          },
          source,
          createdAt: now(),
          updatedAt: now(),
        };
        await payments.insertOne(payment, { session });
        // Failed/cancelled payments are recorded, but do not start parent onboarding.
        if (status === 'captured' || status === 'trial') {
          const assignedCro =
            source === 'payment' ? await chooseCroForPayment(payment.customer, session) : cro;
          const pipeline = await beginParentOnboarding(
            models,
            {
              paymentId: payment._id,
              parent: payment.customer,
              studentName,
              cro: assignedCro,
              source,
              clientUrl,
            },
            session,
          );
          payment.studentId = pipeline.studentId;
          await payments.updateOne(
            { _id: payment._id },
            { $set: { studentId: pipeline.studentId, updatedAt: now() } },
            { session },
          );
        }
        created = payment;
      });
    } catch (error) {
      // Concurrent payment callbacks can both pass the initial lookup. The
      // unique idempotency index decides the winner; return its committed result.
      if (error.code === 11000) {
        const duplicate = await payments.findOne({ idempotencyKey });
        if (duplicate)
          return {
            payment: duplicate,
            studentId: duplicate.studentId,
            duplicate: true,
          };
      }
      throw error;
    } finally {
      await session.endSession();
    }

    // Send the CRO alert after commit so a notification never refers to rolled-back records.
    if (created?.studentId && (status === 'captured' || status === 'trial'))
      await notifyAssignedCro(created.studentId, {
        type: 'student_assigned',
        title: 'New student assigned',
        message: `${studentName || 'A new student'} was added to your onboarding pipeline.`,
      });

    return {
      payment: created,
      studentId: created.studentId,
      duplicate: false,
    };
  };
}
