/**
 * Parents Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createParentController } from '../../controllers/parents/parents.controller.js';
export function registerParentRoutes(app, dependencies) {
  // Parent data is only mounted behind parent authentication; the controller also scopes children to that parent.
  const { authenticateParent } = dependencies;
  const controller = createParentController(dependencies);
  app.get('/api/parent/dashboard', authenticateParent, controller.getParentDashboard);
  app.patch(
    '/api/parent/students/:studentId/mobile',
    authenticateParent,
    controller.updateStudentMobile,
  );
}
