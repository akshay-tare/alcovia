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
    const payments = models.payments;
    const existing = await payments.findOne({ idempotencyKey });
    if (existing)
      return {
        payment: existing,
        studentId: existing.studentId,
        duplicate: true,
      };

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
