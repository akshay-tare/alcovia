/** A student mobile identifies one student login and must not belong to a parent account. */
export async function studentPhoneInUse(models, phone, studentId, parentPhone, session) {
  if (phone === parentPhone) return true;
  const other = await models.students.findOne(
    { _id: { $ne: studentId }, $or: [{ studentPhone: phone }, { parentPhone: phone }] },
    session ? { session } : {},
  );
  return Boolean(other);
}
