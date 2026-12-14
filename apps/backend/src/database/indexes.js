/**
 * Indexes — database setup module.
 *
 * Database construction and indexes are centralized so every domain uses the same Mongo connection and persistence guarantees.
 */

export async function ensureDatabaseIndexes(models) {
  // Drop the legacy non-unique email index before current domain indexes are created.
  // Missing-index errors are expected on first setup; other database errors must stop startup.
  try {
    await models.students.collection.dropIndex('email_1');
  } catch (error) {
    if (![26, 27].includes(error.code) && error.codeName !== 'IndexNotFound') throw error;
  }

  // Build all declared indexes before the API accepts writes that rely on them for idempotency.
  await Promise.all(Object.values(models).map((model) => model.createIndexes()));
}
