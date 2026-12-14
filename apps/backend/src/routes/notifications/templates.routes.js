/**
 * Templates Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminTemplatesController } from '../../controllers/notifications/templates.controller.js';
export function registerAdminTemplatesRoutes(app, dependencies) {
  const controller = createAdminTemplatesController(dependencies);
  app.get('/api/admin/templates', controller.getAdminTemplates);
  app.post('/api/admin/templates', controller.postAdminTemplates);
  app.put('/api/admin/templates/:templateId', controller.putAdminTemplatesBytemplateId);
  app.delete('/api/admin/templates/:templateId', controller.deleteAdminTemplatesBytemplateId);
}
