/**
 * Mock Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createMockController(dependencies) {
  const { asyncRoute, channelAddress, channels, getSettings, models } = dependencies;
  const getMockServices = asyncRoute(async (_req, res) => {
    const settings = await getSettings(models);
    res.json(settings.services);
  });
  const getMockAccounts = asyncRoute(async (req, res) => {
    const channel = String(req.query.channel || '');
    res.json(
      await models.mockAccounts
        .find(
          channel
            ? {
                channel,
              }
            : {},
        )
        .sort({
          createdAt: -1,
        })
        .limit(500)
        .exec(),
    );
  });
  const getMockInboxBychannel = asyncRoute(async (req, res) => {
    const { channel } = req.params,
      address = req.query.address ? channelAddress(channel, req.query.address) : '';
    if (!channels.includes(channel))
      return res.status(400).json({
        error: 'Invalid channel.',
      });
    const account = address
      ? await models.mockAccounts.findOne({
          channel,
          addressKey: address,
        })
      : null;
    if (!account)
      return res.json({
        account: null,
        messages: [],
      });
    const messages = await models.mockMessages
      .find({
        accountId: account._id,
      })
      .sort({
        createdAt: -1,
      })
      .limit(100)
      .exec();
    res.json({
      account,
      messages,
    });
  });
  return {
    getMockServices,
    getMockAccounts,
    getMockInboxBychannel,
  };
}
