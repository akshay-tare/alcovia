/**
 * Automation Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminAutomationController } from '../../src/controllers/automation/automation.controller.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

test('automation settings expose and persist reminder policy and quiet hours', async () => {
  let persisted;
  const settings = {
    updateOne: async (_filter, update) => {
      persisted = update.$set;
    },
  };
  const controller = createAdminAutomationController({
    asyncRoute,
    automationNow: (value) => value.simulatedAt || new Date('2026-12-14T10:00:00Z'),
    channels: ['email', 'sms', 'whatsapp'],
    getSettings: async () => ({ ...persisted }),
    models: { settings },
    notifyQueueFailure: async () => {},
    now: () => new Date('2026-12-14T10:00:00Z'),
    processQueue: async () => {},
    scheduleAppInstallReminders: async () => {},
    scheduleEngagementNudges: async () => {},
    scheduleMentorSessions: async () => {},
    scheduleParentReminders: async () => {},
  });
  const res = mockResponse();
  await controller.patchAdminSettings(
    {
      body: {
        timezone: 'Asia/Kolkata',
        quietHours: { start: '21:00', end: '07:30' },
        reminderIntervalHours: 6,
        maxReminders: 4,
      },
    },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(persisted.timezone, 'Asia/Kolkata');
  assert.deepEqual(persisted.quietHours, { start: '21:00', end: '07:30' });
  assert.equal(persisted.reminderIntervalHours, 6);
  assert.equal(persisted.maxReminders, 4);
});

test('automation settings reject invalid quiet hours and out-of-range reminder policies', async () => {
  let writes = 0;
  const controller = createAdminAutomationController({
    asyncRoute,
    getSettings: async () => ({}),
    models: {
      settings: {
        updateOne: async () => {
          writes++;
        },
      },
    },
    now: () => new Date(),
  });
  for (const body of [
    { quietHours: { start: '20:00', end: '20:00' } },
    { quietHours: { start: '25:00', end: '08:00' } },
    { reminderIntervalHours: 0 },
    { maxReminders: 11 },
  ]) {
    const res = mockResponse();
    await controller.patchAdminSettings({ body }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(writes, 0);
});

test('simulator fast-forwards persisted time and runs all reminder jobs', async () => {
  const current = new Date('2026-12-14T10:00:00.000Z');
  const settings = { simulatedAt: current, timezone: 'Asia/Kolkata' };
  const calls = [];
  const controller = createAdminAutomationController({
    asyncRoute,
    automationNow: (value) => value.simulatedAt,
    getSettings: async () => settings,
    models: {
      settings: {
        async updateOne(_filter, update) {
          if (update.$set?.simulatedAt) settings.simulatedAt = update.$set.simulatedAt;
        },
      },
    },
    notifyQueueFailure: async () => {},
    now: () => current,
    processQueue: async () => calls.push('queue'),
    scheduleAppInstallReminders: async () => calls.push('install'),
    scheduleEngagementNudges: async () => calls.push('engagement'),
    scheduleMentorSessions: async () => calls.push('sessions'),
    scheduleParentReminders: async () => calls.push('parent'),
  });
  const invalid = mockResponse();
  await controller.postAdminSimulatorAdvance({ body: { hours: 0 } }, invalid);
  assert.equal(invalid.statusCode, 400);
  assert.equal(settings.simulatedAt, current);

  const res = mockResponse();
  await controller.postAdminSimulatorAdvance({ body: { hours: 4 } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.simulatedAt.toISOString(), '2026-12-14T14:00:00.000Z');
  assert.deepEqual(calls.sort(), ['engagement', 'install', 'parent', 'queue', 'sessions']);
});
