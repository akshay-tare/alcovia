/**
 * Auth Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAuthController } from '../../controllers/auth/auth.controller.js';
export function registerAuthRoutes(app, dependencies) {
  // Admin password login and CRO email OTP are separate because the roles use different credential policies.
  const controller = createAuthController(dependencies);
  app.post('/api/admin/auth/login', controller.postAdminAuthLogin);
  app.post('/api/cro/auth/otp/request', controller.postCroAuthOtpRequest);
  app.post('/api/cro/auth/otp/verify', controller.postCroAuthOtpVerify);
}
