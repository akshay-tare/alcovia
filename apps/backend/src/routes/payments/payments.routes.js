import { createPaymentController } from '../../controllers/payments/payments.controller.js';
export function registerPaymentRoutes(app, dependencies) {
  const controller = createPaymentController(dependencies);
  app.post('/api/payments/mock', controller.postPaymentsMock);
}
