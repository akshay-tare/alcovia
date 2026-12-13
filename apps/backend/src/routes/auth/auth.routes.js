import { createAuthController } from '../../controllers/auth/auth.controller.js';
export function registerAuthRoutes(app, dependencies) {
  const controller = createAuthController(dependencies);
  app.post('/api/admin/auth/login', controller.postAdminAuthLogin);
  app.post('/api/cro/auth/otp/request', controller.postCroAuthOtpRequest);
  app.post('/api/cro/auth/otp/verify', controller.postCroAuthOtpVerify);
}
