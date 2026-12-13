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
