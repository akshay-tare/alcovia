/**
 * Students Routes — HTTP route table.
 *
 * Keeping URL and middleware wiring separate makes public and protected entry points easy to audit without mixing them with response handling.
 */

import { createStudentController } from '../../controllers/students/students.controller.js';
export function registerStudentRoutes(app, dependencies) {
  // All student records and answer mutations require a verified student session.
  const { authenticateStudent } = dependencies;
  const controller = createStudentController(dependencies);
  app.get('/api/student/me', authenticateStudent, controller.getStudentMe);
  app.get('/api/student/question-flow', authenticateStudent, controller.getStudentQuestionFlow);
  app.post(
    '/api/student/question-flow/answer',
    authenticateStudent,
    controller.postStudentQuestionFlowAnswer,
  );
  app.patch('/api/student/setup', authenticateStudent, controller.patchStudentSetup);
  app.get('/api/student/dashboard', authenticateStudent, controller.getStudentDashboard);
  app.get('/api/student/sessions', authenticateStudent, controller.getStudentSessions);
  app.post('/api/student/logs', authenticateStudent, controller.postStudentLogs);
}
