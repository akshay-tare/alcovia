/**
 * Automation Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminAutomationController } from '../../controllers/automation/automation.controller.js';
export function registerAdminAutomationRoutes(app, dependencies) {
  // Configuration and simulator routes are Admin-only and persist their state in MongoDB.
  const controller = createAdminAutomationController(dependencies);
  app.get('/api/admin/settings', controller.getAdminSettings);
  app.patch('/api/admin/settings', controller.patchAdminSettings);
  app.get('/api/admin/simulator', controller.getAdminSimulator);
  app.post('/api/admin/simulator/start', controller.postAdminSimulatorStart);
  app.post('/api/admin/simulator/advance', controller.postAdminSimulatorAdvance);
  app.post('/api/admin/simulator/set', controller.postAdminSimulatorSet);
  app.post('/api/admin/simulator/reset', controller.postAdminSimulatorReset);
  app.patch('/api/admin/services/:channel', controller.patchAdminServicesBychannel);
  app.post('/api/admin/services/:channel/fail-next', controller.postAdminServicesBychannelFailNext);
}
