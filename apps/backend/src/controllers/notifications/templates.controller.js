/**
 * Templates Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

export function createAdminTemplatesController(dependencies) {
  // Protect built-in system templates while allowing Admin-managed communication templates to be edited.
  const { asyncRoute, models, now, randomUUID } = dependencies;
  const getAdminTemplates = asyncRoute(async (_req, res) => {
    const templates = await models.messageTemplates.find({ systemOnly: { $ne: true } }).exec();
    const order = [
      'parent-onboarding-reminder',
      'fee-reminder',
      'attendance-alert',
      'event-announcement',
      'exam-schedule',
      'result-update',
      'general-update',
    ];
    templates.sort((a, b) => {
      const ai = order.indexOf(a._id),
        bi = order.indexOf(b._id);
      return (
        (ai < 0 ? order.length : ai) - (bi < 0 ? order.length : bi) || a.name.localeCompare(b.name)
      );
    });
    res.json(templates);
  });
  const postAdminTemplates = asyncRoute(async (req, res) => {
    const { name, description = '', channels: selectedChannels, content = {} } = req.body || {};
    if (
      !String(name || '').trim() ||
      !Array.isArray(selectedChannels) ||
      !selectedChannels.length ||
      selectedChannels.some((channel) => !['email', 'sms', 'whatsapp'].includes(channel))
    )
      return res.status(400).json({
        error: 'Enter a template name and select at least one supported channel.',
      });
    if (selectedChannels.some((channel) => !String(content[channel]?.body || '').trim()))
      return res.status(400).json({
        error: 'Add message text for each selected channel.',
      });
    const id = `${
      String(name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'template'
    }-${randomUUID().slice(0, 8)}`;
    const template = {
      _id: id,
      name: String(name).trim(),
      description: String(description).trim(),
      channels: [...new Set(selectedChannels)],
      content: Object.fromEntries(
        selectedChannels.map((channel) => [
          channel,
          {
            subject: String(content[channel]?.subject || ''),
            body: String(content[channel].body),
          },
        ]),
      ),
      active: true,
      createdAt: now(),
      updatedAt: now(),
      updatedBy: req.staffSession.name || 'Admin',
    };
    await models.messageTemplates.insertOne(template);
    res.status(201).json(template);
  });
  const putAdminTemplatesBytemplateId = asyncRoute(async (req, res) => {
    const {
      name,
      description = '',
      channels: selectedChannels,
      content = {},
      active = true,
    } = req.body || {};
    if (
      !String(name || '').trim() ||
      !Array.isArray(selectedChannels) ||
      !selectedChannels.length ||
      selectedChannels.some((channel) => !['email', 'sms', 'whatsapp'].includes(channel))
    )
      return res.status(400).json({
        error: 'Enter a template name and select at least one supported channel.',
      });
    if (selectedChannels.some((channel) => !String(content[channel]?.body || '').trim()))
      return res.status(400).json({
        error: 'Add message text for each selected channel.',
      });
    const result = await models.messageTemplates.findOneAndUpdate(
      {
        _id: req.params.templateId,
        systemOnly: { $ne: true },
      },
      {
        $set: {
          name: String(name).trim(),
          description: String(description).trim(),
          channels: [...new Set(selectedChannels)],
          content: Object.fromEntries(
            selectedChannels.map((channel) => [
              channel,
              {
                subject: String(content[channel]?.subject || ''),
                body: String(content[channel].body),
              },
            ]),
          ),
          active: Boolean(active),
          updatedAt: now(),
          updatedBy: req.staffSession.name || 'Admin',
        },
      },
      {
        returnDocument: 'after',
      },
    );
    if (!result)
      return res.status(404).json({
        error: 'Template not found.',
      });
    res.json(result);
  });
  const deleteAdminTemplatesBytemplateId = asyncRoute(async (req, res) => {
    const result = await models.messageTemplates.updateOne(
      {
        _id: req.params.templateId,
        systemOnly: { $ne: true },
      },
      {
        $set: {
          active: false,
          updatedAt: now(),
          updatedBy: req.staffSession.name || 'Admin',
        },
      },
    );
    if (!result.matchedCount)
      return res.status(404).json({
        error: 'Template not found.',
      });
    res.json({
      ok: true,
    });
  });
  return {
    getAdminTemplates,
    postAdminTemplates,
    putAdminTemplatesBytemplateId,
    deleteAdminTemplatesBytemplateId,
  };
}
