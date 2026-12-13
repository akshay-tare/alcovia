export function createAdminNotificationsController(dependencies) {
  const { asyncRoute, models, now } = dependencies;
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
  };
}
