/**
 * Admin Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminController } from '../../controllers/admin/admin.controller.js';
import { registerAdminWorkspaceRoutes } from './core.routes.js';
import { registerAdminOnboardingRoutes } from './admin-onboarding.routes.js';
import { registerAdminNotificationsRoutes } from '../notifications/notifications.routes.js';
import { registerAdminTemplatesRoutes } from '../notifications/templates.routes.js';
import { registerAdminQuestionsRoutes } from '../questions/questions.routes.js';
import { registerAdminEngagementRoutes } from '../engagement/engagement.routes.js';
import { registerAdminAutomationRoutes } from '../automation/automation.routes.js';
import { registerCroManagementRoutes } from './cro-management.routes.js';
export function registerAdminRoutes(app, dependencies) {
  // Apply Admin authentication before registering workspace modules so every nested Admin route inherits it.
  const { requireAdmin, requireRoles } = dependencies;
  const controller = createAdminController(dependencies);
  app.use('/api/admin', requireAdmin);
  app.use('/api/demo', requireAdmin);
  app.get('/api/admin/auth/me', controller.getAdminAuthMe);
  // Both staff roles need to validate their session when the workspace reloads.
  app.get('/api/staff/auth/me', requireRoles('admin', 'cro'), controller.getAdminAuthMe);
  registerAdminWorkspaceRoutes(app, dependencies);
  registerAdminOnboardingRoutes(app, dependencies);
  registerAdminNotificationsRoutes(app, dependencies);
  registerAdminTemplatesRoutes(app, dependencies);
  registerAdminQuestionsRoutes(app, dependencies);
  registerAdminEngagementRoutes(app, dependencies);
  registerAdminAutomationRoutes(app, dependencies);
  registerCroManagementRoutes(app, dependencies);
}
