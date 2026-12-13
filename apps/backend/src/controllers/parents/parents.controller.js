export function createParentController(dependencies) {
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
      .project({
        name: 1,
        stage: 1,
        grade: 1,
        interests: 1,
        setupCompletedAt: 1,
        appInstalledAt: 1,
        firstLoginAt: 1,
      })
      .exec();
    res.json({
      parent: {
        name: linkedStudent.parentName,
        email: linkedStudent.parentEmail,
        phone: linkedStudent.parentPhone,
      },
      students,
    });
  });
  return {
    getParentDashboard,
  };
}
