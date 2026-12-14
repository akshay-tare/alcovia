/**
 * Cro Management Controller — HTTP controller.
 *
 * This is the request boundary for the domain: it translates incoming API data into domain operations and returns the established response contract.
 */

function croAssignmentFilter(name) {
  return { $or: [{ cro: name }, { parentCro: name }, { studentCro: name }] };
}

export function createCroManagementController(dependencies) {
  // CRO roster changes are Admin-only; assignments are reflected back onto parent/student records.
  const { asyncRoute, isEmail, isIndianPhone, models, now, randomUUID } = dependencies;

  const getAdminCros = asyncRoute(async (_req, res) => {
    const [cros, students, failures] = await Promise.all([
      models.croUsers.find().sort({ createdAt: 1 }).exec(),
      models.students.find().exec(),
      models.notifications.find({ status: 'failed' }).exec(),
    ]);
    const rows = cros.map((cro) => {
      const assigned = students.filter((student) =>
        [student.cro, student.parentCro, student.studentCro].includes(cro.name),
      );
      const ids = new Set(assigned.map((student) => String(student._id)));
      return {
        ...cro,
        capacity: Number(cro.capacity) || 40,
        autoAssignment: cro.autoAssignment !== false,
        assigned: assigned.length,
        escalations:
          failures.filter((item) => ids.has(String(item.studentId))).length +
          assigned.filter((student) => student.stage === 'Needs attention').length,
      };
    });
    res.json({
      cros: rows,
      stats: {
        total: rows.length,
        active: rows.filter((cro) => cro.status === 'Active').length,
        assigned: rows.reduce((sum, cro) => sum + cro.assigned, 0),
        escalations: rows.reduce((sum, cro) => sum + cro.escalations, 0),
      },
    });
  });

  const postAdminCros = asyncRoute(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '')
      .trim()
      .toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const capacity = Number(req.body?.capacity || 40);
    if (
      !name ||
      !isEmail(email) ||
      !isIndianPhone(phone) ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 500
    )
      return res
        .status(400)
        .json({ error: 'Enter a name, valid email, Indian mobile and capacity from 1 to 500.' });
    if (await models.croUsers.findOne({ email }))
      return res.status(409).json({ error: 'A CRO with this email already exists.' });
    const cro = {
      _id: randomUUID(),
      name,
      email,
      phone,
      capacity,
      autoAssignment: req.body?.autoAssignment !== false,
      status: 'Active',
      createdAt: now(),
      updatedAt: now(),
    };
    await models.croUsers.insertOne(cro);
    res.status(201).json(cro);
  });

  const patchAdminCrosBycroId = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({ _id: req.params.croId });
    if (!cro) return res.status(404).json({ error: 'CRO not found.' });
    const updates = {};
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ error: 'CRO name is required.' });
      updates.name = name;
    }
    if (req.body?.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();
      if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid CRO email.' });
      const duplicate = await models.croUsers.findOne({ email });
      if (duplicate && String(duplicate._id) !== String(cro._id))
        return res.status(409).json({ error: 'A CRO with this email already exists.' });
      updates.email = email;
    }
    if (req.body?.phone !== undefined) {
      if (!isIndianPhone(req.body.phone))
        return res.status(400).json({ error: 'Enter a valid Indian mobile number.' });
      updates.phone = String(req.body.phone).trim();
    }
    if (req.body?.capacity !== undefined) {
      const capacity = Number(req.body.capacity);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500)
        return res.status(400).json({ error: 'Capacity must be between 1 and 500.' });
      updates.capacity = capacity;
    }
    if (req.body?.autoAssignment !== undefined) {
      if (typeof req.body.autoAssignment !== 'boolean')
        return res.status(400).json({ error: 'autoAssignment must be true or false.' });
      updates.autoAssignment = req.body.autoAssignment;
    }
    if (req.body?.status !== undefined) {
      if (!['Active', 'Inactive'].includes(req.body.status))
        return res.status(400).json({ error: 'Choose Active or Inactive status.' });
      updates.status = req.body.status;
    }
    updates.updatedAt = now();
    await models.croUsers.updateOne({ _id: cro._id }, { $set: updates });
    if (updates.name && updates.name !== cro.name) {
      const assignments = { cro: updates.name, parentCro: updates.name, studentCro: updates.name };
      await models.students.updateMany(croAssignmentFilter(cro.name), { $set: assignments });
      await models.parents.updateMany({ cro: cro.name }, { $set: { cro: updates.name } });
    }
    res.json({ ...cro, ...updates });
  });

  const postAdminCrosBycroIdReassign = asyncRoute(async (req, res) => {
    const source = await models.croUsers.findOne({ _id: req.params.croId });
    if (!source) return res.status(404).json({ error: 'CRO not found.' });
    const studentIds = [...new Set((req.body?.studentIds || []).map(String))];
    const target = req.body?.targetCroId
      ? await models.croUsers.findOne({ _id: String(req.body.targetCroId), status: 'Active' })
      : null;
    if (req.body?.targetCroId && !target)
      return res.status(404).json({ error: 'Active target CRO not found.' });
    if (!studentIds.length) return res.status(400).json({ error: 'Select at least one student.' });
    const students = await models.students
      .find({ _id: { $in: studentIds }, ...croAssignmentFilter(source.name) })
      .exec();
    if (students.length !== studentIds.length)
      return res
        .status(409)
        .json({ error: 'One or more selected students are not assigned to this CRO.' });
    const assignment = target?.name || 'Unassigned';
    await models.students.updateMany(
      { _id: { $in: studentIds }, ...croAssignmentFilter(source.name) },
      {
        $set: { cro: assignment, parentCro: assignment, studentCro: assignment, updatedAt: now() },
      },
    );
    const phones = students.map((student) => student.parentPhone).filter(Boolean);
    if (phones.length)
      await models.parents.updateMany(
        { phone: { $in: phones } },
        { $set: { cro: assignment, updatedAt: now() } },
      );
    res.json({ ok: true, reassigned: studentIds.length, target: assignment });
  });

  const getAdminCrosBycroId = asyncRoute(async (req, res) => {
    const cro = await models.croUsers.findOne({ _id: req.params.croId });
    if (!cro) return res.status(404).json({ error: 'CRO not found.' });
    const students = await models.students
      .find(croAssignmentFilter(cro.name))
      .sort({ updatedAt: -1 })
      .exec();
    const [failures, notifications] = await Promise.all([
      models.notifications
        .find({ status: 'failed', studentId: { $in: students.map((student) => student._id) } })
        .sort({ updatedAt: -1 })
        .exec(),
      models.notifications
        .find({ studentId: { $in: students.map((student) => student._id) } })
        .sort({ createdAt: -1 })
        .limit(50)
        .exec(),
    ]);
    const studentById = new Map(students.map((student) => [String(student._id), student]));
    const escalationRows = [
      ...failures.map((item) => ({
        id: String(item._id),
        studentId: String(item.studentId),
        title: `${item.channel || 'Notification'} delivery failed`,
        studentName: studentById.get(String(item.studentId))?.name || 'Unknown student',
        detail: item.error || 'Delivery failed after retry attempts.',
        createdAt: item.updatedAt || item.createdAt,
      })),
      ...students
        .filter((student) => student.stage === 'Needs attention')
        .map((student) => ({
          id: `student:${student._id}`,
          studentId: String(student._id),
          title: 'Student needs attention',
          studentName: student.name,
          detail: student.nextAction || 'Review this student’s onboarding progress.',
          createdAt: student.updatedAt || student.createdAt,
        })),
    ];
    const activity = notifications.map((item) => ({
      id: String(item._id),
      title: item.template || item.action || 'Notification',
      studentName:
        studentById.get(String(item.studentId))?.name || item.recipient?.name || 'Student',
      detail: `${item.channel || 'channel'} · ${item.status || 'queued'}`,
      createdAt: item.updatedAt || item.createdAt,
    }));
    res.json({
      ...cro,
      capacity: Number(cro.capacity) || 40,
      autoAssignment: cro.autoAssignment !== false,
      assigned: students.length,
      escalations: escalationRows.length,
      students,
      escalationRows,
      activity,
    });
  });

  return {
    getAdminCros,
    postAdminCros,
    patchAdminCrosBycroId,
    postAdminCrosBycroIdReassign,
    getAdminCrosBycroId,
  };
}
