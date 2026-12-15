/**
 * Mongo Integration Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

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
import { createStudentController } from '../../src/controllers/students/students.controller.js';
import { createParentController } from '../../src/controllers/parents/parents.controller.js';
import { createPaymentPipelineService } from '../../src/services/payments/payment-pipeline.service.js';
import { createReminderScheduler } from '../../src/jobs/engagement/reminder-scheduler.js';
import {
  automationNow,
  beginParentOnboarding,
  getSettings,
  isEmail,
  isIndianPhone,
  isQuietTime,
  normalizeEmail,
  normalizePhone,
  nextAllowedTime,
  processQueue,
  queueNotification,
  recoverInterruptedNotifications,
} from '../../src/services/notifications/workflow.service.js';
import {
  currentQuestion,
  defaultQuestionFlow,
} from '../../src/services/questions/question-flow.service.js';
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
  'Mongo daily engagement scheduler stays idempotent across 30 simulated days and repeated runs',
  async () => {
    const studentId = randomUUID();
    const currentTime = new Date('2026-12-14T13:00:00.000Z');
    await models.settings.updateOne(
      { _id: 'automation' },
      { $set: { simulatedAt: currentTime, dailyStudyNudgeTime: '18:00' } },
      { upsert: true },
    );
    await models.students.insertOne({
      _id: studentId,
      name: 'Engagement Student',
      parentName: 'Engagement Parent',
      parentEmail: 'engagement@example.test',
      parentPhone: '+919876543211',
      studentPhone: '+919876543210',
      stage: 'Active',
      setupCompletedAt: new Date(currentTime.getTime() - 86400000),
      engagementMissedDays: 0,
    });
    const scheduler = createReminderScheduler({
      automationNow,
      client: mongoClient,
      getSettings,
      isEmail,
      isIndianPhone,
      isQuietTime,
      models,
      nextAllowedTime,
      normalizeEmail,
      normalizePhone,
      notifyAssignedCro: async () => [],
      now: () => currentTime,
      queueNotification,
      staffNotificationBus: { emit() {} },
    });

    for (let day = 0; day < 30; day += 1) {
      const simulatedAt = new Date(currentTime.getTime() + day * 86400000);
      await models.settings.updateOne({ _id: 'automation' }, { $set: { simulatedAt } });
      await scheduler.scheduleEngagementNudges();
      await scheduler.scheduleEngagementNudges();
      const dayKey = simulatedAt.toISOString().slice(0, 10);
      const daily = await models.engagementDaily.findOne({ _id: `${studentId}:${dayKey}` });
      assert.ok(daily.studentNudgeAt, `student nudge missing for simulated day ${day + 1}`);
    }
    assert.equal(await models.engagementDaily.countDocuments({ studentId }), 30);
    assert.equal(
      await models.notifications.countDocuments({ studentId, action: 'study-log-student' }),
      60,
    );
    assert.equal((await models.students.findOne({ _id: studentId })).engagementMissedDays, 30);
  },
);

integrationTest(
  'Mongo reminder scheduler persists a due parent reminder and updated count',
  async () => {
    const studentId = randomUUID();
    const currentTime = new Date('2026-12-14T10:00:00.000Z');
    await models.settings.updateOne(
      { _id: 'automation' },
      { $set: { simulatedAt: currentTime, reminderIntervalHours: 4, maxReminders: 3 } },
      { upsert: true },
    );
    await models.students.insertOne({
      _id: studentId,
      name: 'Scheduled Student',
      parentName: 'Schedule Parent',
      parentEmail: 'schedule@example.test',
      parentPhone: '+919876543210',
      stage: 'Parent onboarding',
      source: 'payment',
      onboardingStartedAt: new Date(currentTime.getTime() - 6 * 3600000),
      reminderCount: 0,
      parentSubmittedAt: null,
    });
    await models.notifications.insertOne({
      _id: randomUUID(),
      studentId,
      action: 'parent-onboarding',
      channel: 'email',
      status: 'delivered',
      actionUrl: 'https://client.example.test/parent-onboarding/?token=opaque-test-token',
      createdAt: new Date(currentTime.getTime() - 6 * 3600000),
    });
    const scheduler = createReminderScheduler({
      automationNow,
      client: mongoClient,
      getSettings,
      isEmail,
      isIndianPhone,
      isQuietTime,
      models,
      nextAllowedTime,
      normalizeEmail,
      normalizePhone,
      notifyAssignedCro: async () => [],
      now: () => currentTime,
      queueNotification,
      staffNotificationBus: { emit() {} },
    });

    await scheduler.scheduleParentReminders();
    assert.equal((await models.students.findOne({ _id: studentId })).reminderCount, 1);
    assert.equal(
      await models.notifications.countDocuments({
        studentId,
        action: 'parent-onboarding-reminder',
      }),
      3,
    );
  },
);

integrationTest('concurrent Mongo queue workers deliver one notification only once', async () => {
  const notificationId = randomUUID();
  const deliveryTime = new Date('2026-12-14T10:00:00.000Z');
  await models.settings.updateOne(
    { _id: 'automation' },
    {
      $set: {
        simulatedAt: deliveryTime,
        services: {
          email: { enabled: true },
          sms: { enabled: true },
          whatsapp: { enabled: true },
        },
      },
    },
    { upsert: true },
  );
  await models.notifications.insertOne({
    _id: notificationId,
    channel: 'email',
    action: 'integration-delivery-race',
    status: 'queued',
    scheduledAt: new Date(deliveryTime.getTime() - 1000),
    recipient: { name: 'Race Parent', address: 'race@example.test' },
    subject: 'Race test',
    body: 'One durable delivery.',
    createdAt: deliveryTime,
  });

  await Promise.all([processQueue(models), processQueue(models)]);
  assert.equal((await models.notifications.findOne({ _id: notificationId })).status, 'delivered');
  assert.equal(await models.mockMessages.countDocuments({ notificationId }), 1);
});

integrationTest(
  'published student answers persist and appear in the Admin onboarding workspace',
  async () => {
    const studentId = randomUUID();
    const submittedAt = new Date('2026-12-14T10:00:00.000Z');
    await models.students.insertOne({
      _id: studentId,
      name: 'Question Flow Student',
      stage: 'Active',
      onboardingAnswers: {},
    });
    const controller = createStudentController({
      asyncRoute,
      automationNow: () => submittedAt,
      currentQuestion,
      defaultQuestionFlow,
      getSettings: async () => ({}),
      istDayKey: () => '2026-12-14',
      models,
      now: () => submittedAt,
      publicStudent: (student) => student,
      randomUUID,
    });
    const questionResponse = mockResponse();
    await controller.getStudentQuestionFlow({ studentId }, questionResponse);
    assert.equal(questionResponse.body.question.id, 'q1');

    const branchResponse = mockResponse();
    await controller.postStudentQuestionFlowAnswer(
      { studentId, body: { nodeId: 'q1', answer: 'No' } },
      branchResponse,
    );
    assert.equal(branchResponse.body.question.id, 'q3');
    assert.equal(branchResponse.body.answers.q1, 'No');
    let savedStudent = await models.students.findOne({ _id: studentId });
    assert.equal(savedStudent.examPreparation, false);
    assert.equal(savedStudent.onboardingAnswers.q1, 'No');
    assert.equal(savedStudent.onboardingResponses[0].title, 'Preparing for an exam?');
    assert.deepEqual(savedStudent.onboardingResponses[0].answerLabels, ['No']);
    assert.equal(savedStudent.onboardingFlowVersion, defaultQuestionFlow.version);

    const completionResponse = mockResponse();
    await controller.postStudentQuestionFlowAnswer(
      { studentId, body: { nodeId: 'q3', answer: ['Coding', 'Business'] } },
      completionResponse,
    );
    assert.equal(completionResponse.body.completed, true);
    savedStudent = await models.students.findOne({ _id: studentId });
    assert.deepEqual(savedStudent.interests, ['Coding', 'Business']);
    assert.deepEqual(savedStudent.onboardingAnswers.q3, ['Coding', 'Business']);
    assert.deepEqual(savedStudent.onboardingResponses[1].answerLabels, ['Coding', 'Business']);
    assert.equal(savedStudent.setupCompletedAt.toISOString(), submittedAt.toISOString());

    const admin = createAdminWorkspaceController({ asyncRoute, getSettings, models });
    const directoryResponse = mockResponse();
    await admin.getAdminOnboarding({}, directoryResponse);
    assert.equal(
      directoryResponse.body.some((row) => row._id === studentId),
      true,
    );
    const studentRow = directoryResponse.body.find((row) => row._id === studentId);
    assert.equal(studentRow.responseCount, 2);
    const detailResponse = mockResponse();
    await admin.getAdminOnboardingDetail({ params: { studentId } }, detailResponse);
    assert.equal(detailResponse.body.responses.length, 2);
    assert.equal(detailResponse.body.responses[0].title, 'Preparing for an exam?');
    assert.deepEqual(detailResponse.body.responses[1].answerLabels, ['Coding', 'Business']);
  },
);

integrationTest(
  'admin overview metrics and chart series are computed from Mongo records',
  async () => {
    const now = new Date();
    const [activeId, onboardingId] = [randomUUID(), randomUUID()];
    const lastSevenDays = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      beforeStudents,
      beforeActive,
      beforeLogins,
      beforeCompleted,
      beforeOnboarding,
      beforePayments,
      beforeDelivered,
      beforeFailed,
    ] = await Promise.all([
      models.students.countDocuments(),
      models.students.countDocuments({ stage: 'Active' }),
      models.students.countDocuments({ firstLoginAt: { $type: 'date' } }),
      models.students.countDocuments({ setupCompletedAt: { $type: 'date' } }),
      models.students.countDocuments({
        stage: { $in: ['Parent onboarding', 'Student details', 'App install'] },
      }),
      models.payments.countDocuments({ status: 'captured' }),
      models.notifications.countDocuments({
        status: 'delivered',
        deliveredAt: { $gte: lastSevenDays },
      }),
      models.notifications.countDocuments({ status: 'failed', updatedAt: { $gte: lastSevenDays } }),
    ]);
    await models.students.insertMany([
      {
        _id: activeId,
        name: 'Overview Active Student',
        stage: 'Active',
        source: 'trial',
        parentEmail: 'parent@example.test',
        parentPhone: '+919876543210',
        firstLoginAt: now,
        setupCompletedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: onboardingId,
        name: 'Overview New Student',
        stage: 'Parent onboarding',
        source: 'trial',
        parentEmail: 'new.parent@example.test',
        parentPhone: '+919876543211',
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await models.payments.insertOne({ _id: randomUUID(), status: 'captured', createdAt: now });
    await models.notifications.insertMany([
      { _id: randomUUID(), status: 'delivered', deliveredAt: now, createdAt: now },
      { _id: randomUUID(), status: 'failed', updatedAt: now, createdAt: now },
    ]);
    await models.studyLogs.insertOne({
      _id: randomUUID(),
      studentId: activeId,
      subject: 'Math',
      activity: 'Practice',
      minutes: 30,
      createdAt: now,
    });
    const controller = createAdminWorkspaceController({ asyncRoute, getSettings, models });
    const response = mockResponse();
    await controller.getAdminOverview({}, response);
    assert.equal(response.body.students, beforeStudents + 2);
    assert.equal(response.body.activeStudents, beforeActive + 1);
    assert.equal(response.body.studentsLoggedIn, beforeLogins + 1);
    assert.equal(response.body.setupCompletedStudents, beforeCompleted + 1);
    assert.equal(response.body.onboardingStudents, beforeOnboarding + 1);
    assert.equal(response.body.capturedPayments, beforePayments + 1);
    assert.deepEqual(response.body.notificationHealth, {
      deliveredLast7Days: beforeDelivered + 1,
      failedLast7Days: beforeFailed + 1,
    });
    assert.equal(
      response.body.stages.reduce((sum, item) => sum + item.count, 0),
      response.body.students,
    );
    assert.ok(response.body.activity.reduce((sum, week) => sum + week.logins, 0) >= 1);
    assert.ok(response.body.activity.reduce((sum, week) => sum + week.studyLogs, 0) >= 1);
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
  'CRO dashboards, parents, attention, engagement and notifications stay within Mongo assignment scope',
  async () => {
    const croId = randomUUID();
    const assignedId = randomUUID();
    const otherId = randomUUID();
    const cro = {
      _id: croId,
      name: `Scoped CRO ${croId.slice(0, 8)}`,
      email: `${croId}@example.test`,
      status: 'Active',
    };
    const scopeFor = (owner) => ({
      $or: [{ cro: owner.name }, { parentCro: owner.name }, { studentCro: owner.name }],
    });
    await models.croUsers.insertOne(cro);
    await models.students.insertMany([
      {
        _id: assignedId,
        name: 'Scoped Assigned Student',
        parentName: 'Scoped Parent',
        parentEmail: 'scoped-parent@example.test',
        parentPhone: '+919876543210',
        stage: 'Parent onboarding',
        cro: cro.name,
        source: 'payment',
        updatedAt: new Date(Date.now() - 9 * 3600000),
      },
      {
        _id: otherId,
        name: 'Scoped Other Student',
        parentName: 'Other Parent',
        parentEmail: 'other-parent@example.test',
        parentPhone: '+919876543211',
        stage: 'Active',
        cro: 'Unrelated CRO',
        source: 'payment',
      },
    ]);
    await models.studyLogs.insertMany([
      { _id: randomUUID(), studentId: assignedId, minutes: 60, createdAt: new Date() },
      { _id: randomUUID(), studentId: otherId, minutes: 30, createdAt: new Date() },
    ]);
    const assignedNotification = randomUUID();
    const otherNotification = randomUUID();
    await models.notifications.insertMany([
      {
        _id: assignedNotification,
        studentId: assignedId,
        action: 'scoped-action',
        status: 'failed',
        channel: 'email',
        createdAt: new Date(),
      },
      {
        _id: otherNotification,
        studentId: otherId,
        action: 'unrelated-action',
        status: 'failed',
        channel: 'email',
        createdAt: new Date(),
      },
    ]);
    const ownStaffNotification = randomUUID();
    await models.staffNotifications.insertMany([
      {
        _id: ownStaffNotification,
        audience: 'cro',
        croId,
        read: false,
        createdAt: new Date(),
      },
      {
        _id: randomUUID(),
        audience: 'cro',
        croId: randomUUID(),
        read: false,
        createdAt: new Date(),
      },
    ]);

    const sentLinks = [];
    const controller = createCroController({
      asyncRoute,
      clientBaseUrl: () => 'https://client.example.test',
      croStudentScope: scopeFor,
      models,
      now: () => new Date(),
      randomUUID,
      processQueue: async () => {},
      sendParentOnboardingLink: async (_models, payload) => sentLinks.push(payload),
    });
    const req = { staffSession: { croId }, query: {} };

    const dashboard = mockResponse();
    await controller.getCroDashboard(req, dashboard);
    assert.deepEqual(
      dashboard.body.students.map((student) => student._id),
      [assignedId],
    );
    assert.equal(dashboard.body.total, 1);

    const parents = mockResponse();
    await controller.getCroParents(req, parents);
    assert.equal(parents.body.length, 1);
    assert.equal(parents.body[0].name, 'Scoped Parent');

    const attention = mockResponse();
    await controller.getCroAttention(req, attention);
    assert.deepEqual(
      attention.body.map((student) => student._id),
      [assignedId],
    );

    const engagement = mockResponse();
    await controller.getCroEngagement(req, engagement);
    assert.equal(engagement.body.total, 1);
    assert.equal(engagement.body.activity.studyLogs, 1);

    const notifications = mockResponse();
    await controller.getCroStudentsBystudentIdNotifications(
      { ...req, params: { studentId: assignedId } },
      notifications,
    );
    assert.deepEqual(
      notifications.body.map((item) => item._id),
      [assignedNotification],
    );
    const allowedResend = mockResponse();
    await controller.postCroStudentsBystudentIdResend(
      { ...req, params: { studentId: assignedId } },
      allowedResend,
    );
    assert.equal(allowedResend.statusCode, 202);
    assert.equal(sentLinks.length, 1);
    assert.equal(sentLinks[0].studentId, assignedId);
    const deniedNotifications = mockResponse();
    await controller.getCroStudentsBystudentIdNotifications(
      { ...req, params: { studentId: otherId } },
      deniedNotifications,
    );
    assert.equal(deniedNotifications.statusCode, 404);

    const croNotifications = mockResponse();
    await controller.getCroNotifications(req, croNotifications);
    assert.deepEqual(
      croNotifications.body.items.map((item) => item._id),
      [ownStaffNotification],
    );
    await controller.patchCroNotificationsReadAll(req, mockResponse());
    assert.equal(
      (await models.staffNotifications.findOne({ _id: ownStaffNotification })).read,
      true,
    );

    const deniedResend = mockResponse();
    await controller.postCroStudentsBystudentIdResend(
      { ...req, params: { studentId: otherId } },
      deniedResend,
    );
    assert.equal(deniedResend.statusCode, 404);
    assert.equal(sentLinks.length, 1);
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

integrationTest(
  'parent mobile changes revoke only the linked student access in MongoDB',
  async () => {
    const parentId = randomUUID();
    const studentId = randomUUID();
    const outsiderId = randomUUID();
    const parentPhone = '+919700000001';
    await models.students.insertMany([
      { _id: parentId, parentPhone },
      { _id: studentId, parentPhone, studentPhone: '+919700000002' },
      { _id: outsiderId, parentPhone: '+919700000003', studentPhone: '+919700000004' },
    ]);
    for (const collection of [models.sessions, models.otpChallenges, models.appAccessTokens]) {
      await collection.insertOne({
        _id: randomUUID(),
        studentId,
        role: 'student',
        tokenHash: randomUUID(),
      });
      await collection.insertOne({
        _id: randomUUID(),
        studentId,
        role: 'parent',
        tokenHash: randomUUID(),
      });
      await collection.insertOne({
        _id: randomUUID(),
        studentId: outsiderId,
        role: 'student',
        tokenHash: randomUUID(),
      });
    }
    const controller = createParentController({
      asyncRoute,
      client: mongoClient,
      models,
      isIndianPhone,
      normalizePhone,
      now: () => new Date(),
    });
    const update = async (id, phone) => {
      const res = mockResponse();
      await controller.updateStudentMobile(
        { parentStudentId: parentId, params: { studentId: id }, body: { phone } },
        res,
      );
      return res;
    };
    assert.equal((await update(outsiderId, '9700000005')).statusCode, 404);
    assert.equal((await update(studentId, '9700000004')).statusCode, 409);
    const result = await update(studentId, '9700000005');
    assert.equal(result.statusCode, 200);
    assert.equal((await models.students.findOne({ _id: studentId })).studentPhone, '+919700000005');
    for (const collection of [models.sessions, models.otpChallenges, models.appAccessTokens]) {
      assert.equal(await collection.countDocuments({ studentId, role: 'student' }), 0);
      assert.equal(await collection.countDocuments({ studentId, role: 'parent' }), 1);
      assert.equal(await collection.countDocuments({ studentId: outsiderId, role: 'student' }), 1);
    }
  },
);
