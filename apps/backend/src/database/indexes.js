export async function ensureDatabaseIndexes(models) {
  try {
    await models.students.collection.dropIndex('email_1');
  } catch (error) {
    if (error.codeName !== 'IndexNotFound' && error.code !== 27) throw error;
  }

  await Promise.all(Object.values(models).map((model) => model.createIndexes()));
}
