/**
 * Cro Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createCroController } from '../../controllers/admin/cro.controller.js';
export function registerCroRoutes(app, dependencies) {
  // CRO endpoints are separated from Admin endpoints and scope each response to the signed-in officer.
  const { requireCro, requireRoles } = dependencies;
  const controller = createCroController(dependencies);
  app.use('/api/cro', requireCro);
  app.get('/api/cro/dashboard', controller.getCroDashboard);
  app.get('/api/cro/students', controller.getCroStudents);
  app.get('/api/cro/parents', controller.getCroParents);
  app.get('/api/cro/attention', controller.getCroAttention);
  app.get('/api/cro/engagement', controller.getCroEngagement);
  app.get('/api/cro/notifications', controller.getCroNotifications);
  app.patch('/api/cro/notifications/read-all', controller.patchCroNotificationsReadAll);
  app.patch(
    '/api/cro/notifications/:notificationId/read',
    controller.patchCroNotificationsBynotificationIdRead,
  );
  app.get(
    '/api/staff/notifications/stream',
    requireRoles('admin', 'cro'),
    controller.getStaffNotificationsStream,
  );
  app.get(
    '/api/cro/students/:studentId/notifications',
    controller.getCroStudentsBystudentIdNotifications,
  );
  app.post('/api/cro/students/:studentId/resend', controller.postCroStudentsBystudentIdResend);
}
