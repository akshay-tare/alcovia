/**
 * Indexes — database setup module.
 *
 * Database construction and indexes are centralized so every domain uses the same Mongo connection and persistence guarantees.
 */

export async function ensureDatabaseIndexes(models) {
  // Older releases used expiresAt as a TTL index. Remove only that index so
  // expired link hashes remain available to the replacement request flow.
  try {
    const indexes = await models.onboardingTokens.collection.indexes();
    for (const index of indexes) {
      if (index.key?.expiresAt === 1 && index.expireAfterSeconds !== undefined) {
        try {
          await models.onboardingTokens.collection.dropIndex(index.name);
        } catch (error) {
          // Another API instance may have completed the same migration.
          if (error.code !== 27 && error.codeName !== 'IndexNotFound') throw error;
        }
      }
    }
  } catch (error) {
    // A new database has no collection yet.
    if (error.code !== 26 && error.codeName !== 'NamespaceNotFound') throw error;
  }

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
