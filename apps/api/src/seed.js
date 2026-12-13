import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { MongoClient } from 'mongodb';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });

if (!process.env.MONGODB_URI || process.env.MONGODB_URI.includes('<user>')) {
  console.error('Set MONGODB_URI in the root .env before seeding.');
  process.exit(1);
}

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
await client.connect();
const db = client.db(process.env.MONGODB_DB || 'alcovia');
const now = new Date();
const students = [
  { _id: 'stu-aarav', name: 'Aarav Sharma', email: 'aarav.sharma@alcovia.edu', parentName: 'Meera Sharma', parentEmail: 'meera.sharma@email.com', parentPhone: '+919876543210', stage: 'Active', cro: 'Rohit Kumar', nextAction: 'Review progress and suggest next module', createdAt: now, source: 'seed' },
  { _id: 'stu-diya', name: 'Diya Singh', email: 'diya.singh@alcovia.edu', parentName: 'Anjali Singh', parentEmail: 'anjali.singh@email.com', parentPhone: '+919876543211', stage: 'Parent onboarding', cro: 'Neha Iyer', nextAction: 'Help complete profile & goals', createdAt: now, source: 'seed' },
  { _id: 'stu-karan', name: 'Karan Mehta', email: 'karan.mehta@alcovia.edu', parentName: 'Ritu Mehta', parentEmail: 'ritu.mehta@email.com', parentPhone: '+919876543212', stage: 'Needs attention', cro: 'Rohit Kumar', nextAction: 'Follow up on 7-day inactivity', createdAt: now, source: 'seed' },
  { _id: 'stu-ishita', name: 'Ishita Rao', email: 'ishita.rao@alcovia.edu', parentName: 'Kavya Rao', parentEmail: 'kavya.rao@email.com', parentPhone: '+919876543213', stage: 'Active', cro: 'Ananya Desai', nextAction: 'Share advanced learning resources', createdAt: now, source: 'seed' },
  { _id: 'stu-vivaan', name: 'Vivaan Khanna', email: 'vivaan.khanna@alcovia.edu', parentName: 'Pooja Khanna', parentEmail: 'pooja.khanna@email.com', parentPhone: '+919876543214', stage: 'App install', cro: 'Neha Iyer', nextAction: 'Nudge to start first activity', createdAt: now, source: 'seed' }
];
const notifications = [
  { _id: 'ntf-001', studentId: 'stu-diya', student: 'Diya Singh', channel: 'WhatsApp', template: 'Parent onboarding link', status: 'Delivered', sentAt: new Date(now - 1000 * 60 * 42) },
  { _id: 'ntf-002', studentId: 'stu-diya', student: 'Diya Singh', channel: 'Email', template: 'Parent onboarding link', status: 'Delivered', sentAt: new Date(now - 1000 * 60 * 42) },
  { _id: 'ntf-003', studentId: 'stu-vivaan', student: 'Vivaan Khanna', channel: 'SMS', template: 'App download link', status: 'Queued', sentAt: new Date(now - 1000 * 60 * 6) },
  { _id: 'ntf-004', studentId: 'stu-karan', student: 'Karan Mehta', channel: 'Email', template: 'Daily study reminder', status: 'Failed', sentAt: new Date(now - 1000 * 60 * 18), error: 'Address bounced' }
];
const settings = { _id: 'automation', timezone: 'Asia/Kolkata', quietHours: { start: '20:00', end: '08:00' }, reminderIntervalHours: 4, maxReminders: 3, services: { email: { enabled: true, failNext: 0 }, sms: { enabled: true, failNext: 0 }, whatsapp: { enabled: true, failNext: 0 } }, escalation: 'Notify assigned CRO after the final reminder' };
await Promise.all([
  db.collection('notifications').createIndex({ studentId: 1, sentAt: -1 })
]);
for (const student of students) await db.collection('students').updateOne({ _id: student._id }, { $setOnInsert: student }, { upsert: true });
for (const notification of notifications) await db.collection('notifications').updateOne({ _id: notification._id }, { $setOnInsert: notification }, { upsert: true });
await db.collection('settings').updateOne({ _id: 'automation' }, { $setOnInsert: settings }, { upsert: true });
console.log('Demo records ensured without deleting existing workflow data.');
await client.close();
