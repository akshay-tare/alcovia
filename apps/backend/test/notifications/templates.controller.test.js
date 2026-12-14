/**
 * Templates Controller Test — backend behavior tests.
 *
 * These scenarios protect the API and workflow contract, including the edge cases that are easy to regress during refactoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminTemplatesController } from '../../src/controllers/notifications/templates.controller.js';
import { asyncRoute, mockResponse } from '../../test-support/http.js';

test('admin can create a persistent multi-channel message template', async () => {
  let created;
  const controller = createAdminTemplatesController({
    asyncRoute,
    models: {
      messageTemplates: {
        async insertOne(template) {
          created = template;
        },
      },
    },
    now: () => new Date('2026-12-14T10:00:00.000Z'),
    randomUUID: () => '12345678-aaaa-bbbb-cccc-123456789abc',
  });
  const res = mockResponse();
  await controller.postAdminTemplates(
    {
      staffSession: { name: 'Admin' },
      body: {
        name: 'Welcome family',
        description: 'First welcome after successful payment.',
        channels: ['email', 'sms', 'whatsapp', 'sms'],
        content: {
          email: { subject: 'Welcome', body: 'Hi {{parentName}}' },
          sms: { body: 'Welcome to Alcovia, {{parentName}}' },
          whatsapp: { body: 'Welcome {{parentName}}' },
        },
      },
    },
    res,
  );
  assert.equal(res.statusCode, 201);
  assert.equal(created.name, 'Welcome family');
  assert.deepEqual(created.channels, ['email', 'sms', 'whatsapp']);
  assert.equal(created.active, true);
  assert.equal(created.updatedBy, 'Admin');
  assert.equal(created.content.email.subject, 'Welcome');
});

test('admin template API rejects unsupported channels and missing message content', async () => {
  const controller = createAdminTemplatesController({
    asyncRoute,
    models: {
      messageTemplates: {
        async insertOne() {
          throw new Error('must not persist invalid template');
        },
      },
    },
    now: () => new Date(),
    randomUUID: () => 'uuid',
  });
  for (const body of [
    { name: 'Unsupported', channels: ['push'], content: { push: { body: 'Hello' } } },
    {
      name: 'Missing body',
      channels: ['email'],
      content: { email: { subject: 'Hello', body: ' ' } },
    },
  ]) {
    const res = mockResponse();
    await controller.postAdminTemplates({ body, staffSession: { name: 'Admin' } }, res);
    assert.equal(res.statusCode, 400);
  }
});
