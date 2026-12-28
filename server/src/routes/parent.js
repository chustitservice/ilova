/**
 * Ota-ona ilovasi uchun API. Har bir so'rov faqat o'z farzandlari bo'yicha.
 */
import { Router } from 'express';

import {
  attendanceMonth, attendanceOn, gradesFor, homeworkDoneIds, menuFor, recentAttendanceEvents, recentInvoices,
  scheduleFor, setHomeworkDone, settings, toStudentDto, ymd,
} from '../repo.js';
import { homeworkForClass } from '../teacherRepo.js';
import { requireParent } from './auth.js';

export const parentRouter = Router();
parentRouter.use(requireParent);

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtSum = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' ');

parentRouter.get('/me', (req, res) => {
  res.json({ parent: req.parent, students: req.students.map(toStudentDto) });
});

parentRouter.param('studentId', (req, res, next, id) => {
  req.student = req.students.find((s) => String(s._id) === id);
  if (!req.student) return res.status(404).json({ message: 'O‘quvchi topilmadi.' });
  next();
});

async function noticesFor(student) {
  const dto = toStudentDto(student);
  const [events, grades, invoices] = await Promise.all([
    recentAttendanceEvents(student, 7),
    gradesFor(student, 5),
    recentInvoices(student),
  ]);
  const list = [
    ...events.map((e, i) => ({
      _id: `att-${e.at.getTime()}-${i}`,
      at: e.at.toISOString(),
      kind: 'attendance',
      read: ymd(e.at) !== ymd(new Date()),
      title: e.type === 'IN' ? `${dto.firstName} maktabga keldi` : `${dto.firstName} maktabdan chiqdi`,
      body: `${hhmm(e.at)} da, Face ID orqali qayd etildi.`,
    })),
    ...grades.map((g) => ({
      _id: `grade-${g._id}`,
      at: new Date(g.date + 'T12:00:00').toISOString(),
      kind: 'grade',
      read: true,
      title: `${g.subject}: ${g.value}`,
      body: g.comment ?? (g.teacher ? `${g.teacher} baho qo‘ydi.` : undefined),
    })),
    ...invoices.map((inv) => {
      const left = (inv.amount ?? 0) - (inv.discountAmount ?? 0) - (inv.paidAmount ?? 0);
      return {
        _id: `inv-${inv._id}`,
        at: new Date(inv.updatedAt ?? inv.createdAt).toISOString(),
        kind: 'payment',
        read: inv.status === 'paid',
        title: inv.status === 'paid' ? `${inv.title}: to‘langan` : `${inv.title}: ${fmtSum(left)} so‘m to‘lanmagan`,
        body: inv.status === 'paid' ? undefined : `To‘lov muddati: ${ymd(new Date(inv.dueDate))}.`,
      };
    }),
  ];
  return list.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 40);
}

parentRouter.get('/students/:studentId/today', async (req, res) => {
  const now = new Date();
  const s = req.student;
  const [attendance, schedule, menu, recentGrades, notices, school] = await Promise.all([
    attendanceOn(s, ymd(now)),
    scheduleFor(s.className),
    menuFor(s, ymd(now)),
    gradesFor(s, 4),
    noticesFor(s),
    settings(),
  ]);
  res.json({
    student: toStudentDto(s),
    attendance,
    schedule: schedule.find((d) => d.weekday === now.getDay())?.blocks ?? [],
    menu,
    recentGrades,
    notices,
    school: { name: school.schoolName, startTime: school.startTime, endTime: school.endTime, lateThreshold: school.lateThreshold },
  });
});

parentRouter.get('/students/:studentId/attendance', async (req, res) => {
  const month = String(req.query.month ?? ymd(new Date()).slice(0, 7));
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ message: 'month YYYY-MM ko‘rinishida bo‘lishi kerak' });
  res.json(await attendanceMonth(req.student, month));
});

parentRouter.get('/students/:studentId/menu', async (req, res) => {
  const date = String(req.query.date ?? ymd(new Date()));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ message: 'date YYYY-MM-DD ko‘rinishida bo‘lishi kerak' });
  res.json(await menuFor(req.student, date));
});

parentRouter.get('/students/:studentId/grades', async (req, res) => {
  res.json(await gradesFor(req.student));
});

parentRouter.get('/students/:studentId/schedule', async (req, res) => {
  res.json(await scheduleFor(req.student.className));
});

parentRouter.get('/students/:studentId/homework', async (req, res) => {
  const [list, done] = await Promise.all([homeworkForClass(req.student.className), homeworkDoneIds(req.student._id)]);
  res.json(list.map((h) => ({ ...h, done: done.has(h._id) })));
});

/** POST /api/students/:id/homework/:hwId/done  { done: true|false } — ota-ona belgilashi MongoDB'da saqlanadi */
parentRouter.post('/students/:studentId/homework/:hwId/done', async (req, res) => {
  const hwId = String(req.params.hwId).slice(0, 64);
  if (!/^[\w-]+$/.test(hwId)) return res.status(400).json({ message: 'Vazifa raqami noto‘g‘ri.' });
  await setHomeworkDone(req.student._id, hwId, req.body?.done !== false, req.parent.phone);
  res.json({ ok: true });
});

parentRouter.get('/students/:studentId/notices', async (req, res) => {
  res.json(await noticesFor(req.student));
});
