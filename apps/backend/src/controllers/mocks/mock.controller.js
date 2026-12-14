/**
 * Mock Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

// Bound every inbox response so the receiver UI never loads an unbounded message history.
const MAX_MOCK_INBOX_MESSAGES = 200;

export function createMockController(dependencies) {
  // Keep the Mocks UI read-only for receiver data except for marking a message as read.
  const { asyncRoute, channelAddress, channels, getSettings, models } = dependencies;
  const getMockServices = asyncRoute(async (_req, res) => {
    const settings = await getSettings(models);
    res.json(settings.services);
  });
  const getMockAccounts = asyncRoute(async (req, res) => {
    const channel = String(req.query.channel || '');
    const accounts = await models.mockAccounts
      .find(channel ? { channel } : {})
      .sort({ createdAt: -1 })
      .limit(500)
      .exec();
    const accountIds = accounts.map((account) => account._id);
    const unreadCounts = accountIds.length
      ? await models.mockMessages
          .aggregate([
            {
              $match: {
                accountId: { $in: accountIds },
                isRead: { $ne: true },
                $or: [{ readAt: null }, { readAt: { $exists: false } }],
              },
            },
            { $group: { _id: '$accountId', count: { $sum: 1 } } },
          ])
          .exec()
      : [];
    const unreadByAccount = new Map(unreadCounts.map(({ _id, count }) => [String(_id), count]));
    res.json(
      accounts.map((account) => ({
        ...account,
        unreadCount: unreadByAccount.get(String(account._id)) || 0,
      })),
    );
  });
  const getMockInboxBychannel = asyncRoute(async (req, res) => {
    const { channel } = req.params,
      address = req.query.address ? channelAddress(channel, req.query.address) : '';
    if (!channels.includes(channel))
      return res.status(400).json({
        error: 'Invalid channel.',
      });
    // An omitted address represents the All accounts inbox. Resolve its recipient labels in one
    // bounded query so the Mocks app does not need a separate request for every receiver account.
    if (!address) {
      const accounts = await models.mockAccounts.find({ channel }).limit(500).exec();
      const accountsById = new Map(accounts.map((account) => [String(account._id), account]));
      const messages = accounts.length
        ? await models.mockMessages
            .find({ accountId: { $in: accounts.map((account) => account._id) } })
            .sort({ createdAt: -1 })
            .limit(MAX_MOCK_INBOX_MESSAGES)
            .exec()
        : [];
      return res.json({
        account: null,
        messages: messages.map((message) => {
          const record = typeof message.toObject === 'function' ? message.toObject() : message;
          const recipient = accountsById.get(String(record.accountId));
          return {
            ...record,
            recipientAddress: recipient?.address || '',
            recipientName: recipient?.displayName || recipient?.address || '',
          };
        }),
      });
    }
    const account = await models.mockAccounts.findOne({
      channel,
      addressKey: address,
    });
    if (!account) return res.json({ account: null, messages: [] });
    const messages = await models.mockMessages
      .find({
        accountId: account._id,
      })
      .sort({
        createdAt: -1,
      })
      .limit(MAX_MOCK_INBOX_MESSAGES)
      .exec();
    res.json({
      account,
      messages,
    });
  });
  const markInboxRead = asyncRoute(async (req, res) => {
    const { channel } = req.params;
    if (!channels.includes(channel)) return res.status(400).json({ error: 'Invalid channel.' });
    const address = channelAddress(channel, req.query.address || '');
    if (!address) return res.status(400).json({ error: 'An account address is required.' });
    const account = await models.mockAccounts.findOne({ channel, addressKey: address });
    if (!account) return res.status(404).json({ error: 'Mock account not found.' });
    const filter = { accountId: account._id };
    if (Array.isArray(req.body?.messageIds) && req.body.messageIds.length)
      filter._id = { $in: req.body.messageIds };
    const result = await models.mockMessages.updateMany(
      {
        ...filter,
        isRead: { $ne: true },
        $or: [{ readAt: null }, { readAt: { $exists: false } }],
      },
      { $set: { isRead: true, readAt: new Date() } },
    );
    res.json({ updated: result.modifiedCount || 0 });
  });
  return {
    getMockServices,
    getMockAccounts,
    getMockInboxBychannel,
    markInboxRead,
  };
}
