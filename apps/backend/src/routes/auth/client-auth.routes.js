import { createClientAuthController } from '../../controllers/auth/client-auth.controller.js';
export function registerClientAuthRoutes(app, dependencies) {
  const controller = createClientAuthController(dependencies);
  app.post('/api/auth/otp/request', controller.postAuthOtpRequest);
  app.post('/api/auth/otp/verify', controller.postAuthOtpVerify);
}
