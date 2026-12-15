/**
 * Seed optional demo records without changing required app configuration.
 * Run seed:sample:remove first when replacing an older sample dataset.
 */
import { withDatabaseSeed, upsertSeedRecords } from './seed-utils.js';
import { buildSampleData } from './sample-data.js';

await withDatabaseSeed(async (models) => {
  const data = buildSampleData();
  const accountIds = new Map();
  let inserted = 0;
  // Delivery may already have provisioned a receiver for a sample address.
  // Reuse it without marking it as removable sample data, and keep the
  // seeded messages and notification references pointed at the real account.
  for (const account of data.mockAccounts) {
    const existing = await models.mockAccounts.findOne({
      channel: account.channel,
      addressKey: account.addressKey,
    });
    if (existing) {
      accountIds.set(account._id, existing._id);
    } else {
      inserted += await upsertSeedRecords(models.mockAccounts, [account]);
    }
  }
  for (const message of data.mockMessages) {
    if (accountIds.has(message.accountId)) message.accountId = accountIds.get(message.accountId);
  }
  for (const notification of data.notifications) {
    if (accountIds.has(notification.mockAccountId)) {
      notification.mockAccountId = accountIds.get(notification.mockAccountId);
    }
  }
  const collections = Object.entries(data).filter(([name]) => name !== 'mockAccounts');
  for (const [name, records] of collections) {
    inserted += await upsertSeedRecords(models[name], records);
  }
  console.log(
    `Sample dataset is ready: ${inserted} new records across ${collections.length} collections. Remove with "npm run seed:sample:remove".`,
  );
});
