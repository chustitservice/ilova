/**
 * API mijozi.
 *
 * EXPO_PUBLIC_API_URL o'rnatilgan bo'lsa — haqiqiy serverga (server/ papkasi, MongoDB) so'rov yuboradi.
 * Aks holda demo ma'lumotlar bilan ishlaydi. Ekranlar bu farqni bilmaydi.
 */
import Constants from 'expo-constants';

import { addDays, parseYmd, ymd } from '@/lib/time';
import * as mock from './mock';
import type {
  AttendanceDay, BulkGrade, ClassStudent, DayMenu, Grade, Homework, LocalFile, NewGrade, NewHomework, Notice, Parent, Role,
  ScheduleDay, Student, Teacher, TeacherDay, TodaySummary,
  SchoolInfo, UploadedFile,
} from './types';
import { uploadToCloudinary, type UploadTicket } from './upload';

// Avval .env (EXPO_PUBLIC_API_URL), bo'lmasa app.json -> expo.extra.apiUrl.
// app.json qiymati har qanday "expo start" bilan telefonga yetib boradi.
const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || (Constants.expoConfig?.extra?.apiUrl as string | undefined))?.replace(/\/$/, '');
// Barcha ma'lumot MongoDB'dan (server orqali) keladi.
// Demo ma'lumotlar FAQAT ataylab yoqilganda: EXPO_PUBLIC_DEMO=1 (dizayn sinovi uchun, bazaga yozmaydi).
// Server manzili sozlanmagan bo'lsa — demo emas, aniq xato ko'rsatiladi.
// Do'kon tekshiruvchisi kirganda ham (server { demo: true } qaytaradi) shu sessiya davomida yoqiladi.
const FORCE_DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
const DEMO_TOKENS = ['demo-token', 'demo-teacher'];
export let isDemo = FORCE_DEMO;
export const apiConfigured = !!BASE_URL;

let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
  isDemo = FORCE_DEMO || (!!token && DEMO_TOKENS.includes(token));
}

/** Token eskirsa (401) — sessiya avtomatik yopiladi va kirish ekrani ochiladi. */
let onUnauthorized: (() => void) | null = null;
export function setOnUnauthorized(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!BASE_URL) {
    throw new ApiError('Server manzili sozlanmagan. app.json → expo.extra.apiUrl yoki EXPO_PUBLIC_API_URL ni to‘ldiring.');
  }
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError('Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && authToken) onUnauthorized?.();
    throw new ApiError(body.message ?? `So‘rov bajarilmadi (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

const wait = (ms = 220) => new Promise((r) => setTimeout(r, ms));
/** Demo rejimdagi "bajarildi" belgilari (faqat xotirada). */
const demoDone = new Set<string>();

export const api = {
  /** devCode — faqat server ishlab chiqish rejimida (SMS ulanmaganda) qaytadi. */
  async requestCode(phone: string, role: Role = 'parent'): Promise<{ devCode?: string }> {
    if (isDemo) {
      await wait(500);
      return {};
    }
    return request('/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone, role }) });
  },

  async verifyTeacherCode(phone: string, code: string): Promise<{ token: string; teacher: Teacher }> {
    if (isDemo) {
      await wait(600);
      if (code.length !== 4) throw new ApiError('Kod 4 ta raqamdan iborat bo‘lishi kerak.');
      return { token: 'demo-teacher', teacher: { ...mock.teacher, phone } };
    }
    const r = await request<{ token: string; teacher: Teacher; demo?: boolean }>('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code, role: 'teacher' }) });
    return r.demo ? { token: 'demo-teacher', teacher: { ...mock.teacher, phone } } : r;
  },

  async verifyCode(phone: string, code: string): Promise<{ token: string; parent: Parent; students: Student[] }> {
    if (isDemo) {
      await wait(600);
      if (code.length !== 4) throw new ApiError('Kod 4 ta raqamdan iborat bo‘lishi kerak.');
      return { token: 'demo-token', parent: { ...mock.parent, phone }, students: mock.students };
    }
    const r = await request<{ token: string; parent: Parent; students: Student[]; demo?: boolean }>('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code }) });
    return r.demo ? { token: 'demo-token', parent: { ...mock.parent, phone }, students: mock.students } : r;
  },

  async registerPush(token: string, platform: string): Promise<void> {
    if (isDemo) return;
    await request('/push/register', { method: 'POST', body: JSON.stringify({ token, platform }) });
  },

  async unregisterPush(token: string): Promise<void> {
    if (isDemo) return;
    await request('/push/unregister', { method: 'POST', body: JSON.stringify({ token }) });
  },

  async me(): Promise<{ parent: Parent; students: Student[] }> {
    if (isDemo) {
      await wait();
      return { parent: mock.parent, students: mock.students };
    }
    return request('/me');
  },

  async today(studentId: string): Promise<TodaySummary> {
    if (isDemo) {
      await wait();
      const now = new Date();
      return {
        student: mock.students.find((s) => s._id === studentId)!,
        attendance: mock.attendanceOn(studentId, now, now),
        schedule: mock.scheduleOn(studentId, now),
        menu: mock.menuOn(now, now),
        recentGrades: mock.gradesFor(studentId, now).slice(0, 4),
        notices: mock.noticesFor(studentId, now),
      };
    }
    return request(`/students/${studentId}/today`);
  },

  /** month: 0..11 */
  async attendance(studentId: string, year: number, month: number): Promise<AttendanceDay[]> {
    if (isDemo) {
      await wait();
      return mock.attendanceMonth(studentId, year, month);
    }
    const m = `${year}-${String(month + 1).padStart(2, '0')}`;
    return request(`/students/${studentId}/attendance?month=${m}`);
  },

  async menu(studentId: string, date: string): Promise<DayMenu> {
    if (isDemo) {
      await wait();
      return mock.menuOn(parseYmd(date));
    }
    return request(`/students/${studentId}/menu?date=${date}`);
  },

  async weekMenu(studentId: string, monday: Date): Promise<DayMenu[]> {
    const days = [0, 1, 2, 3, 4].map((i) => ymd(addDays(monday, i)));
    return Promise.all(days.map((d) => api.menu(studentId, d)));
  },

  /** Barcha baholar, yangisi birinchi. Chorak bo'yicha ajratish ekranda. */
  async grades(studentId: string): Promise<Grade[]> {
    if (isDemo) {
      await wait();
      return mock.gradesFor(studentId);
    }
    return request(`/students/${studentId}/grades`);
  },

  async schedule(studentId: string): Promise<ScheduleDay[]> {
    if (isDemo) {
      await wait();
      return mock.scheduleFor(studentId);
    }
    return request(`/students/${studentId}/schedule`);
  },

  async notices(studentId: string): Promise<Notice[]> {
    if (isDemo) {
      await wait();
      return mock.noticesFor(studentId);
    }
    return request(`/students/${studentId}/notices`);
  },

  /** Farzand sinfiga berilgan uy vazifalari, muddati yaqini birinchi. */
  async homework(studentId: string): Promise<Homework[]> {
    if (isDemo) {
      await wait();
      return mock.homeworkFor(studentId).map((h) => ({ ...h, done: demoDone.has(`${studentId}:${h._id}`) }));
    }
    return request(`/students/${studentId}/homework`);
  },

  /** Vazifani "bajarildi" deb belgilash — MongoDB'da (app_hwdone) saqlanadi, ikkala ota-onada ko'rinadi. */
  async setHomeworkDone(studentId: string, homeworkId: string, done: boolean): Promise<void> {
    if (isDemo) {
      const k = `${studentId}:${homeworkId}`;
      if (done) demoDone.add(k);
      else demoDone.delete(k);
      return;
    }
    await request(`/students/${studentId}/homework/${encodeURIComponent(homeworkId)}/done`, { method: 'POST', body: JSON.stringify({ done }) });
  },

  /** Maktab nomi va dars vaqtlari (CRM settings) — kirishdan oldin ham ochiq. */
  async school(): Promise<SchoolInfo | null> {
    if (isDemo || !BASE_URL) return null;
    return request('/school');
  },
};

/** O'qituvchi ilovasi uchun so'rovlar. */
export const teacherApi = {
  /** So'nggi izohlar — MongoDB'da (app_teacher_prefs), qaysi telefondan kirsa ham bir xil. */
  async recentComments(): Promise<string[]> {
    if (isDemo) return [];
    return request('/teacher/recent-comments');
  },

  async saveRecentComments(items: string[]): Promise<void> {
    if (isDemo) return;
    await request('/teacher/recent-comments', { method: 'PUT', body: JSON.stringify({ items }) });
  },

  async me(): Promise<{ teacher: Teacher }> {
    if (isDemo) {
      await wait();
      return { teacher: mock.teacher };
    }
    return request('/teacher/me');
  },

  async schedule(): Promise<TeacherDay[]> {
    if (isDemo) {
      await wait();
      return mock.teacherSchedule();
    }
    return request('/teacher/schedule');
  },

  /** O'qituvchining o'z davomati. month: 0..11 */
  async attendance(year: number, month: number): Promise<AttendanceDay[]> {
    if (isDemo) {
      await wait();
      return mock.teacherAttendanceMonth(year, month);
    }
    return request(`/teacher/attendance?month=${year}-${String(month + 1).padStart(2, '0')}`);
  },

  async students(className: string): Promise<ClassStudent[]> {
    if (isDemo) {
      await wait();
      return mock.classStudents(className);
    }
    return request(`/teacher/classes/${encodeURIComponent(className)}/students`);
  },

  /** Shu sinf, fan va kun uchun qo'yilgan baholar. */
  async grades(className: string, subject: string, date: string, kind: Grade['kind']): Promise<Grade[]> {
    if (isDemo) {
      await wait(150);
      return mock.classGrades(className, subject, date, kind);
    }
    const q = new URLSearchParams({ subject, date, kind });
    return request(`/teacher/classes/${encodeURIComponent(className)}/grades?${q}`);
  },

  async saveGrade(g: NewGrade): Promise<Grade> {
    if (isDemo) {
      await wait(250);
      return mock.saveGrade(g);
    }
    return request('/teacher/grades', { method: 'POST', body: JSON.stringify(g) });
  },

  /** Guruhga baho: bitta so'rovda. */
  async saveGrades(b: BulkGrade): Promise<Grade[]> {
    if (isDemo) {
      await wait(350);
      return mock.saveGrades(b);
    }
    return request('/teacher/grades/bulk', { method: 'POST', body: JSON.stringify(b) });
  },

  async removeGrade(id: string): Promise<void> {
    if (isDemo) {
      await wait(200);
      return mock.removeGrade(id);
    }
    await request(`/teacher/grades/${id}`, { method: 'DELETE' });
  },

  async homework(): Promise<Homework[]> {
    if (isDemo) {
      await wait();
      return mock.teacherHomework();
    }
    return request('/teacher/homework');
  },

  /** Rasm yoki PDF'ni yuklaydi; natijasi addHomework'ga `file` bo'lib beriladi. */
  async uploadFile(file: LocalFile, onProgress?: (p: number) => void): Promise<UploadedFile> {
    if (isDemo) {
      await wait(600);
      return mock.uploadFile(file);
    }
    const ticket = await request<UploadTicket>('/teacher/uploads', { method: 'POST', body: JSON.stringify({ type: file.type }) });
    return uploadToCloudinary(ticket, file, onProgress);
  },

  async addHomework(h: NewHomework): Promise<Homework> {
    if (isDemo) {
      await wait(300);
      return mock.addHomework(h);
    }
    return request('/teacher/homework', { method: 'POST', body: JSON.stringify(h) });
  },

  async removeHomework(id: string): Promise<void> {
    if (isDemo) {
      await wait(200);
      return mock.removeHomework(id);
    }
    await request(`/teacher/homework/${id}`, { method: 'DELETE' });
  },
};
