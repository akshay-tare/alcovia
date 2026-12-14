/**
 * Model Factory — database setup module.
 *
 * Database construction and indexes are centralized so every domain uses the same Mongo connection and persistence guarantees.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

export function defineCollectionModel(modelName, collectionName, fields = {}, indexes = []) {
  // Keep the Mongo collection names stable while giving each domain a typed Mongoose model.
  const schema = new Schema(
    {
      _id: { type: Schema.Types.Mixed, required: true },
      ...fields,
    },
    {
      collection: collectionName,
      // Workflow payloads evolve faster than a fixed schema during onboarding
      // development. Domain code therefore owns shape validation, while indexes
      // remain critical for uniqueness and other database-level invariants.
      strict: false,
      minimize: false,
      versionKey: false,
      timestamps: false,
    },
  );

  for (const [keys, options = {}] of indexes) schema.index(keys, options);

  // These small wrappers keep the existing service API while using Mongoose sessions and lean reads.
  schema.statics.insertOne = async function insertOne(document, options = {}) {
    const created = await new this(document).save(options);
    return { acknowledged: true, insertedId: created._id };
  };

  schema.statics.insertMany = async function insertMany(documents, options = {}) {
    return mongoose.Model.insertMany.call(this, documents, options);
  };

  schema.statics.findOne = function findOne(filter = {}, options = {}) {
    const query = mongoose.Model.findOne.call(this, filter);
    if (options.sort) query.sort(options.sort);
    if (options.session) query.session(options.session);
    if (options.projection) query.select(options.projection);
    return query.lean();
  };

  schema.statics.find = function find(filter = {}) {
    return mongoose.Model.find.call(this, filter).lean();
  };

  schema.statics.findOneAndUpdate = function findOneAndUpdate(filter, update, options = {}) {
    return mongoose.Model.findOneAndUpdate
      .call(this, filter, update, { runValidators: true, ...options })
      .lean();
  };

  schema.statics.updateOne = function updateOne(filter, update, options = {}) {
    return mongoose.Model.updateOne.call(this, filter, update, {
      runValidators: !Array.isArray(update),
      updatePipeline: Array.isArray(update),
      ...options,
    });
  };

  schema.statics.updateMany = function updateMany(filter, update, options = {}) {
    return mongoose.Model.updateMany.call(this, filter, update, {
      runValidators: !Array.isArray(update),
      updatePipeline: Array.isArray(update),
      ...options,
    });
  };

  return mongoose.models[modelName] || mongoose.model(modelName, schema, collectionName);
}
