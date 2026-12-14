/**
 * Parents Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createParentController(dependencies) {
  // Parent dashboard data is limited to students linked to the authenticated parent identity.
  const { asyncRoute, models } = dependencies;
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
              $or: [
                { status: 'missed' },
                { status: 'scheduled', startsAt: { $gte: new Date() } },
              ],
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
  };
}
