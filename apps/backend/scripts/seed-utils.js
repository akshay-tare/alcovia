/**
 * Seed Utils — data-management script.
 *
 * Keeping setup and demo-data operations explicit lets operators distinguish required system configuration from removable sample records.
 */

import { loadEnvironment } from '../src/config/env.js';
import { connectDatabase } from '../src/config/database.js';
import { createModels } from '../src/models/index.js';

export async function withDatabaseSeed(run) {
  loadEnvironment();
  const { client } = await connectDatabase();
  try {
    await run(createModels());
  } finally {
    await client.close();
  }
}

export async function upsertSeedRecords(model, records) {
  let inserted = 0;
  for (const record of records) {
    const { upsertedCount = 0 } = await model.updateOne(
      { _id: record._id },
      {
        $set: { seedType: 'sample' },
        $setOnInsert: record,
      },
      { upsert: true },
    );
    inserted += upsertedCount;
  }
  return inserted;
}
