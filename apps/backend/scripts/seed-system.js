import { ensureDatabaseIndexes } from '../src/database/indexes.js';
import { ensureSystemData } from '../src/services/setup/system-data.service.js';
import { withDatabaseSeed } from './seed-utils.js';

await withDatabaseSeed(async (models) => {
  await ensureSystemData(models);
  await ensureDatabaseIndexes(models);
  console.log('Required templates, questions, and configuration are ready.');
});
