/**
 * Mavjud CRM bazasidan (attendance_db) o'qish va mobil ilova formatiga o'girish.
 *
 * MUHIM: bu fayl mavjud kolleksiyalarga (students, attendances, grades, schedules, users,
 * settings, invoices) faqat O'QISH uchun murojaat qiladi. Mongoose modellari ishlatilmaydi —
 * shuning uchun indeks yaratilmaydi va sxema o'zgarmaydi.
 * Ilovaning o'z ma'lumotlari (menyu, ovqat belgilari) alohida "app_" kolleksiyalarida.
 */
import mongoose from 'mongoose';

import { appGradesForStudent } from './teacherRepo.js';

const col = (name) => mongoose.connection.db.collection(name);
const { ObjectId } = mongoose.Types;

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toMin = (t) => {
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + (m || 0);
};
export const normalizePhone = (p = '') => {
  const d = String(p).replace(/\D/g, '');
  return d.length >= 9 ? '+' + (d.length === 9 ? '998' + d : d) : '';
};

// ---------- sozlamalar ----------
let settingsCache = null;
export async function settings() {
  if (!settingsCache) {
    settingsCache = (await col('settings').findOne({})) ?? {};
    setTimeout(() => (settingsCache = null), 5 * 60_000);
  }
  return {
    schoolName: settingsCache.schoolName ?? 'Maktab',
    startTime: settingsCache.startTime ?? '08:00',
    endTime: settingsCache.endTime ?? '17:00',
    lateThreshold: settingsCache.lateThreshold ?? process.env.LATE_AFTER ?? '08:30',
    phone: settingsCache.phone ?? '',
  };
}

// ---------- uy vazifasi "bajarildi" belgilari (ilovaning o'z kolleksiyasi) ----------
/** Ota-ona belgilagan vazifalar — farzand bo'yicha, ikkala ota-onada bir xil ko'rinadi. */
export async function homeworkDoneIds(studentId) {
  const rows = await col('app_hwdone').find({ studentId: String(studentId), done: true }, { projection: { homeworkId: 1 } }).toArray();
  return new Set(rows.map((r) => r.homeworkId));
}

export async function setHomeworkDone(studentId, homeworkId, done, by) {
  await col('app_hwdone').updateOne(
    { _id: `${studentId}:${homeworkId}` },
    { $set: { studentId: String(studentId), homeworkId: String(homeworkId), done: !!done, by, at: new Date() } },
    { upsert: true },
  );
}

// ---------- o'quvchi ----------
/** "Yusupov Husniddin" -> familiya + ism */
export function splitName(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return { firstName: parts[0] ?? '', lastName: '' };
  const cap = (s) => (s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s);
  return { lastName: cap(parts[0]), firstName: cap(parts.slice(1).join(' ')) };
}

export function toStudentDto(s) {
  const { firstName, lastName } = splitName(s.name);
  const parentPhone = normalizePhone(s.parentPhone);
  const contactPhone = parentPhone || normalizePhone(s.phone);
  return {
    _id: String(s._id),
    firstName,
    lastName,
    className: s.className,
    classTeacher: { name: '', phone: '' },
    birthDate: null,
    allergies: Array.isArray(s.allergies) ? s.allergies : [],
    pickupPersons: pickupPersonsOf(s, contactPhone),
    photoUrl: s.photoUrl || undefined,
  };
}

/**
 * CRM kartasida "olib ketishga ruxsat berilganlar" (pickupPersons, suratlari bilan) kiritilgan bo'lsa — o'sha.
 * Hali kiritilmagan bo'lsa — kartadagi ota-ona ismi.
 */
function pickupPersonsOf(s, contactPhone) {
  if (Array.isArray(s.pickupPersons) && s.pickupPersons.length) {
    return s.pickupPersons
      .filter((p) => p?.name)
      .map((p) => ({
        name: p.name,
        relation: p.relation ?? '',
        phone: normalizePhone(p.phone) || p.phone || '',
        photoUrl: typeof p.photoUrl === 'string' && p.photoUrl.startsWith('https://') ? p.photoUrl : undefined,
      }));
  }
  return s.parentName && s.parentName !== '-'
    ? [{ name: s.parentName, relation: 'Ota-onasi', phone: contactPhone }]
    : [];
}

/** Telefon raqami bo'yicha farzandlar: avval parentPhone, bo'lmasa o'quvchi kartasidagi phone. */
export async function studentsByPhone(phone) {
  const digits = phone.replace(/\D/g, '').slice(-9);
  if (digits.length < 9) return [];
  const re = new RegExp(digits.split('').join('\\D*') + '$');
  return col('students')
    .find({ status: 'active', $or: [{ parentPhone: re }, { phone: re }] })
    .toArray();
}

export async function studentById(id) {
  if (!ObjectId.isValid(id)) return null;
  return col('students').findOne({ _id: new ObjectId(id) });
}

const hikIds = (s) => [s.hikvisionEmployeeId, ...(s.alternateHikvisionIds ?? [])].filter(Boolean);

// ---------- davomat ----------
/** Bir kunlik yozuvdan kelish va ketish. Chiqib, yana kirgan bo'lsa — hali ketmagan hisoblanadi. */
export function arrivalOf(rec) {
  const ev = [...(rec.events ?? [])].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const ins = ev.filter((e) => e.type === 'IN');
  const outs = ev.filter((e) => e.type === 'OUT');
  const first = ins[0] ?? ev[0];
  const lastIn = ins.at(-1);
  const lastOut = outs.at(-1);
  const out = lastOut && (!lastIn || new Date(lastOut.timestamp) > new Date(lastIn.timestamp)) ? lastOut : null;
  return {
    firstTime: rec.firstCheckIn ?? first?.time,
    inAt: first ? new Date(first.timestamp).toISOString() : undefined,
    outAt: out ? new Date(out.timestamp).toISOString() : undefined,
  };
}

function dayFromRecord(date, rec, { today, late, hasData }) {
  const d = new Date(date + 'T00:00:00');
  const wd = d.getDay();
  if (wd === 0 || wd === 6) return { date, status: 'holiday' };
  if (date > today) return { date, status: 'future' };
  if (rec) {
    const { firstTime, inAt, outAt } = arrivalOf(rec);
    return { date, status: firstTime && toMin(firstTime) > toMin(late) ? 'late' : 'present', inAt, outAt };
  }
  if (date === today) return { date, status: 'future' };
  // Shu kuni maktab bo'yicha umuman yozuv bo'lmasa — qurilma ishlamagan, "kelmadi" demaymiz
  if (!hasData) return { date, status: 'nodata' };
  return { date, status: 'absent' };
}

/** month: "2026-12" */
export async function attendanceMonth(student, month) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  const from = `${month}-01`;
  const to = `${month}-${pad(last)}`;
  const [records, dataDays, { lateThreshold }] = await Promise.all([
    col('attendances').find({ hikvisionEmployeeId: { $in: hikIds(student) }, date: { $gte: from, $lte: to } }).toArray(),
    col('attendances').distinct('date', { role: 'student', date: { $gte: from, $lte: to } }),
    settings(),
  ]);
  const ctx = { today: ymd(new Date()), late: lateThreshold };
  const days = [];
  for (let d = 1; d <= last; d++) {
    const date = `${month}-${pad(d)}`;
    days.push(dayFromRecord(date, records.find((r) => r.date === date), { ...ctx, hasData: dataDays.includes(date) }));
  }
  return days;
}

export async function attendanceOn(student, date) {
  const [rec, anyToday, { lateThreshold }] = await Promise.all([
    col('attendances').findOne({ hikvisionEmployeeId: { $in: hikIds(student) }, date }),
    col('attendances').findOne({ role: 'student', date }, { projection: { _id: 1 } }),
    settings(),
  ]);
  const day = dayFromRecord(date, rec, { today: ymd(new Date()), late: lateThreshold, hasData: true });
  // Bugun turniketdan butun maktab bo'yicha birorta ham yozuv kelmagan bo'lsa — qurilma ishlamayapti
  if (!rec && !anyToday && day.status === 'future' && new Date().getHours() >= 9) return { date, status: 'nodata' };
  return day;
}

/** So'nggi kirish-chiqish voqealari — xabarlar ro'yxati uchun. */
export async function recentAttendanceEvents(student, days = 7) {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const recs = await col('attendances')
    .find({ hikvisionEmployeeId: { $in: hikIds(student) }, date: { $gte: ymd(since) } })
    .toArray();
  return recs.flatMap((r) => (r.events ?? []).map((e) => ({ type: e.type, at: new Date(e.timestamp) })));
}

// ---------- jadval ----------
// ---------- birlashgan sinflar ----------
// CRM jadvalida ba'zi sinflar birga yoziladi ("10-11-blue"), o'quvchi kartasida esa alohida ("10-blue", "11-blue").
let schedClassCache = null;
async function scheduleClassNames() {
  if (!schedClassCache || Date.now() - schedClassCache.at > 10 * 60_000) {
    schedClassCache = { at: Date.now(), names: await col('schedules').distinct('className') };
  }
  return schedClassCache.names;
}
const parseCombined = (name) => {
  const m = /^(\d+)-(\d+)-(.+)$/.exec(String(name));
  return m ? { from: Number(m[1]), to: Number(m[2]), section: m[3] } : null;
};

/** O'quvchi sinfi uchun jadvaldagi sinf nomi: "10-blue" -> "10-11-blue" (o'zi bo'lsa — o'zi). */
export async function scheduleClassOf(className) {
  const names = await scheduleClassNames();
  if (names.includes(className)) return className;
  const m = /^(\d+)-(.+)$/.exec(String(className));
  if (!m) return className;
  const grade = Number(m[1]);
  return (
    names.find((n) => {
      const k = parseCombined(n);
      return k && k.section === m[2] && grade >= k.from && grade <= k.to;
    }) ?? className
  );
}

/** Jadvaldagi sinf nomi bo'yicha o'quvchilar sinflari: "10-11-blue" -> ["10-11-blue", "10-blue", "11-blue"]. */
export function memberClassesOf(className) {
  const k = parseCombined(className);
  if (!k) return [className];
  const out = [className];
  for (let g = k.from; g <= k.to; g++) out.push(`${g}-${k.section}`);
  return out;
}

const scheduleCache = new Map(); // className -> { at, days }
export async function scheduleFor(studentClass) {
  const className = await scheduleClassOf(studentClass);
  const hit = scheduleCache.get(className);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.days;
  const days = await loadSchedule(className);
  scheduleCache.set(className, { at: Date.now(), days });
  return days;
}

async function loadSchedule(className) {
  const rows = await col('schedules').find({ className }).sort({ day: 1, period: 1 }).toArray();
  const days = new Map();
  for (const r of rows) {
    if (!days.has(r.day)) days.set(r.day, []);
    days.get(r.day).push({
      start: r.startTime,
      end: r.endTime,
      title: r.subject,
      kind: 'lesson',
      teacher: r.teacherName ?? undefined,
      room: r.room && r.room !== className ? r.room : undefined,
    });
  }
  return [...days.entries()].map(([weekday, blocks]) => ({ weekday, blocks }));
}

// ---------- baholar ----------
/** O'zbekiston o'quv yili: 1-chorak sen–okt, 2-chorak noy–dek, 3-chorak yan–mar, 4-chorak apr–iyun */
const quarterOf = (date) => {
  const m = Number(date.slice(5, 7));
  if (m >= 9 && m <= 10) return 1;
  if (m >= 11) return 2;
  if (m <= 3) return 3;
  return 4;
};

const teacherCache = new Map();
/** O'qituvchi ismlari — bitta so'rovda, keyin keshdan. */
async function loadTeachers(ids) {
  const missing = [...new Set(ids.filter(Boolean).map(String))].filter((k) => !teacherCache.has(k));
  if (missing.length) {
    const users = await col('users')
      .find({ _id: { $in: missing.map((k) => new ObjectId(k)) } }, { projection: { fullName: 1, username: 1 } })
      .toArray();
    missing.forEach((k) => {
      const u = users.find((x) => String(x._id) === k);
      teacherCache.set(k, u?.fullName ?? u?.username ?? '');
    });
  }
}
const teacherName = (id) => (id ? teacherCache.get(String(id)) ?? '' : '');

/** CRM baholari va o'qituvchi ilovada qo'ygan baholar (app_grades), yangisi birinchi. */
export async function gradesFor(student, limit = 0) {
  const cur = col('grades').find({ studentId: student._id }).sort({ date: -1, createdAt: -1 });
  if (limit) cur.limit(limit);
  const [rows, fromApp] = await Promise.all([cur.toArray(), appGradesForStudent(student._id, limit)]);
  await loadTeachers(rows.map((g) => g.teacherId));
  const crm = rows.map((g) => ({
    _id: String(g._id),
    studentId: String(g.studentId),
    subject: g.subject,
    value: g.value,
    date: g.date,
    kind: 'dars',
    teacher: teacherName(g.teacherId),
    comment: g.comment || undefined,
    quarter: quarterOf(g.date),
  }));
  const all = [...crm, ...fromApp].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return limit ? all.slice(0, limit) : all;
}

// ---------- menyu (ilovaning o'z kolleksiyasi) ----------
export async function menuFor(student, date) {
  const [menu, logs] = await Promise.all([
    col('app_menus').findOne({ date }),
    col('app_meallogs').find({ studentId: String(student._id), date }).toArray(),
  ]);
  return {
    date,
    meals: (menu?.meals ?? [])
      .filter((m) => ['nonushta', 'tushlik', 'poldnik'].includes(m.kind))
      .map((m) => ({
        kind: m.kind,
        time: m.time,
        imageUrl: httpsUrl(m.imageUrl),
        dishes: (m.dishes ?? []).filter((d) => d?.name).map((d) => ({
          name: d.name,
          kcal: typeof d.kcal === 'number' ? d.kcal : undefined,
          allergens: Array.isArray(d.allergens) ? d.allergens : [],
          imageUrl: httpsUrl(d.imageUrl),
        })),
        eaten: logs.find((l) => l.kind === m.kind)?.eaten,
      })),
  };
}

/** Faqat https rasm manzillari ilovaga uzatiladi. */
const httpsUrl = (u) => (typeof u === 'string' && u.startsWith('https://') ? u : undefined);

// ---------- to'lovlar ----------
export async function recentInvoices(student) {
  return col('invoices').find({ studentId: student._id }).sort({ month: -1 }).limit(2).toArray();
}
