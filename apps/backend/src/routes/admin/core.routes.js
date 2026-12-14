/**
 * Core Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminWorkspaceController } from '../../controllers/admin/core.controller.js';
export function registerAdminWorkspaceRoutes(app, dependencies) {
  // Core workspace reads cover operational summaries, directories, and attention actions.
  const controller = createAdminWorkspaceController(dependencies);
  app.get('/api/mock/payments', controller.getMockPayments);
  app.get('/api/demo', controller.getDemo);
  app.get('/api/admin/overview', controller.getAdminOverview);
  app.get('/api/admin/students', controller.getAdminStudents);
  app.get('/api/admin/onboarding', controller.getAdminOnboarding);
  app.get('/api/admin/onboarding/:studentId', controller.getAdminOnboardingDetail);
  app.get('/api/admin/parents', controller.getAdminParents);
  app.get('/api/admin/payments', controller.getAdminPayments);
  app.get('/api/admin/notifications', controller.getAdminNotifications);
  app.get('/api/admin/attention', controller.getAdminAttention);
  app.patch('/api/admin/contact-issues/:issueId/resolve', controller.patchContactIssueResolved);
  app.patch(
    '/api/admin/students/:studentId/contact-review',
    controller.patchStudentContactReviewed,
  );
}
