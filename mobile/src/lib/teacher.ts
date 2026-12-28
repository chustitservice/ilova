import type { TeacherDay } from '@/api/types';
import { addDays, ymd } from './time';

export interface ClassSubject {
  className: string;
  subject: string;
}

export const pairKey = (p: ClassSubject) => `${p.className}|${p.subject}`;

/** O'qituvchi dars beradigan sinf + fan juftliklari, jadvaldagi tartibda. */
export function classSubjects(days: TeacherDay[]): ClassSubject[] {
  const seen = new Map<string, ClassSubject>();
  for (const d of days) {
    for (const l of d.lessons) {
      const p = { className: l.className, subject: l.subject };
      if (!seen.has(pairKey(p))) seen.set(pairKey(p), p);
    }
  }
  return [...seen.values()].sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }) || a.subject.localeCompare(b.subject));
}

/** Shu sinf va fan bo'yicha keyingi dars kuni (bugundan keyin). Topilmasa — ertangi ish kuni. */
export function nextLessonDate(days: TeacherDay[], p: ClassSubject, now = new Date()): string {
  for (let i = 1; i <= 14; i++) {
    const d = addDays(now, i);
    const day = days.find((x) => x.weekday === d.getDay());
    if (day?.lessons.some((l) => l.className === p.className && l.subject === p.subject)) return ymd(d);
  }
  let d = addDays(now, 1);
  while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, 1);
  return ymd(d);
}

/** Bugundan boshlab keyingi n ta ish kuni (Du–Ju). */
export function nextSchoolDays(n: number, now = new Date(), from = 1): Date[] {
  const out: Date[] = [];
  for (let i = from; out.length < n && i < 30; i++) {
    const d = addDays(now, i);
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push(d);
  }
  return out;
}

/** Bugun va oldingi n-1 ta ish kuni — baho qo'yish uchun. */
export function recentSchoolDays(n: number, now = new Date()): Date[] {
  const out: Date[] = [];
  for (let i = 0; out.length < n && i < 30; i++) {
    const d = addDays(now, -i);
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push(d);
  }
  return out;
}
