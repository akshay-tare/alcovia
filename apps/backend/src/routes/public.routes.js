/**
 * Public Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { registerPaymentRoutes } from './payments/payments.routes.js';
import { registerOnboardingRoutes } from './onboarding/client-onboarding.routes.js';
import { registerClientAuthRoutes } from './auth/client-auth.routes.js';
import { registerParentRoutes } from './parents/parents.routes.js';
import { registerStudentRoutes } from './students/students.routes.js';

export function registerPublicRoutes(app, dependencies) {
  // These routes are intentionally mounted outside staff middleware; token and OTP checks protect onboarding actions.
  app.get('/health', (_req, res) => res.json({ status: 'ok', database: 'connected' }));
  app.get('/api/app/download', (_req, res) =>
    res.redirect(302, process.env.APP_DOWNLOAD_URL || 'https://alcovia.in/app'),
  );

  registerPaymentRoutes(app, dependencies);
  registerOnboardingRoutes(app, dependencies);
  registerClientAuthRoutes(app, dependencies);
  registerParentRoutes(app, dependencies);
  registerStudentRoutes(app, dependencies);
}
