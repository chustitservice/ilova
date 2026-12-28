/**
 * CRM bazasidagi o'zgarishlarni kuzatadi (MongoDB change streams) va ota-onaga push yuboradi:
 *  - attendances: Hikvision webhook yangi IN/OUT voqeasi yozganda
 *  - grades: o'qituvchi yangi baho qo'yganda
 *
 * Kuzatuv faqat o'qiydi. Qayerda to'xtagani (resume token) ilovaning "app_state"
 * kolleksiyasida saqlanadi — server qayta ishga tushsa, o'tkazib yuborilgan voqealar ham yuboriladi.
 */
import mongoose from 'mongoose';

import { claimOnce, sendPush, tokensForStudent } from './push.js';
import { splitName } from './repo.js';

const col = (n) => mongoose.connection.db.collection(n);
/** Bundan eski voqealar uchun xabar yubormaymiz (masalan, server uzoq o'chib turgan bo'lsa). */
const MAX_AGE_MS = 30 * 60_000;
/** Baho va vazifa ertasigacha foydali, undan eskisi — server o'chiq turganda yig'ilib qolgan navbat. */
const MAX_DOC_AGE_MS = 24 * 60 * 60_000;

/** Hujjat yaratilgan vaqt: createdAt, bo'lmasa ObjectId ichidagi vaqt. Aniqlab bo'lmasa — eski emas. */
export function isStaleDoc(doc, now = Date.now()) {
  const at = doc.createdAt ? new Date(doc.createdAt).getTime() : doc._id?.getTimestamp?.().getTime();
  return Number.isFinite(at) && now - at > MAX_DOC_AGE_MS;
}

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

async function studentByHik(hik) {
  return col('students').findOne({
    status: 'active',
    $or: [{ hikvisionEmployeeId: hik }, { alternateHikvisionIds: hik }],
  });
}

async function notify(student, { title, body, url }) {
  const tokens = await tokensForStudent(student._id);
  if (!tokens.length) return { sent: 0 };
  const data = { url, studentId: String(student._id) };
  return sendPush(tokens.map((to) => ({ to, title, body, data })));
}

/** Bitta attendances hujjatidagi yangi voqealar uchun xabar. Test uchun eksport qilingan. */
export async function handleAttendanceDoc(doc, now = Date.now()) {
  if (!doc || doc.role !== 'student') return [];
  const fresh = (doc.events ?? []).filter((e) => now - new Date(e.timestamp).getTime() < MAX_AGE_MS);
  if (!fresh.length) return [];
  const student = await studentByHik(doc.hikvisionEmployeeId);
  if (!student) return [];
  const name = splitName(student.name).firstName;
  const out = [];
  for (const e of fresh) {
    if (!(await claimOnce(`att:${doc._id}:${e._id ?? e.timestamp}`))) continue;
    const at = new Date(e.timestamp);
    const r = await notify(student, e.type === 'IN'
      ? { title: `${name} maktabga keldi`, body: `${hhmm(at)} da, Face ID orqali qayd etildi.`, url: '/davomat' }
      : { title: `${name} maktabdan chiqdi`, body: `${hhmm(at)} da, Face ID orqali qayd etildi.`, url: '/davomat' });
    out.push({ type: e.type, ...r });
  }
  return out;
}

/** Ilovada yangi uy vazifasi berilganda — sinfdagi barcha ota-onalarga. */
export async function handleHomeworkDoc(doc) {
  if (!doc?.className || isStaleDoc(doc)) return null;
  if (!(await claimOnce(`hw:${doc._id}`))) return null;
  const students = await col('students').find({ className: doc.className, status: 'active' }, { projection: { name: 1 } }).toArray();
  let sent = 0;
  for (const s of students) {
    const r = await notify(s, {
      title: `${splitName(s.name).firstName}: yangi vazifa — ${doc.subject}`,
      body: doc.title,
      url: '/vazifa',
    });
    sent += r?.sent ?? 0;
  }
  return { sent };
}

export async function handleGradeDoc(doc) {
  if (!doc?.studentId || isStaleDoc(doc)) return null;
  if (!(await claimOnce(`grade:${doc._id}`))) return null;
  const student = await col('students').findOne({ _id: doc.studentId, status: 'active' });
  if (!student) return null;
  const name = splitName(student.name).firstName;
  return notify(student, {
    title: `${name}: ${doc.subject} — ${doc.value}`,
    body: doc.comment || 'Yangi baho qo‘yildi.',
    url: '/baholar',
  });
}

async function loadResume(key) {
  return (await col('app_state').findOne({ _id: key }))?.resumeToken;
}
async function saveResume(key, resumeToken) {
  await col('app_state').updateOne({ _id: key }, { $set: { resumeToken, at: new Date() } }, { upsert: true });
}

function watch(collection, pipeline, onDoc) {
  const key = `watch:${collection}`;
  let stream;
  let stopped = false;

  const start = async () => {
    if (stopped) return;
    const resumeAfter = await loadResume(key).catch(() => undefined);
    try {
      stream = col(collection).watch(pipeline, { fullDocument: 'updateLookup', ...(resumeAfter ? { resumeAfter } : {}) });
    } catch (e) {
      console.error(`[watch] ${collection} ochilmadi:`, e.message);
      return setTimeout(start, 10_000);
    }
    console.log(`[watch] ${collection} kuzatilmoqda${resumeAfter ? ' (davomidan)' : ''}`);
    stream.on('change', async (ch) => {
      try {
        await onDoc(ch.fullDocument);
        await saveResume(key, ch._id);
      } catch (e) {
        console.error(`[watch] ${collection} voqeasi:`, e.message);
      }
    });
    stream.on('error', async (e) => {
      console.error(`[watch] ${collection} uzildi:`, e.message);
      await stream.close().catch(() => {});
      // Resume token eskirgan bo'lsa (oplog tozalangan) — boshidan boshlaymiz
      if (e.code === 286 || /resume/i.test(e.message)) await col('app_state').deleteOne({ _id: key }).catch(() => {});
      setTimeout(start, 5_000);
    });
  };

  start();
  return () => {
    stopped = true;
    stream?.close();
  };
}

export function startWatchers() {
  const stops = [
    watch('attendances', [{ $match: { operationType: { $in: ['insert', 'update', 'replace'] } } }], (d) => handleAttendanceDoc(d)),
    watch('grades', [{ $match: { operationType: 'insert' } }], handleGradeDoc),
    // O'qituvchi ilovada qo'ygan baho va bergan vazifa
    watch('app_grades', [{ $match: { operationType: 'insert' } }], handleGradeDoc),
    watch('app_homeworks', [{ $match: { operationType: 'insert' } }], handleHomeworkDoc),
  ];
  return () => stops.forEach((s) => s());
}
