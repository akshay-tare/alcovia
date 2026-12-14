/**
 * Client Auth Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createClientAuthController } from '../../controllers/auth/client-auth.controller.js';
export function registerClientAuthRoutes(app, dependencies) {
  // These routes resolve app-access tokens and validate role/phone before issuing client sessions.
  const controller = createClientAuthController(dependencies);
  app.get('/api/auth/access/:token', controller.getAuthAccessContext);
  app.post('/api/auth/otp/request', controller.postAuthOtpRequest);
  app.post('/api/auth/otp/verify', controller.postAuthOtpVerify);
}
