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
  { _id: 'stu-aarav', name: 'Aarav Sharma', email: 'aarav.sharma@alcovia.edu', parent: 'Meera Sharma', parentPhone: '+919876543210', stage: 'Active', cro: 'Rohit Kumar', lastActivity: 'Today, 9:14 AM', nextAction: 'Review progress and suggest next module', createdAt: now },
  { _id: 'stu-diya', name: 'Diya Singh', email: 'diya.singh@alcovia.edu', parent: 'Anjali Singh', parentPhone: '+919876543211', stage: 'Parent onboarding', cro: 'Neha Iyer', lastActivity: '2 hours ago', nextAction: 'Help complete profile & goals', createdAt: now },
  { _id: 'stu-karan', name: 'Karan Mehta', email: 'karan.mehta@alcovia.edu', parent: 'Ritu Mehta', parentPhone: '+919876543212', stage: 'Needs attention', cro: 'Rohit Kumar', lastActivity: '7 days ago', nextAction: 'Follow up on 7-day inactivity', createdAt: now },
  { _id: 'stu-ishita', name: 'Ishita Rao', email: 'ishita.rao@alcovia.edu', parent: 'Kavya Rao', parentPhone: '+919876543213', stage: 'Active', cro: 'Ananya Desai', lastActivity: 'Yesterday', nextAction: 'Share advanced learning resources', createdAt: now },
  { _id: 'stu-vivaan', name: 'Vivaan Khanna', email: 'vivaan.khanna@alcovia.edu', parent: 'Pooja Khanna', parentPhone: '+919876543214', stage: 'App install', cro: 'Neha Iyer', lastActivity: '1 day ago', nextAction: 'Nudge to start first activity', createdAt: now }
];
const notifications = [
  { _id: 'ntf-001', studentId: 'stu-diya', student: 'Diya Singh', channel: 'WhatsApp', template: 'Parent onboarding link', status: 'Delivered', sentAt: new Date(now - 1000 * 60 * 42) },
  { _id: 'ntf-002', studentId: 'stu-diya', student: 'Diya Singh', channel: 'Email', template: 'Parent onboarding link', status: 'Delivered', sentAt: new Date(now - 1000 * 60 * 42) },
  { _id: 'ntf-003', studentId: 'stu-vivaan', student: 'Vivaan Khanna', channel: 'SMS', template: 'App download link', status: 'Queued', sentAt: new Date(now - 1000 * 60 * 6) },
  { _id: 'ntf-004', studentId: 'stu-karan', student: 'Karan Mehta', channel: 'Email', template: 'Daily study reminder', status: 'Failed', sentAt: new Date(now - 1000 * 60 * 18), error: 'Address bounced' }
];
const settings = { _id: 'automation', timezone: 'Asia/Kolkata', quietHours: { start: '20:00', end: '08:00' }, reminderIntervalHours: 4, maxReminders: 3, services: { email: true, sms: true, whatsapp: true }, escalation: 'Notify assigned CRO after the final reminder' };
await Promise.all([
  db.collection('students').createIndex({ email: 1 }, { unique: true }),
  db.collection('notifications').createIndex({ studentId: 1, sentAt: -1 }),
  db.collection('students').deleteMany({}), db.collection('notifications').deleteMany({}),
  db.collection('settings').deleteMany({})
]);
await db.collection('students').insertMany(students);
await db.collection('notifications').insertMany(notifications);
await db.collection('settings').insertOne(settings);
console.log('Seeded 5 students, 4 notifications and automation settings into MongoDB.');
await client.close();
