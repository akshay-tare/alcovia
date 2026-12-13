import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { connectDatabase } from '../../src/config/database.js';
import { ensureDatabaseIndexes } from '../../src/database/indexes.js';
import { createModels } from '../../src/models/index.js';
import { createAdminOnboardingController } from '../../src/controllers/admin/admin-onboarding.controller.js';
import { createAdminWorkspaceController } from '../../src/controllers/admin/core.controller.js';
import { createCroController } from '../../src/controllers/admin/cro.controller.js';
import { createPaymentPipelineService } from '../../src/services/payments/payment-pipeline.service.js';
import {
  beginParentOnboarding,
  normalizeEmail,
  normalizePhone,
  recoverInterruptedNotifications,
} from '../../src/services/notifications/workflow.service.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

const mongoUri = process.env.MONGODB_TEST_URI;
const testDbName = `alcovia_test_${randomUUID().replaceAll('-', '')}`;
let models;
let mongoClient;

before(async () => {
  if (!mongoUri) return;
  ({ client: mongoClient } = await connectDatabase(mongoUri, testDbName));
  models = createModels();
  await ensureDatabaseIndexes(models);
});

after(async () => {
  if (!mongoUri || mongoose.connection.readyState !== 1) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const integrationTest = (name, run) =>
  test(
    name,
    { skip: mongoUri ? false : 'Set MONGODB_TEST_URI to run replica-set integration tests.' },
    run,
  );

integrationTest(
  'Mongo unique indexes and transactions keep concurrent payment retries idempotent',
  async () => {
    let studentSequence = 0;
    const pipeline = createPaymentPipelineService({
      models,
      client: mongoClient,
      beginParentOnboarding,
      chooseCroForPayment: async () => 'Integration CRO',
      notifyAssignedCro: async () => {},
      normalizeEmail,
      normalizePhone,
      now: () => new Date(),
      randomUUID,
    });
    const input = {
      idempotencyKey: `integration:${randomUUID()}`,
      status: 'captured',
      amount: 19900,
      parent: {
        name: 'Integration Parent',
        email: `${randomUUID()}@example.test`,
        phone: '+919876543210',
        city: 'Pune',
      },
      studentName: `Integration Student ${++studentSequence}`,
      clientUrl: 'http://localhost:5173',
    };

    const results = await Promise.all([pipeline(input), pipeline(input)]);
    assert.equal(results.filter((result) => result.duplicate).length, 1);
    assert.equal(results[0].studentId, results[1].studentId);
    assert.equal(await models.payments.countDocuments({ idempotencyKey: input.idempotencyKey }), 1);
    assert.equal(await models.students.countDocuments({ paymentId: results[0].payment._id }), 1);
    assert.equal(
      await models.onboardingTokens.countDocuments({ studentId: results[0].studentId }),
      1,
    );
    assert.equal(await models.notifications.countDocuments({ studentId: results[0].studentId }), 3);
  },
);

integrationTest(
  'Mongo transaction rolls back payment and student when onboarding creation fails',
  async () => {
    const idempotencyKey = `rollback:${randomUUID()}`;
    const pipeline = createPaymentPipelineService({
      models,
      client: mongoClient,
      beginParentOnboarding: async (transactionModels, _input, session) => {
        await transactionModels.students.insertOne(
          { _id: randomUUID(), name: 'Must roll back', source: 'payment' },
          { session },
        );
        throw new Error('Injected onboarding transaction failure');
      },
      chooseCroForPayment: async () => 'Integration CRO',
      notifyAssignedCro: async () => {},
      normalizeEmail,
      normalizePhone,
      now: () => new Date(),
      randomUUID,
    });

    await assert.rejects(
      pipeline({
        idempotencyKey,
        status: 'captured',
        parent: { name: 'Rollback Parent', email: 'rollback@example.test', phone: '+919876543210' },
      }),
      /Injected onboarding transaction failure/,
    );
    assert.equal(await models.payments.countDocuments({ idempotencyKey }), 0);
    assert.equal(await models.students.countDocuments({ name: 'Must roll back' }), 0);
  },
);

integrationTest(
  'Mongo recovery requeues stale processing notifications after reconnect',
  async () => {
    const notificationId = randomUUID();
    const recoveryTime = new Date('2026-12-14T12:00:00.000Z');
    await models.notifications.insertOne({
      _id: notificationId,
      channel: 'email',
      status: 'processing',
      lockedAt: new Date(recoveryTime.getTime() - 5 * 60000),
      scheduledAt: new Date(recoveryTime.getTime() - 10 * 60000),
      createdAt: recoveryTime,
    });

    await mongoose.disconnect();
    ({ client: mongoClient } = await connectDatabase(mongoUri, testDbName));
    models = createModels();
    await recoverInterruptedNotifications(models, recoveryTime, 120000);
    const recovered = await models.notifications.findOne({ _id: notificationId });
    assert.equal(recovered.status, 'queued');
    assert.equal(recovered.scheduledAt.toISOString(), recoveryTime.toISOString());
    assert.equal(recovered.recoveryCount, 1);
    assert.equal(recovered.lastRecoveryReason, 'Recovered after interrupted delivery');
  },
);

integrationTest(
  'CRO student directory and per-student controls stay within the assigned CRO scope',
  async () => {
    const croId = randomUUID();
    const assignedId = randomUUID();
    const otherId = randomUUID();
    const cro = {
      _id: croId,
      name: 'CRO Integration',
      email: 'cro@example.test',
      status: 'Active',
    };
    await models.croUsers.insertOne(cro);
    await models.students.insertMany([
      {
        _id: assignedId,
        name: 'Assigned Student',
        stage: 'Parent onboarding',
        cro: cro.name,
        parentCro: cro.name,
        studentCro: cro.name,
        source: 'payment',
      },
      {
        _id: otherId,
        name: 'Other CRO Student',
        stage: 'Parent onboarding',
        cro: 'Another CRO',
        parentCro: 'Another CRO',
        studentCro: 'Another CRO',
        source: 'payment',
      },
    ]);

    const croController = createCroController({
      asyncRoute,
      croStudentScope: (user) => ({
        $or: [{ cro: user.name }, { parentCro: user.name }, { studentCro: user.name }],
      }),
      models,
    });
    const directory = mockResponse();
    await croController.getCroStudents({ staffSession: { croId }, query: {} }, directory);
    assert.deepEqual(
      directory.body.map((student) => student._id),
      [assignedId],
    );

    await models.notifications.insertMany([
      {
        _id: randomUUID(),
        studentId: assignedId,
        action: 'parent-onboarding',
        status: 'queued',
        createdAt: new Date(),
      },
      {
        _id: randomUUID(),
        studentId: otherId,
        action: 'parent-onboarding',
        status: 'queued',
        createdAt: new Date(),
      },
    ]);
    const onboardingController = createAdminOnboardingController({
      asyncRoute,
      models,
      now: () => new Date(),
    });
    const paused = mockResponse();
    await onboardingController.patchAdminStudentAutomation(
      { params: { studentId: otherId }, body: { paused: true } },
      paused,
    );
    assert.equal(paused.statusCode, 200);
    assert.equal((await models.students.findOne({ _id: otherId })).automationPaused, true);
    assert.equal((await models.notifications.findOne({ studentId: otherId })).status, 'paused');

    const resumed = mockResponse();
    await onboardingController.patchAdminStudentAutomation(
      { params: { studentId: otherId }, body: { paused: false } },
      resumed,
    );
    assert.equal(resumed.statusCode, 200);
    assert.equal((await models.students.findOne({ _id: otherId })).automationPaused, false);
    assert.equal((await models.notifications.findOne({ studentId: otherId })).status, 'queued');
    assert.equal((await models.students.findOne({ _id: assignedId })).automationPaused, undefined);
  },
);

integrationTest(
  'admin notification history filters to the requested student in Mongo',
  async () => {
    const studentOne = randomUUID();
    const studentTwo = randomUUID();
    await models.notifications.insertMany([
      {
        _id: randomUUID(),
        studentId: studentOne,
        action: 'parent-onboarding',
        status: 'delivered',
        createdAt: new Date(),
      },
      {
        _id: randomUUID(),
        studentId: studentTwo,
        action: 'parent-onboarding',
        status: 'queued',
        createdAt: new Date(),
      },
    ]);
    const controller = createAdminWorkspaceController({ asyncRoute, models });
    const res = mockResponse();
    await controller.getAdminNotifications({ query: { studentId: studentOne } }, res);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].studentId, studentOne);
  },
);

integrationTest(
  'admin needs-attention aggregation includes failed delivery, invalid contact, and stalled stages',
  async () => {
    const studentId = randomUUID();
    const overdueStudentId = randomUUID();
    await models.students.insertMany([
      {
        _id: studentId,
        name: 'Failed Delivery Student',
        parentName: 'Asha Rao',
        parentEmail: 'asha@example.test',
        parentPhone: '+919876543210',
        stage: 'Active',
        source: 'payment',
      },
      {
        _id: overdueStudentId,
        name: 'Stalled Student',
        parentName: 'Parent Rao',
        parentEmail: 'parent@example.test',
        parentPhone: '+919876543211',
        stage: 'Parent onboarding',
        stageEnteredAt: new Date(Date.now() - 9 * 3600000),
        source: 'payment',
      },
    ]);
    await models.notifications.insertOne({
      _id: randomUUID(),
      studentId,
      channel: 'sms',
      status: 'failed',
      error: 'Provider unavailable',
      createdAt: new Date(),
    });
    await models.contactIssues.insertOne({
      _id: randomUUID(),
      status: 'open',
      source: 'payment',
      parentName: 'Invalid Contact',
      invalidFields: ['mobile'],
      reason: 'Invalid mobile number.',
      createdAt: new Date(),
    });

    const controller = createAdminWorkspaceController({ asyncRoute, models });
    const res = mockResponse();
    await controller.getAdminAttention({}, res);
    const kinds = new Set(res.body.map((row) => row.kind));
    assert.equal(kinds.has('notification'), true);
    assert.equal(kinds.has('contact'), true);
    assert.equal(kinds.has('stage'), true);
  },
);
