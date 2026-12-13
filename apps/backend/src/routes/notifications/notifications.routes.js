import { createAdminNotificationsController } from '../../controllers/notifications/notifications.controller.js';
export function registerAdminNotificationsRoutes(app, dependencies) {
  const controller = createAdminNotificationsController(dependencies);
  app.get('/api/admin/staff-notifications', controller.getAdminStaffNotifications);
  app.post('/api/admin/notifications/retry-failed', controller.postAdminNotificationsRetryFailed);
  app.post('/api/admin/notifications/:notificationId/retry', controller.postAdminNotificationRetry);
  app.patch(
    '/api/admin/staff-notifications/read-all',
    controller.patchAdminStaffNotificationsReadAll,
  );
  app.patch(
    '/api/admin/staff-notifications/:notificationId/read',
    controller.patchAdminStaffNotificationsBynotificationIdRead,
  );
}
