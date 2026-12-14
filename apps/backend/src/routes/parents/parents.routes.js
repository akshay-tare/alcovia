/**
 * Parents Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createParentController } from '../../controllers/parents/parents.controller.js';
export function registerParentRoutes(app, dependencies) {
  const { authenticateParent } = dependencies;
  const controller = createParentController(dependencies);
  app.get('/api/parent/dashboard', authenticateParent, controller.getParentDashboard);
}
