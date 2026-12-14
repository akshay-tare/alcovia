/**
 * Cro Management Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createCroManagementController } from '../../controllers/admin/cro-management.controller.js';

export function registerCroManagementRoutes(app, dependencies) {
  const controller = createCroManagementController(dependencies);
  app.get('/api/admin/cros', controller.getAdminCros);
  app.post('/api/admin/cros', controller.postAdminCros);
  app.get('/api/admin/cros/:croId', controller.getAdminCrosBycroId);
  app.patch('/api/admin/cros/:croId', controller.patchAdminCrosBycroId);
  app.post('/api/admin/cros/:croId/reassign', controller.postAdminCrosBycroIdReassign);
}
