/**
 * Remove Sample Data — data-management script.
 *
 * Keeping setup and demo-data operations explicit lets operators distinguish required system configuration from removable sample records.
 */

import { withDatabaseSeed } from './seed-utils.js';

const legacySampleIds = {
  students: ['stu-aarav', 'stu-diya', 'stu-karan', 'stu-ishita', 'stu-vivaan'],
  notifications: ['ntf-001', 'ntf-002', 'ntf-003', 'ntf-004'],
};

await withDatabaseSeed(async (models) => {
  const removed = {};
  for (const [name, model] of Object.entries(models)) {
    const legacyIds = legacySampleIds[name] || [];
    const filter = legacyIds.length
      ? { $or: [{ seedType: 'sample' }, { _id: { $in: legacyIds } }] }
      : { seedType: 'sample' };
    const result = await model.deleteMany(filter);
    if (result.deletedCount) removed[name] = result.deletedCount;
  }

  const total = Object.values(removed).reduce((sum, count) => sum + count, 0);
  console.log(
    total
      ? `Removed ${total} sample records: ${Object.entries(removed)
          .map(([name, count]) => `${name}=${count}`)
          .join(
            ', ',
          )}. Required templates, questions, configuration, and untagged records were left in place.`
      : 'No removable sample records were found. Required app data was left in place.',
  );
});
