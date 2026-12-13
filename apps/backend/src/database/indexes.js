export async function ensureDatabaseIndexes(models) {
  try {
    await models.students.collection.dropIndex('email_1');
  } catch (error) {
    if (![26, 27].includes(error.code) && error.codeName !== 'IndexNotFound') throw error;
  }

  await Promise.all(Object.values(models).map((model) => model.createIndexes()));
}
