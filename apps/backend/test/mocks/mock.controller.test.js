/**
 * Mock controller tests.
 *
 * These checks protect the demo API contract used by the sales simulator and the
 * email, SMS, and WhatsApp inboxes without relying on a running Mongo database.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createMockController } from '../../src/controllers/mocks/mock.controller.js';

function makeHarness() {
  const captured = { aggregatePipeline: null, updateFilter: null, updateValue: null };
  const account = {
    _id: 'mock-email-account',
    channel: 'email',
    address: 'meera.sharma@example.com',
    addressKey: 'meera.sharma@example.com',
    displayName: 'Meera Sharma',
  };
  const models = {
    mockAccounts: {
      find: () => ({
        sort() {
          return this;
        },
        limit() {
          return this;
        },
        exec: async () => [account],
      }),
      findOne: async () => account,
    },
    mockMessages: {
      aggregate: (pipeline) => ({
        exec: async () => {
          captured.aggregatePipeline = pipeline;
          return [{ _id: account._id, count: 3 }];
        },
      }),
      updateMany: async (filter, update) => {
        captured.updateFilter = filter;
        captured.updateValue = update;
        return { modifiedCount: 2 };
      },
    },
  };
  const asyncRoute = (handler) => (req, res) => handler(req, res);
  const controller = createMockController({
    asyncRoute,
    channelAddress: (_channel, address) => address.trim().toLowerCase(),
    channels: ['email', 'sms', 'whatsapp'],
    getSettings: async () => ({}),
    models,
  });
  const response = () => ({
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  return { captured, controller, response };
}

test('mock account list includes aggregate unread count while retaining display name', async () => {
  const { captured, controller, response } = makeHarness();
  const res = response();

  await controller.getMockAccounts({ query: { channel: 'email' } }, res);

  assert.equal(res.body[0].displayName, 'Meera Sharma');
  assert.equal(res.body[0].unreadCount, 3);
  assert.deepEqual(captured.aggregatePipeline[0].$match.isRead, { $ne: true });
  assert.deepEqual(captured.aggregatePipeline[0].$match.$or, [
    { readAt: null },
    { readAt: { $exists: false } },
  ]);
});

test('marking an inbox read only updates unread messages for the selected account and IDs', async () => {
  const { captured, controller, response } = makeHarness();
  const res = response();

  await controller.markInboxRead(
    {
      params: { channel: 'email' },
      query: { address: 'MEERA.SHARMA@example.com' },
      body: { messageIds: ['message-1', 'message-2'] },
    },
    res,
  );

  assert.equal(res.body.updated, 2);
  assert.equal(captured.updateFilter.accountId, 'mock-email-account');
  assert.deepEqual(captured.updateFilter._id, { $in: ['message-1', 'message-2'] });
  assert.deepEqual(captured.updateFilter.isRead, { $ne: true });
  assert.deepEqual(captured.updateValue.$set.isRead, true);
  assert.ok(captured.updateValue.$set.readAt instanceof Date);
});
