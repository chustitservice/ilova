import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';

import { connectDb } from './db.js';
import { authRouter } from './routes/auth.js';
import { ingestRouter } from './routes/ingest.js';
import { parentRouter } from './routes/parent.js';
import { pushRouter } from './routes/push.js';
import { teacherRouter } from './routes/teacher.js';
import { privacyPage } from './privacy.js';
import { ensurePushIndexes } from './push.js';
import { startWatchers } from './watcher.js';

process.env.TZ ||= 'Asia/Tashkent';
// Mavjud CRM kolleksiyalarida hech qachon indeks yaratmaslik uchun
mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);

for (const k of ['MONGODB_URI', 'JWT_SECRET', 'INGEST_API_KEY']) {
  if (!process.env[k]) {
    console.error(`.env faylida ${k} yo'q. .env.example dan nusxa oling.`);
    process.exit(1);
  }
}

const app = express();
// Nginx/Caddy ortida haqiqiy IP X-Forwarded-For dan olinadi (kirish cheklovi uchun). Proksi soni.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
// Kirish ekrani uchun maktab nomi va dars vaqtlari (CRM settings) — tokensiz
app.get('/api/school', async (_req, res) => {
  const { settings } = await import('./repo.js');
  const s = await settings();
  res.json({ name: s.schoolName, startTime: s.startTime, endTime: s.endTime, lateThreshold: s.lateThreshold });
});
// Do'kon talab qiladigan ochiq sahifa
app.get('/maxfiylik', privacyPage);
app.use('/api/auth', authRouter);
app.use('/api/ingest', ingestRouter);
app.use('/api/push', pushRouter);
// parentRouter barcha /api so'rovlarida ota-ona tokenini talab qiladi — o'qituvchi yo'li undan oldin
app.use('/api/teacher', teacherRouter);
app.use('/api', parentRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Serverda xatolik yuz berdi.' });
});

await connectDb();
// Sozlamalarni oldindan yuklab qo'yamiz
await import('./repo.js').then((r) => r.settings());
await ensurePushIndexes();
// WATCH=off — kuzatuvni o'chirish (masalan, bir nechta nusxadan faqat bittasida yoqish uchun)
if (process.env.WATCH !== 'off') startWatchers();
const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`Maktab API: http://localhost:${port}`));
