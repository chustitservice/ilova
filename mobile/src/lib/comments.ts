import { teacherApi } from '@/api/client';
import { useCallback, useEffect, useState } from 'react';

import type { Grade } from '@/api/types';

export interface CommentGroup {
  title: string;
  items: string[];
}

const PRAISE = [
  'Darsda faol qatnashdi',
  'Masalalarni mustaqil yechdi',
  'Savollarga to‘liq va aniq javob berdi',
  'Uy vazifasini a’lo bajardi',
  'Sinfdoshlariga yordam berdi',
  'Ijodiy yondashdi',
];
const GROWTH = [
  'Yaxshi, lekin hisoblashda xato bor',
  'Qoidani takrorlash kerak',
  'Yozuvga e’tibor berish kerak',
  'Javobni to‘liq asoslab berish kerak',
  'Uy vazifasi chala bajarilgan',
  'Diqqatini jamlashi kerak',
];
const CONCERN = [
  'Uy vazifasi bajarilmagan',
  'Darsga tayyorlanmagan',
  'Mavzuni tushunmagan, qo‘shimcha mashg‘ulot kerak',
  'Darsda chalg‘idi',
  'Daftar olib kelmagan',
  'Ota-ona bilan suhbat kerak',
];

/** Bahoga mos namunalar birinchi; qolganlari ham pastda turadi. */
export function commentGroups(value?: Grade['value'] | null): CommentGroup[] {
  const praise = { title: 'Maqtov', items: PRAISE };
  const growth = { title: 'Maslahat', items: GROWTH };
  const concern = { title: 'Ogohlantirish', items: CONCERN };
  if (!value || value >= 4) return [praise, growth, concern];
  if (value === 3) return [growth, concern, praise];
  return [concern, growth, praise];
}

const MAX = 8;

/** O'qituvchi oxirgi yozgan izohlari — MongoDB'da (app_teacher_prefs), qaysi telefondan kirsa ham bir xil. */
export function useRecentComments() {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    teacherApi.recentComments().then((r) => alive && setList(r)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const remember = useCallback((text: string) => {
    const t = text.trim();
    if (!t) return;
    setList((prev) => {
      const next = [t, ...prev.filter((x) => x !== t)].slice(0, MAX);
      teacherApi.saveRecentComments(next).catch(() => {});
      return next;
    });
  }, []);
  return { recent: list, remember };
}
