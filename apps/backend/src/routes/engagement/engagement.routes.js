/**
 * Engagement Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminEngagementController } from '../../controllers/engagement/engagement.controller.js';
export function registerAdminEngagementRoutes(app, dependencies) {
  const controller = createAdminEngagementController(dependencies);
  app.get('/api/admin/engagement', controller.getAdminEngagement);
  app.get('/api/admin/sessions', controller.getAdminSessions);
  app.post('/api/admin/sessions', controller.postAdminSessions);
  app.patch('/api/admin/sessions/:sessionId', controller.patchAdminSessionsBysessionId);
  app.patch(
    '/api/admin/students/:studentId/engagement',
    controller.patchAdminStudentsBystudentIdEngagement,
  );
}
