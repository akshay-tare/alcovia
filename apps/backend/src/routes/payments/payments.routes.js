/**
 * Payments Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createPaymentController } from '../../controllers/payments/payments.controller.js';
export function registerPaymentRoutes(app, dependencies) {
  // The checkout is a simulation endpoint; the domain service still enforces payment idempotency and pipeline rules.
  const controller = createPaymentController(dependencies);
  app.post('/api/payments/mock', controller.postPaymentsMock);
}
