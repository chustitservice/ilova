/**
 * Ilovaning o'z ma'lumotlarini kiritish: kunlik menyu va "qancha yedi" belgilari.
 * Bu ma'lumot CRM bazasida yo'q, shuning uchun alohida "app_menus" va "app_meallogs"
 * kolleksiyalariga yoziladi. Mavjud kolleksiyalarga tegilmaydi.
 * Sarlavha: x-api-key: INGEST_API_KEY
 */
import { Router } from 'express';
import mongoose from 'mongoose';

import { requireApiKey } from './auth.js';

export const ingestRouter = Router();
ingestRouter.use(requireApiKey);

const col = (n) => mongoose.connection.db.collection(n);
const asArray = (body) => (Array.isArray(body) ? body : [body]);
const KINDS = ['nonushta', 'tushlik', 'poldnik'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** POST /api/ingest/menus  { date: "2026-12-18", meals: [{ kind, time, dishes: [{ name, kcal, allergens }] }] } */
ingestRouter.post('/menus', async (req, res) => {
  const items = asArray(req.body);
  for (const m of items) {
    if (!DATE.test(m.date ?? '') || !Array.isArray(m.meals) || m.meals.some((x) => !KINDS.includes(x.kind))) {
      return res.status(400).json({ message: 'Format: { date: "YYYY-MM-DD", meals: [{ kind: nonushta|tushlik|poldnik, time, dishes }] }' });
    }
  }
  for (const m of items) await col('app_menus').updateOne({ date: m.date }, { $set: { meals: m.meals } }, { upsert: true });
  res.json({ saved: items.length });
});

/** POST /api/ingest/meal-logs  { studentId, date, kind, eaten: "full"|"half"|"none" } */
ingestRouter.post('/meal-logs', async (req, res) => {
  const items = asArray(req.body);
  for (const l of items) {
    if (!l.studentId || !DATE.test(l.date ?? '') || !KINDS.includes(l.kind) || !['full', 'half', 'none'].includes(l.eaten)) {
      return res.status(400).json({ message: 'Format: { studentId, date, kind, eaten: full|half|none }' });
    }
  }
  for (const l of items) {
    await col('app_meallogs').updateOne(
      { studentId: String(l.studentId), date: l.date, kind: l.kind },
      { $set: { eaten: l.eaten } },
      { upsert: true },
    );
  }
  res.json({ saved: items.length });
});
