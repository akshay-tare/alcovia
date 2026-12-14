/**
 * Admin Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminController(dependencies) {
  const { asyncRoute } = dependencies;
  const getAdminAuthMe = asyncRoute(async (req, res) =>
    res.json({
      role: req.staffSession.role,
      name: req.staffSession.name,
    }),
  );
  return {
    getAdminAuthMe,
  };
}
