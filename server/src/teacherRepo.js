/**
 * O'qituvchi ilovasi va uy vazifalari uchun ma'lumotlar.
 *
 * O'qish: CRM'ning employees / people (o'qituvchi telefoni), schedules, students, homeworks.
 * Yozish: faqat ilovaning o'z kolleksiyalari — app_grades va app_homeworks.
 * CRM kolleksiyalariga hech narsa yozilmaydi (repo.js dagi qoida saqlanadi).
 */
import mongoose from 'mongoose';

import { memberClassesOf, scheduleClassOf, splitName, ymd } from './repo.js';

const col = (name) => mongoose.connection.db.collection(name);
const { ObjectId } = mongoose.Types;

const phoneRe = (phone) => {
  const digits = phone.replace(/\D/g, '').slice(-9);
  return digits.length === 9 ? new RegExp(digits.split('').join('\\D*') + '$') : null;
};
const fullName = (name) => {
  const n = splitName(name);
  return [n.firstName, n.lastName].filter(Boolean).join(' ');
};

// ---------- o'qituvchi ----------
const teacherCache = new Map(); // phone -> { at, teacher }

/**
 * Telefon bo'yicha o'qituvchi. CRM'da o'qituvchi employees yoki people da bo'ladi,
 * dars jadvali esa ularga teacherId (yoki teacherName) orqali bog'langan.
 * Jadvalda darsi bo'lmagan va o'qituvchi rolida bo'lmagan xodim o'qituvchi hisoblanmaydi.
 */
export async function teacherByPhone(phone) {
  const hit = teacherCache.get(phone);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.teacher;
  const re = phoneRe(phone);
  if (!re) return null;
  const q = { phone: re, role: { $ne: 'student' } };
  const [emps, people] = await Promise.all([
    col('employees').find(q, { projection: { name: 1, role: 1, status: 1 } }).toArray(),
    col('people').find(q, { projection: { name: 1, role: 1, status: 1 } }).toArray(),
  ]);
  const docs = [...emps, ...people].filter((d) => d.name && d.status !== 'inactive' && d.status !== 'fired');
  if (!docs.length) return null;
  const ids = docs.map((d) => d._id);
  const names = [...new Set(docs.map((d) => d.name.trim()))];
  const lessons = await col('schedules').countDocuments({ $or: [{ teacherId: { $in: ids } }, { teacherName: { $in: names } }] });
  if (!lessons && !docs.some((d) => d.role === 'teacher')) return null;
  const teacher = { _id: String(docs[0]._id), fullName: fullName(docs[0].name), phone, ids, names };
  teacherCache.set(phone, { at: Date.now(), teacher });
  return teacher;
}

export const toTeacherDto = (t) => ({ _id: t._id, fullName: t.fullName, phone: t.phone });

const scheduleQuery = (t) => ({ $or: [{ teacherId: { $in: t.ids } }, { teacherName: { $in: t.names } }] });

export async function teacherSchedule(t) {
  const rows = await col('schedules').find(scheduleQuery(t)).sort({ day: 1, startTime: 1 }).toArray();
  const days = new Map();
  for (const r of rows) {
    if (!days.has(r.day)) days.set(r.day, []);
    days.get(r.day).push({
      start: r.startTime,
      end: r.endTime,
      subject: r.subject,
      className: r.className,
      room: r.room && r.room !== r.className ? r.room : undefined,
    });
  }
  return [...days.entries()].map(([weekday, lessons]) => ({ weekday, lessons }));
}

/** O'qituvchi shu sinfda shu fandan dars beradimi (subject berilmasa — shu sinfda biror dars). */
export async function teaches(t, className, subject) {
  const q = { ...scheduleQuery(t), className, ...(subject ? { subject } : {}) };
  return !!(await col('schedules').findOne(q, { projection: { _id: 1 } }));
}

export async function classStudents(className) {
  // Birlashgan sinf ("10-11-blue") bo'lsa — uning a'zo sinflari o'quvchilari ham
  const rows = await col('students')
    .find({ className: { $in: memberClassesOf(className) }, status: 'active' }, { projection: { name: 1 } })
    .toArray();
  return rows
    .map((s) => ({ _id: String(s._id), ...splitName(s.name) }))
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
}

// ---------- ilovada qo'yilgan baholar (app_grades) ----------
const quarterOf = (date) => {
  const m = Number(date.slice(5, 7));
  if (m >= 9 && m <= 10) return 1;
  if (m >= 11) return 2;
  if (m <= 3) return 3;
  return 4;
};

export const appGradeDto = (g) => ({
  _id: `app-${g._id}`,
  studentId: String(g.studentId),
  subject: g.subject,
  value: g.value,
  date: g.date,
  kind: g.kind ?? 'dars',
  teacher: g.teacherName ?? '',
  comment: g.comment || undefined,
  quarter: quarterOf(g.date),
});

export async function appGradesForStudent(studentId, limit = 0) {
  const cur = col('app_grades').find({ studentId }).sort({ date: -1, updatedAt: -1 });
  if (limit) cur.limit(limit);
  return (await cur.toArray()).map(appGradeDto);
}

export const GRADE_KINDS = ['dars', 'uy vazifasi', 'nazorat', 'imtihon'];

export async function classGrades(className, subject, date, kind = 'dars') {
  const rows = await col('app_grades').find({ className, subject, date, kind }).toArray();
  return rows.map(appGradeDto);
}

/** Bitta o'quvchiga bitta fan, kun va baho turi uchun bitta baho: qayta qo'yilsa — almashtiriladi. */
export async function saveGrade(t, { studentId, className, subject, value, date, kind = 'dars', comment }) {
  const now = new Date();
  const doc = await col('app_grades').findOneAndUpdate(
    { studentId: new ObjectId(studentId), subject, date, kind },
    {
      $set: { className, value, comment: comment || null, teacherKey: t.phone, teacherName: t.fullName, updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true, returnDocument: 'after' },
  );
  return appGradeDto(doc);
}

/** Faqat o'zi qo'ygan bahoni o'chira oladi. id: "app-<ObjectId>" */
export async function removeGrade(t, id) {
  const raw = String(id).replace(/^app-/, '');
  if (!ObjectId.isValid(raw)) return false;
  const r = await col('app_grades').deleteOne({ _id: new ObjectId(raw), teacherKey: t.phone });
  return r.deletedCount === 1;
}

// ---------- uy vazifalari ----------
const day10 = (v) => (v instanceof Date ? ymd(v) : String(v ?? '').slice(0, 10));

const crmTeacherNames = new Map();
async function crmTeacherName(ids) {
  const missing = [...new Set(ids.filter(Boolean).map(String))].filter((k) => !crmTeacherNames.has(k) && ObjectId.isValid(k));
  if (missing.length) {
    const users = await col('users')
      .find({ _id: { $in: missing.map((k) => new ObjectId(k)) } }, { projection: { fullName: 1, username: 1 } })
      .toArray();
    missing.forEach((k) => {
      const u = users.find((x) => String(x._id) === k);
      crmTeacherNames.set(k, u?.fullName ?? u?.username ?? '');
    });
  }
  return (id) => (id ? crmTeacherNames.get(String(id)) ?? '' : '');
}

const appHomeworkDto = (h, mine = false) => ({
  _id: `app-${h._id}`,
  className: h.className,
  subject: h.subject,
  title: h.title,
  description: h.description || undefined,
  date: h.date,
  dueDate: h.dueDate,
  teacher: h.teacherName ?? '',
  ...(mine ? { mine: true } : {}),
});

/** Sinfga berilgan vazifalar: CRM'dagi (homeworks) va ilovada berilganlar (app_homeworks), oxirgi 30 kun. */
export async function homeworkForClass(studentClass) {
  // O'quvchi sinfi va jadvaldagi birlashgan nomi ("10-blue" va "10-11-blue")
  const className = { $in: [...new Set([studentClass, await scheduleClassOf(studentClass)])] };
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const from = ymd(since);
  const [crm, app] = await Promise.all([
    col('homeworks').find({ className, $or: [{ dueDate: { $gte: from } }, { date: { $gte: from } }] }).limit(200).toArray(),
    col('app_homeworks').find({ className, dueDate: { $gte: from } }).limit(200).toArray(),
  ]);
  const name = await crmTeacherName(crm.map((h) => h.teacherId));
  const list = [
    ...crm.map((h) => ({
      _id: String(h._id),
      className: h.className,
      subject: h.subject,
      title: h.title,
      description: h.description || undefined,
      date: day10(h.date ?? h.createdAt),
      dueDate: day10(h.dueDate ?? h.date),
      teacher: name(h.teacherId),
    })),
    ...app.map((h) => appHomeworkDto(h)),
  ];
  return list.sort((a, b) => (a.dueDate < b.dueDate ? 1 : -1));
}

export async function teacherHomework(t) {
  const rows = await col('app_homeworks').find({ teacherKey: t.phone }).sort({ date: -1, createdAt: -1 }).limit(100).toArray();
  return rows.map((h) => appHomeworkDto(h, true));
}

export async function addHomework(t, { className, subject, title, description, dueDate }) {
  const doc = {
    className,
    subject,
    title,
    description: description || null,
    date: ymd(new Date()),
    dueDate,
    teacherKey: t.phone,
    teacherName: t.fullName,
    createdAt: new Date(),
  };
  const r = await col('app_homeworks').insertOne(doc);
  return appHomeworkDto({ ...doc, _id: r.insertedId }, true);
}

export async function removeHomework(t, id) {
  const raw = String(id).replace(/^app-/, '');
  if (!ObjectId.isValid(raw)) return false;
  const r = await col('app_homeworks').deleteOne({ _id: new ObjectId(raw), teacherKey: t.phone });
  return r.deletedCount === 1;
}
