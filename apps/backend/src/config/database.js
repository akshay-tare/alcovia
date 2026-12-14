/**
 * Database — backend configuration module.
 *
 * Centralizing environment and connection setup keeps runtime assumptions consistent across startup, jobs, and tests.
 */

import mongoose from 'mongoose';

export async function connectDatabase(
  uri = process.env.MONGODB_URI,
  databaseName = process.env.MONGODB_DB || 'alcovia',
) {
  // Refuse to boot with the example placeholder rather than silently connecting to a wrong database.
  if (!uri || uri.includes('<user>')) {
    throw new Error('Set MONGODB_URI in the backend environment file.');
  }

  // Disable automatic index creation: server startup explicitly creates indexes in a controlled order.
  await mongoose.connect(uri, {
    dbName: databaseName,
    autoIndex: false,
    serverSelectionTimeoutMS: 8000,
  });

  return { client: mongoose.connection.getClient() };
}
