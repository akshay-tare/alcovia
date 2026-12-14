/**
 * Contact Issues Service — backend domain service.
 *
 * This module owns reusable workflow rules so callers can share the same state transitions and safeguards.
 */

export async function recordContactIssue(
  models,
  { source, idempotencyKey, parent, invalidFields, reason, now },
) {
  const key = `${source}:${idempotencyKey}`;
  await models.contactIssues.updateOne(
    { idempotencyKey: key },
    {
      $set: {
        source,
        parentName: String(parent?.name || '').trim(),
        parentEmail: String(parent?.email || '').trim(),
        parentPhone: String(parent?.phone || '').trim(),
        invalidFields,
        reason,
        status: 'open',
        updatedAt: now(),
      },
      $setOnInsert: {
        _id: key,
        idempotencyKey: key,
        createdAt: now(),
      },
      $unset: { resolvedAt: '' },
    },
    { upsert: true },
  );
}

export async function resolveContactIssue(models, source, idempotencyKey, now) {
  await models.contactIssues.updateOne(
    { idempotencyKey: `${source}:${idempotencyKey}`, status: 'open' },
    { $set: { status: 'resolved', resolvedAt: now(), updatedAt: now() } },
  );
}
