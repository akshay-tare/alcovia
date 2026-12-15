/**
 * Seed optional demo records without changing required app configuration.
 * Run seed:sample:remove first when replacing an older sample dataset.
 */
import { withDatabaseSeed, upsertSeedRecords } from './seed-utils.js';
import { buildSampleData } from './sample-data.js';

await withDatabaseSeed(async (models) => {
  const collections = Object.entries(buildSampleData());
  let inserted = 0;
  for (const [name, records] of collections) {
    inserted += await upsertSeedRecords(models[name], records);
  }
  console.log(
    `Sample dataset is ready: ${inserted} new records across ${collections.length} collections. Remove with "npm run seed:sample:remove".`,
  );
});
