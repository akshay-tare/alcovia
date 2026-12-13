import { createParentController } from '../../controllers/parents/parents.controller.js';
export function registerParentRoutes(app, dependencies) {
  const { authenticateParent } = dependencies;
  const controller = createParentController(dependencies);
  app.get('/api/parent/dashboard', authenticateParent, controller.getParentDashboard);
}
