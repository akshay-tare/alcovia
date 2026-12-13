import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';

const app = express();
dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });
app.use(cors({ origin: [/localhost:\d+$/] }));
app.use(express.json());

let client;
let db;
if (process.env.MONGODB_URI && !process.env.MONGODB_URI.includes('<user>')) {
  client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    db = client.db(process.env.MONGODB_DB || 'alcovia');
    console.log('MongoDB connected');
  } catch (error) {
    console.error('MongoDB unavailable; check the local URI, Atlas network access, and credentials.');
  }
} else {
  console.log('MongoDB URI not configured; API is running in UI preview mode');
}

app.get('/health', (_req, res) => res.json({ status: 'ok', database: db ? 'connected' : 'disconnected' }));
app.get('/api/demo', async (_req, res) => {
  if (!db) return res.status(503).json({ error: 'MongoDB is not connected' });
  const [students, notifications, settings] = await Promise.all([
    db.collection('students').find().toArray(),
    db.collection('notifications').find().sort({ createdAt: -1 }).toArray(),
    db.collection('settings').findOne({ _id: 'automation' })
  ]);
  res.json({ students, notifications, settings });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Alcovia API listening on ${port}`));
