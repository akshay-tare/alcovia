import { createMockController } from '../../controllers/mocks/mock.controller.js';
export function registerMockRoutes(app, dependencies) {
  const controller = createMockController(dependencies);
  app.get('/api/mock/services', controller.getMockServices);
  app.get('/api/mock/accounts', controller.getMockAccounts);
  app.get('/api/mock/inbox/:channel', controller.getMockInboxBychannel);
}
