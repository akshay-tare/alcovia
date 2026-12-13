import { createClientAuthController } from '../../controllers/auth/client-auth.controller.js';
export function registerClientAuthRoutes(app, dependencies) {
  const controller = createClientAuthController(dependencies);
  app.get('/api/auth/access/:token', controller.getAuthAccessContext);
  app.post('/api/auth/otp/request', controller.postAuthOtpRequest);
  app.post('/api/auth/otp/verify', controller.postAuthOtpVerify);
}
