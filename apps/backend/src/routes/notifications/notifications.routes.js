import { createAdminNotificationsController } from '../../controllers/notifications/notifications.controller.js';
export function registerAdminNotificationsRoutes(app, dependencies) {
  const controller = createAdminNotificationsController(dependencies);
  app.get('/api/admin/staff-notifications', controller.getAdminStaffNotifications);
  app.patch(
    '/api/admin/staff-notifications/read-all',
    controller.patchAdminStaffNotificationsReadAll,
  );
  app.patch(
    '/api/admin/staff-notifications/:notificationId/read',
    controller.patchAdminStaffNotificationsBynotificationIdRead,
  );
}
