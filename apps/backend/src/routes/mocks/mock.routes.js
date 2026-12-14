/**
 * Mock Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createMockController } from '../../controllers/mocks/mock.controller.js';
export function registerMockRoutes(app, dependencies) {
  // Receiver endpoints expose only the simulated inbox data required by the local Mocks application.
  const controller = createMockController(dependencies);
  app.get('/api/mock/services', controller.getMockServices);
  app.get('/api/mock/accounts', controller.getMockAccounts);
  app.get('/api/mock/inbox/:channel', controller.getMockInboxBychannel);
  app.patch('/api/mock/inbox/:channel/read', controller.markInboxRead);
}
