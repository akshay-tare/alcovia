/**
 * Notifications Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminNotificationsController(dependencies) {
  // Retry requests enqueue existing failed messages instead of generating duplicate business actions.
  const { asyncRoute, models, now, processQueue, notifyQueueFailure } = dependencies;
  const retryItems = async (items) => {
    const results = [];
    for (const item of items) {
      const retriedAt = now();
      const fallback =
        item.fallback && item.dedupeKey
          ? await models.notifications.findOne({ dedupeKey: `${item.dedupeKey}:fallback` })
          : null;
      if (fallback && ['queued', 'processing', 'delivered', 'paused'].includes(fallback.status)) {
        results.push({ id: item._id, retried: false, reason: `Fallback is ${fallback.status}.` });
        continue;
      }
      await models.notifications.updateOne(
        { _id: item._id, status: 'failed' },
        {
          $set: {
            status: 'queued',
            scheduledAt: retriedAt,
            updatedAt: retriedAt,
            lastError: item.error || '',
            lastAttemptCount: item.attempts || 0,
            manualRetryAt: retriedAt,
          },
          $inc: { manualRetryCount: 1 },
          $push: {
            retryHistory: {
              attemptedAt: retriedAt,
              attempts: item.attempts || 0,
              error: item.error || '',
            },
          },
          $unset: { error: '', lockedAt: '' },
        },
      );
      results.push({ id: item._id, retried: true });
    }
    await processQueue(models, { onFailed: notifyQueueFailure });
    return results;
  };
  const postAdminNotificationRetry = asyncRoute(async (req, res) => {
    const item = await models.notifications.findOne({
      _id: req.params.notificationId,
      status: 'failed',
    });
    if (!item) return res.status(404).json({ error: 'Failed notification not found.' });
    res.json({ results: await retryItems([item]) });
  });
  const postAdminNotificationsRetryFailed = asyncRoute(async (_req, res) => {
    const items = await models.notifications
      .find({ status: 'failed' })
      .sort({ updatedAt: 1 })
      .limit(500)
      .exec();
    res.json({ results: await retryItems(items) });
  });
  const getAdminStaffNotifications = asyncRoute(async (_req, res) => {
    const items = await models.staffNotifications
      .find({
        audience: 'admin',
      })
      .sort({
        createdAt: -1,
      })
      .limit(100)
      .exec();
    res.json({
      items,
      unread: items.filter((item) => !item.read).length,
    });
  });
  const patchAdminStaffNotificationsReadAll = asyncRoute(async (_req, res) => {
    await models.staffNotifications.updateMany(
      {
        audience: 'admin',
        read: false,
      },
      {
        $set: {
          read: true,
          readAt: now(),
        },
      },
    );
    res.json({
      ok: true,
    });
  });
  const patchAdminStaffNotificationsBynotificationIdRead = asyncRoute(async (req, res) => {
    const result = await models.staffNotifications.updateOne(
      {
        _id: req.params.notificationId,
        audience: 'admin',
      },
      {
        $set: {
          read: true,
          readAt: now(),
        },
      },
    );
    res.json({
      ok: result.matchedCount > 0,
    });
  });
  return {
    getAdminStaffNotifications,
    patchAdminStaffNotificationsReadAll,
    patchAdminStaffNotificationsBynotificationIdRead,
    postAdminNotificationRetry,
    postAdminNotificationsRetryFailed,
  };
}
