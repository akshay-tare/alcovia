/**
 * Client Onboarding Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createOnboardingController } from '../../controllers/onboarding/client-onboarding.controller.js';
export function registerOnboardingRoutes(app, dependencies) {
  // Secure token endpoints are public entry points, but every mutation verifies the token and phone OTP in its controller.
  const controller = createOnboardingController(dependencies);
  app.get('/api/onboarding/:token', controller.getOnboardingBytoken);
  app.post('/api/onboarding/:token/otp/request', controller.postOnboardingBytokenOtpRequest);
  app.post('/api/onboarding/:token/otp/verify', controller.postOnboardingBytokenOtpVerify);
  app.post('/api/onboarding/link-request', controller.postOnboardingLinkRequest);
  app.post('/api/onboarding/:token/parent', controller.postOnboardingBytokenParent);
  app.post('/api/onboarding/:token/student', controller.postOnboardingBytokenStudent);
}
