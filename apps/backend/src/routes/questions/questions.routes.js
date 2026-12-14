/**
 * Questions Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createAdminQuestionsController } from '../../controllers/questions/questions.controller.js';
export function registerAdminQuestionsRoutes(app, dependencies) {
  // Draft editing and publishing stay separate so an unfinished graph never becomes the student journey.
  const controller = createAdminQuestionsController(dependencies);
  app.get('/api/admin/questions', controller.getAdminQuestions);
  app.put('/api/admin/questions', controller.putAdminQuestions);
  app.post('/api/admin/questions/publish', controller.postAdminQuestionsPublish);
}
