/**
 * Questions Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminQuestionsController(dependencies) {
  // Drafts can be edited freely, but the publish handler validates the graph before changing live flow.
  const { asyncRoute, defaultQuestionFlow, models, now, validateQuestionFlow } = dependencies;
  const getAdminQuestions = asyncRoute(async (_req, res) => {
    const saved = await models.questionFlows.findOne({
      _id: 'student-onboarding',
    });
    res.json({
      draft: saved?.draft || defaultQuestionFlow,
      published: saved?.publishedFlow || defaultQuestionFlow,
      publishedAt: saved?.publishedAt || null,
    });
  });
  const putAdminQuestions = asyncRoute(async (req, res) => {
    let draft;
    try {
      draft = validateQuestionFlow(req.body?.flow);
    } catch (error) {
      return res.status(400).json({
        error: error.message,
      });
    }
    await models.questionFlows.updateOne(
      {
        _id: 'student-onboarding',
      },
      {
        $set: {
          draft,
          updatedAt: now(),
          updatedBy: req.staffSession.name || 'Admin',
        },
      },
      {
        upsert: true,
      },
    );
    res.json({
      draft,
    });
  });
  const postAdminQuestionsPublish = asyncRoute(async (_req, res) => {
    const saved = await models.questionFlows.findOne({
      _id: 'student-onboarding',
    });
    let published;
    try {
      published = validateQuestionFlow(saved?.draft || defaultQuestionFlow, {
        requireReachable: true,
      });
    } catch (error) {
      return res.status(400).json({
        error: error.message,
      });
    }
    published.version = Number(saved?.publishedFlow?.version || 0) + 1;
    const publishedAt = now();
    await models.questionFlows.updateOne(
      {
        _id: 'student-onboarding',
      },
      {
        $set: {
          publishedFlow: published,
          publishedAt,
          updatedAt: publishedAt,
          publishedBy: 'Admin',
        },
      },
      {
        upsert: true,
      },
    );
    res.json({
      published,
      publishedAt,
    });
  });
  return {
    getAdminQuestions,
    putAdminQuestions,
    postAdminQuestionsPublish,
  };
}
