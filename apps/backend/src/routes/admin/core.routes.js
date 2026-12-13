import { createAdminWorkspaceController } from '../../controllers/admin/core.controller.js';
export function registerAdminWorkspaceRoutes(app, dependencies) {
  const controller = createAdminWorkspaceController(dependencies);
  app.get('/api/mock/payments', controller.getMockPayments);
  app.get('/api/demo', controller.getDemo);
  app.get('/api/admin/overview', controller.getAdminOverview);
  app.get('/api/admin/students', controller.getAdminStudents);
  app.get('/api/admin/parents', controller.getAdminParents);
  app.get('/api/admin/payments', controller.getAdminPayments);
  app.get('/api/admin/notifications', controller.getAdminNotifications);
}
