/**
 * Admin Onboarding Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminOnboardingController } from '../../controllers/admin/admin-onboarding.controller.js';
export function registerAdminOnboardingRoutes(app, dependencies) {
  // These actions let Admin create trials, pause student automation, and issue requested replacement links.
  const controller = createAdminOnboardingController(dependencies);
  app.post('/api/admin/students/trial', controller.postAdminStudentsTrial);
  app.patch('/api/admin/students/:studentId/automation', controller.patchAdminStudentAutomation);
  app.get('/api/admin/link-requests', controller.getAdminLinkRequests);
  app.post(
    '/api/admin/link-requests/:requestId/send',
    controller.postAdminLinkRequestsByrequestIdSend,
  );
  app.post('/api/admin/students/:studentId/resend', controller.postAdminStudentsBystudentIdResend);
}
