/**
 * Queue Models — test helper.
 *
 * Shared fixtures keep tests focused on the behavior under test while preserving the same request and queue contracts used by production code.
 */

import { defaultSettings } from '../src/services/notifications/workflow.service.js';

const clone = (value) => structuredClone(value);

function matchesQuietWindow(item, filter) {
  if (item.status !== filter.status) return false;
  if (filter.respectQuietHours?.$ne === false && item.respectQuietHours === false) return false;
  if (filter.scheduledAt?.$lte && item.scheduledAt > filter.scheduledAt.$lte) return false;
  if (filter.action?.$nin && filter.action.$nin.includes(item.action)) return false;
  return true;
}

export function createQueueModels({ settings = {}, students = [], notifications = [] } = {}) {
  const state = {
    settings: { ...clone(defaultSettings), ...clone(settings) },
    students: new Map(students.map((student) => [String(student._id), clone(student)])),
    notifications: new Map(notifications.map((item) => [String(item._id), clone(item)])),
    mockMessages: [],
    mockAccounts: new Map(),
    events: [],
  };

  const models = {
    settings: {
      async updateOne(_filter, update) {
        if (update.$setOnInsert && !state.settings) state.settings = clone(update.$setOnInsert);
        for (const [key, value] of Object.entries(update.$set || {})) {
          if (key.includes('.')) {
            const [parent, child, grandchild] = key.split('.');
            state.settings[parent] ||= {};
            if (grandchild) {
              state.settings[parent][child] ||= {};
              state.settings[parent][child][grandchild] = value;
            } else state.settings[parent][child] = value;
          } else state.settings[key] = clone(value);
        }
        for (const [key, amount] of Object.entries(update.$inc || {})) {
          const [parent, child, grandchild] = key.split('.');
          if (grandchild) state.settings[parent][child][grandchild] += amount;
          else state.settings[key] = (state.settings[key] || 0) + amount;
        }
        return { matchedCount: 1 };
      },
      async findOne() {
        return clone(state.settings);
      },
    },
    messageTemplates: {
      async findOne() {
        return null;
      },
    },
    notifications: {
      async updateMany(filter, update) {
        state.events.push({ kind: 'notifications.updateMany', filter, update });
        let modifiedCount = 0;
        for (const item of state.notifications.values()) {
          if (filter.status === 'queued' && matchesQuietWindow(item, filter)) {
            if (update.$set?.scheduledAt) item.scheduledAt = update.$set.scheduledAt;
            Object.assign(item, clone(update.$set || {}));
            modifiedCount++;
          }
          if (filter.status === 'processing' && item.status === 'processing') {
            item.status = 'queued';
            modifiedCount++;
          }
        }
        return { modifiedCount };
      },
      async updateOne(filter, update) {
        const item =
          state.notifications.get(String(filter._id)) ||
          [...state.notifications.values()].find((row) => row.dedupeKey === filter.dedupeKey);
        if (update.$setOnInsert && !item) {
          const created = clone(update.$setOnInsert);
          state.notifications.set(String(created._id), created);
          return { upsertedCount: 1, matchedCount: 0 };
        }
        if (!item) return { matchedCount: 0 };
        Object.assign(item, clone(update.$set || {}));
        for (const [key, amount] of Object.entries(update.$inc || {}))
          item[key] = (item[key] || 0) + amount;
        for (const key of Object.keys(update.$unset || {})) delete item[key];
        state.events.push({ kind: 'notifications.updateOne', id: item._id, update });
        return { matchedCount: 1 };
      },
      async findOneAndUpdate(filter, update) {
        const item = [...state.notifications.values()].find((row) => {
          if (filter.channel && row.channel !== filter.channel) return false;
          if (row.status !== filter.status) return false;
          if (filter.scheduledAt?.$lte && row.scheduledAt > filter.scheduledAt.$lte) return false;
          if (
            filter.$or &&
            !filter.$or.some((condition) =>
              condition.respectQuietHours === false
                ? row.respectQuietHours === false
                : condition.action?.$in?.includes(row.action),
            )
          )
            return false;
          return true;
        });
        if (!item) return null;
        Object.assign(item, clone(update.$set || {}));
        state.events.push({ kind: 'notifications.claim', id: item._id });
        return clone(item);
      },
      async findOne(filter) {
        return clone(
          [...state.notifications.values()].find((row) =>
            Object.entries(filter).every(([key, value]) => row[key] === value),
          ) || null,
        );
      },
    },
    students: {
      async findOne(filter) {
        return clone(state.students.get(String(filter._id)) || null);
      },
    },
    mockMessages: {
      async findOne(filter) {
        return clone(
          state.mockMessages.find((message) => message.notificationId === filter.notificationId) ||
            null,
        );
      },
      async insertOne(message) {
        state.mockMessages.push(clone(message));
        state.events.push({ kind: 'mockMessages.insertOne', message });
        return { insertedId: message._id };
      },
    },
    mockAccounts: {
      async findOneAndUpdate(filter, update) {
        const key = `${filter.channel}:${filter.addressKey}`;
        if (!state.mockAccounts.has(key)) state.mockAccounts.set(key, clone(update.$setOnInsert));
        return clone(state.mockAccounts.get(key));
      },
    },
  };

  return { models, state };
}
