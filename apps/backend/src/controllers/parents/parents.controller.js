/**
 * Parents Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

import { studentPhoneInUse } from '../../services/students/student-phone.service.js';

export function createParentController(dependencies) {
  // Parent dashboard data is limited to students linked to the authenticated parent identity.
  const { asyncRoute, client, isIndianPhone, models, normalizePhone, now } = dependencies;
  const updateStudentMobile = asyncRoute(async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (!isIndianPhone(phone))
      return res.status(400).json({ error: 'Enter a valid Indian mobile number.' });
    const parentRecord = await models.students.findOne({ _id: req.parentStudentId });
    if (!parentRecord?.parentPhone)
      return res.status(404).json({ error: 'Parent account not found.' });
    const student = await models.students.findOne({
      _id: req.params.studentId,
      parentPhone: parentRecord.parentPhone,
    });
    if (!student) return res.status(404).json({ error: 'Student not found in your family.' });
    if (student.studentPhone === phone) return res.json({ phone });

    const session = client.startSession();
    let conflict = false;
    try {
      await session.withTransaction(async () => {
        conflict = await studentPhoneInUse(
          models,
          phone,
          student._id,
          parentRecord.parentPhone,
          session,
        );
        if (conflict) return;
        await models.students.updateOne(
          { _id: student._id, parentPhone: parentRecord.parentPhone },
          { $set: { studentPhone: phone, updatedAt: now() } },
          { session },
        );
        // Old numbers must not retain access through existing student sessions or links.
        await models.sessions.deleteMany({ studentId: student._id, role: 'student' }, { session });
        await models.otpChallenges.deleteMany(
          { studentId: student._id, role: 'student' },
          { session },
        );
        await models.appAccessTokens.deleteMany(
          { studentId: student._id, role: 'student' },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    if (conflict)
      return res
        .status(409)
        .json({ error: 'This mobile number is already linked to another account.' });
    res.json({ phone });
  });
  const getParentDashboard = asyncRoute(async (req, res) => {
    const linkedStudent = await models.students.findOne({
      _id: req.parentStudentId,
    });
    if (!linkedStudent)
      return res.status(404).json({
        error: 'Parent account not found.',
      });
    const familyFilter = linkedStudent.parentPhone
      ? {
          parentPhone: linkedStudent.parentPhone,
        }
      : {
          parentEmail: linkedStudent.parentEmail,
        };
    const students = await models.students
      .find(familyFilter)
      .sort({
        createdAt: 1,
      })
      .select({
        name: 1,
        stage: 1,
        grade: 1,
        interests: 1,
        studentPhone: 1,
        setupCompletedAt: 1,
        appInstalledAt: 1,
        firstLoginAt: 1,
      })
      .exec();
    const studentIds = students.map((student) => String(student._id));
    const [studyLogs, sessions] = studentIds.length
      ? await Promise.all([
          models.studyLogs
            .find({ studentId: { $in: studentIds } })
            .sort({ createdAt: -1 })
            .limit(100)
            .exec(),
          models.mentorSessions
            .find({
              studentId: { $in: studentIds },
              $or: [{ status: 'missed' }, { status: 'scheduled', startsAt: { $gte: new Date() } }],
            })
            .sort({ startsAt: 1 })
            .limit(100)
            .exec(),
        ])
      : [[], []];
    res.json({
      parent: {
        name: linkedStudent.parentName,
        email: linkedStudent.parentEmail,
        phone: linkedStudent.parentPhone,
      },
      students,
      studyLogs,
      sessions,
    });
  });
  return {
    getParentDashboard,
    updateStudentMobile,
  };
}
