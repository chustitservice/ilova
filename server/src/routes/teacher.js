/**
 * O'qituvchi ilovasi uchun API: o'z jadvali, sinfga baho qo'yish, uy vazifasi berish.
 * O'qituvchi faqat o'zi dars beradigan sinf va fanlar bo'yicha ishlay oladi.
 */
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import { filesConfigured, uploadTicket, verifiedFile } from '../files.js';
import { allow } from '../rateLimit.js';
import { studentById, ymd } from '../repo.js';
import {
  GRADE_KINDS, addHomework, classGrades, classStudents, removeGrade, removeHomework, saveGrade, teacherAttendanceMonth,
  teacherByPhone, teacherHomework, teacherSchedule, teaches, toTeacherDto,
} from '../teacherRepo.js';

export const teacherRouter = Router();

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** O'qituvchi tokenini tekshiradi. */
export async function requireTeacher(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let payload;
  try {
    payload = jwt.verify(token ?? '', process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Qayta kiring.' });
  }
  if (payload.role !== 'teacher') return res.status(403).json({ message: 'Bu bo‘lim faqat o‘qituvchilar uchun.' });
  const teacher = await teacherByPhone(payload.sub);
  if (!teacher) return res.status(401).json({ message: 'Qayta kiring.' });
  req.teacher = teacher;
  next();
}

teacherRouter.use(requireTeacher);

teacherRouter.get('/me', (req, res) => {
  res.json({ teacher: toTeacherDto(req.teacher) });
});

/** O'qituvchining so'nggi yozgan izohlari — qaysi telefondan kirsa ham bir xil (app_teacher_prefs). */
const prefs = () => mongoose.connection.db.collection('app_teacher_prefs');
const teacherKey = (t) => String(t._id ?? t.phone);

teacherRouter.get('/recent-comments', async (req, res) => {
  const doc = await prefs().findOne({ _id: teacherKey(req.teacher) });
  res.json(Array.isArray(doc?.recentComments) ? doc.recentComments : []);
});

teacherRouter.put('/recent-comments', async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items.map((x) => str(x, 200)).filter(Boolean).slice(0, 8) : [];
  await prefs().updateOne({ _id: teacherKey(req.teacher) }, { $set: { recentComments: items, updatedAt: new Date() } }, { upsert: true });
  res.json(items);
});

teacherRouter.get('/schedule', async (req, res) => {
  res.json(await teacherSchedule(req.teacher));
});

/** GET /api/teacher/attendance?month=2026-12 — faqat token egasining o'z davomati */
teacherRouter.get('/attendance', async (req, res) => {
  const month = String(req.query.month ?? '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ message: 'month YYYY-MM ko‘rinishida bo‘lishi kerak' });
  res.json(await teacherAttendanceMonth(req.teacher, month));
});

teacherRouter.get('/classes/:className/students', async (req, res) => {
  if (!(await teaches(req.teacher, req.params.className))) return res.status(403).json({ message: 'Siz bu sinfda dars bermaysiz.' });
  res.json(await classStudents(req.params.className));
});

teacherRouter.get('/classes/:className/grades', async (req, res) => {
  const subject = str(req.query.subject, 100);
  const date = String(req.query.date ?? '');
  const kind = GRADE_KINDS.includes(req.query.kind) ? req.query.kind : 'dars';
  if (!subject || !DATE.test(date)) return res.status(400).json({ message: 'subject va date (YYYY-MM-DD) kerak.' });
  if (!(await teaches(req.teacher, req.params.className, subject))) return res.status(403).json({ message: 'Siz bu sinfda bu fandan dars bermaysiz.' });
  res.json(await classGrades(req.params.className, subject, date, kind));
});

/** POST /api/teacher/grades { studentId, className, subject, value: 1..5, date, comment? } */
teacherRouter.post('/grades', async (req, res) => {
  const { studentId, className } = req.body ?? {};
  const subject = str(req.body?.subject, 100);
  const value = Number(req.body?.value);
  const date = String(req.body?.date ?? '');
  const comment = str(req.body?.comment, 300);
  const kind = GRADE_KINDS.includes(req.body?.kind) ? req.body.kind : 'dars';
  if (!mongoose.Types.ObjectId.isValid(studentId ?? '') || !className || !subject || !DATE.test(date) || ![1, 2, 3, 4, 5].includes(value)) {
    return res.status(400).json({ message: 'Format: { studentId, className, subject, value: 1..5, date: YYYY-MM-DD, comment? }' });
  }
  if (date > ymd(new Date())) return res.status(400).json({ message: 'Kelajakdagi kunga baho qo‘yib bo‘lmaydi.' });
  if (!(await teaches(req.teacher, className, subject))) return res.status(403).json({ message: 'Siz bu sinfda bu fandan dars bermaysiz.' });
  const student = await studentById(studentId);
  if (!student || student.className !== className || student.status !== 'active') {
    return res.status(400).json({ message: 'O‘quvchi bu sinfda topilmadi.' });
  }
  res.json(await saveGrade(req.teacher, { studentId, className, subject, value, date, kind, comment }));
});

/** POST /api/teacher/grades/bulk { className, subject, date, kind, items: [{ studentId, value, comment? }] } */
teacherRouter.post('/grades/bulk', async (req, res) => {
  const className = str(req.body?.className, 20);
  const subject = str(req.body?.subject, 100);
  const date = String(req.body?.date ?? '');
  const kind = GRADE_KINDS.includes(req.body?.kind) ? req.body.kind : 'dars';
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const valid = items.length > 0 && items.length <= 60 && items.every((it) =>
    mongoose.Types.ObjectId.isValid(it?.studentId ?? '') && [1, 2, 3, 4, 5].includes(Number(it?.value)));
  if (!className || !subject || !DATE.test(date) || !valid) {
    return res.status(400).json({ message: 'Format: { className, subject, date, kind, items: [{ studentId, value: 1..5, comment? }] } (ko‘pi bilan 60 ta)' });
  }
  if (date > ymd(new Date())) return res.status(400).json({ message: 'Kelajakdagi kunga baho qo‘yib bo‘lmaydi.' });
  if (!(await teaches(req.teacher, className, subject))) return res.status(403).json({ message: 'Siz bu sinfda bu fandan dars bermaysiz.' });
  const inClass = new Set((await classStudents(className)).map((s) => s._id));
  const outside = items.find((it) => !inClass.has(String(it.studentId)));
  if (outside) return res.status(400).json({ message: 'Ro‘yxatdagi o‘quvchilardan biri bu sinfda topilmadi.' });
  const saved = [];
  for (const it of items) {
    saved.push(await saveGrade(req.teacher, { studentId: String(it.studentId), className, subject, value: Number(it.value), date, kind, comment: str(it.comment, 300) }));
  }
  res.json(saved);
});

teacherRouter.delete('/grades/:id', async (req, res) => {
  if (!(await removeGrade(req.teacher, req.params.id))) return res.status(404).json({ message: 'Baho topilmadi.' });
  res.json({ ok: true });
});

teacherRouter.get('/homework', async (req, res) => {
  res.json(await teacherHomework(req.teacher));
});

/** POST /api/teacher/uploads { type: 'image'|'pdf' } — faylni to'g'ridan-to'g'ri Cloudinary'ga yuklash uchun ruxsat */
teacherRouter.post('/uploads', (req, res) => {
  if (!filesConfigured()) {
    console.error('[fayl] CLOUDINARY_* sozlanmagan.');
    return res.status(503).json({ message: 'Fayl biriktirish hozircha ishlamayapti. Vazifani faylsiz bering yoki ma’muriyatga murojaat qiling.' });
  }
  if (!allow(`upload:${req.teacher.phone}`, 60, 60 * 60_000)) return res.status(429).json({ message: 'Fayllar ko‘p yuklandi. Birozdan keyin urinib ko‘ring.' });
  const ticket = uploadTicket(req.body?.type);
  if (!ticket) return res.status(400).json({ message: 'Faqat rasm yoki PDF biriktirish mumkin.' });
  res.json(ticket);
});

/** POST /api/teacher/homework { className, subject, title, description?, dueDate, file?: { type, publicId, version, signature } } */
teacherRouter.post('/homework', async (req, res) => {
  const className = str(req.body?.className, 20);
  const subject = str(req.body?.subject, 100);
  const title = str(req.body?.title, 120);
  const description = str(req.body?.description, 1000);
  const dueDate = String(req.body?.dueDate ?? '');
  if (!className || !subject || title.length < 3 || !DATE.test(dueDate)) {
    return res.status(400).json({ message: 'Format: { className, subject, title (kamida 3 harf), description?, dueDate: YYYY-MM-DD }' });
  }
  if (dueDate < ymd(new Date())) return res.status(400).json({ message: 'Topshirish muddati o‘tgan kun bo‘lishi mumkin emas.' });
  if (!(await teaches(req.teacher, className, subject))) return res.status(403).json({ message: 'Siz bu sinfda bu fandan dars bermaysiz.' });
  const file = req.body?.file ? verifiedFile(req.body.file) : undefined;
  if (file === null) return res.status(400).json({ message: 'Biriktirilgan fayl tasdiqlanmadi. Uni qayta tanlang.' });
  res.json(await addHomework(req.teacher, { className, subject, title, description, dueDate, file }));
});

teacherRouter.delete('/homework/:id', async (req, res) => {
  if (!(await removeHomework(req.teacher, req.params.id))) return res.status(404).json({ message: 'Vazifa topilmadi.' });
  res.json({ ok: true });
});
