/**
 * Index — Mongoose model definitions.
 *
 * Collection shape and indexes are declared together so persistence assumptions stay visible beside the data they govern.
 */

import { createStudentsModels } from './students/students.model.js';
import { createParentsModels } from './parents/parents.model.js';
import { createPaymentsModels } from './payments/payments.model.js';
import { createOnboardingModels } from './onboarding/onboarding.model.js';
import { createNotificationsModels } from './notifications/notifications.model.js';
import { createMockModels } from './mocks/mock.model.js';
import { createStaffModels } from './auth/staff.model.js';
import { createQuestionsModels } from './questions/questions.model.js';
import { createAutomationModels } from './automation/automation.model.js';
import { createEngagementModels } from './engagement/engagement.model.js';
import { createContactsModels } from './contacts/contacts.model.js';

export function createModels() {
  // Each domain owns its schema file; this object is the shared model registry injected into services.
  return {
    ...createStudentsModels(),
    ...createParentsModels(),
    ...createPaymentsModels(),
    ...createOnboardingModels(),
    ...createNotificationsModels(),
    ...createMockModels(),
    ...createStaffModels(),
    ...createQuestionsModels(),
    ...createAutomationModels(),
    ...createEngagementModels(),
    ...createContactsModels(),
  };
}
