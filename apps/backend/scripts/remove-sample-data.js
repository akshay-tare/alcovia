/**
 * Remove Sample Data — data-management script.
 *
 * Keeping setup and demo-data operations explicit lets operators distinguish required system configuration from removable sample records.
 */

import { withDatabaseSeed } from './seed-utils.js';

const legacySampleIds = {
  students: ['stu-aarav', 'stu-diya', 'stu-karan', 'stu-ishita', 'stu-vivaan'],
  notifications: ['ntf-001', 'ntf-002', 'ntf-003', 'ntf-004'],
};

await withDatabaseSeed(async (models) => {
  const removed = {};
  // Workflows can create untagged records after a sample is seeded (for
  // example, a reminder or a login session). Remove records belonging to
  // sample students before removing their root records.
  const students = await models.students
    .find({
      $or: [{ seedType: 'sample' }, { _id: { $in: legacySampleIds.students } }],
    })
    .exec();
  const studentIds = students.map((student) => student._id);
  const notifications = await models.notifications
    .find({
      $or: [
        { seedType: 'sample' },
        { studentId: { $in: studentIds } },
        { _id: { $in: legacySampleIds.notifications } },
      ],
    })
    .exec();
  const notificationIds = notifications.map((notification) => notification._id);
  const messages = await models.mockMessages
    .find({
      $or: [{ notificationId: { $in: notificationIds } }, { studentId: { $in: studentIds } }],
    })
    .exec();
  const accountIds = [...new Set(messages.map((message) => String(message.accountId)))];
  const remove = async (name, filter) => {
    const result = await models[name].deleteMany(filter);
    if (result.deletedCount) removed[name] = (removed[name] || 0) + result.deletedCount;
  };
  await remove('mockMessages', {
    $or: [
      { seedType: 'sample' },
      { notificationId: { $in: notificationIds } },
      { studentId: { $in: studentIds } },
    ],
  });
  for (const name of [
    'payments',
    'onboardingTokens',
    'appAccessTokens',
    'otpChallenges',
    'sessions',
    'notifications',
    'studyLogs',
    'engagementDaily',
    'mentorSessions',
    'staffNotifications',
    'linkRequests',
    'contactIssues',
  ]) {
    await remove(name, { studentId: { $in: studentIds } });
  }
  const sampleCros = await models.croUsers.find({ seedType: 'sample' }).exec();
  await remove('sessions', { role: 'cro', croId: { $in: sampleCros.map((cro) => cro._id) } });
  // Keep receiver accounts that still contain messages from other workflows.
  for (const accountId of accountIds) {
    if (!(await models.mockMessages.findOne({ accountId }))) {
      await remove('mockAccounts', { _id: accountId, seedType: 'sample' });
    }
  }
  const sampleAccounts = await models.mockAccounts.find({ seedType: 'sample' }).exec();
  for (const account of sampleAccounts) {
    if (!(await models.mockMessages.findOne({ accountId: account._id }))) {
      await remove('mockAccounts', { _id: account._id, seedType: 'sample' });
    }
  }
  for (const [name, model] of Object.entries(models)) {
    if (name === 'mockAccounts') continue;
    const legacyIds = legacySampleIds[name] || [];
    const filter = legacyIds.length
      ? { $or: [{ seedType: 'sample' }, { _id: { $in: legacyIds } }] }
      : { seedType: 'sample' };
    const result = await model.deleteMany(filter);
    if (result.deletedCount) removed[name] = (removed[name] || 0) + result.deletedCount;
  }

  const total = Object.values(removed).reduce((sum, count) => sum + count, 0);
  console.log(
    total
      ? `Removed ${total} sample records: ${Object.entries(removed)
          .map(([name, count]) => `${name}=${count}`)
          .join(
            ', ',
          )}. Required templates, questions, configuration, and untagged records were left in place.`
      : 'No removable sample records were found. Required app data was left in place.',
  );
});
