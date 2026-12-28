import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, setAuthToken, setOnUnauthorized, teacherApi } from '@/api/client';
import type { Parent, Role, Student, Teacher } from '@/api/types';

const KEY = 'maktab.session.v1';

interface SessionState {
  ready: boolean;
  token: string | null;
  /** Kim kirgan: ota-ona yoki o'qituvchi. */
  role: Role | null;
  parent: Parent | null;
  teacher: Teacher | null;
  students: Student[];
  activeId: string | null;
  active: Student | null;
  signIn: (phone: string, code: string, role?: Role) => Promise<void>;
  signOut: () => Promise<void>;
  selectChild: (id: string) => void;
}

const Ctx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [parent, setParent] = useState<Parent | null>(null);
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const s = JSON.parse(raw);
          setAuthToken(s.token);
          setToken(s.token);
          if (s.role === 'teacher') {
            setRole('teacher');
            setTeacher(s.teacher);
            teacherApi.me().then((fresh) => {
              setTeacher(fresh.teacher);
              AsyncStorage.setItem(KEY, JSON.stringify({ ...s, ...fresh }));
            }).catch(() => {});
            return;
          }
          setRole('parent');
          setParent(s.parent);
          setStudents(s.students);
          setActiveId(s.activeId ?? s.students[0]?._id ?? null);
          // Saqlangan nusxa eskirgan bo'lishi mumkin — serverdan yangilab olamiz
          api.me().then((fresh) => {
            setParent(fresh.parent);
            setStudents(fresh.students);
            AsyncStorage.setItem(KEY, JSON.stringify({ ...s, ...fresh }));
          }).catch(() => {});
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback((patch: object) => {
    AsyncStorage.getItem(KEY).then((raw) => {
      const prev = raw ? JSON.parse(raw) : {};
      AsyncStorage.setItem(KEY, JSON.stringify({ ...prev, ...patch }));
    });
  }, []);

  const signIn = useCallback(async (phone: string, code: string, as: Role = 'parent') => {
    if (as === 'teacher') {
      const res = await api.verifyTeacherCode(phone, code);
      setAuthToken(res.token);
      setToken(res.token);
      setRole('teacher');
      setTeacher(res.teacher);
      await AsyncStorage.setItem(KEY, JSON.stringify({ ...res, role: 'teacher' }));
      return;
    }
    const res = await api.verifyCode(phone, code);
    setAuthToken(res.token);
    setToken(res.token);
    setRole('parent');
    setParent(res.parent);
    setStudents(res.students);
    const first = res.students[0]?._id ?? null;
    setActiveId(first);
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...res, role: 'parent', activeId: first }));
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setRole(null);
    setParent(null);
    setTeacher(null);
    setStudents([]);
    setActiveId(null);
    await AsyncStorage.removeItem(KEY);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => signOut());
    return () => setOnUnauthorized(null);
  }, [signOut]);

  const selectChild = useCallback((id: string) => {
    setActiveId(id);
    persist({ activeId: id });
  }, [persist]);

  const value = useMemo<SessionState>(() => ({
    ready, token, role, parent, teacher, students, activeId,
    active: students.find((s) => s._id === activeId) ?? null,
    signIn, signOut, selectChild,
  }), [ready, token, role, parent, teacher, students, activeId, signIn, signOut, selectChild]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession SessionProvider ichida ishlatilishi kerak');
  return v;
}

/** Tab ekranlari uchun: tanlangan farzand har doim mavjud. */
export function useActiveChild(): Student {
  const { active } = useSession();
  if (!active) throw new Error('Farzand tanlanmagan');
  return active;
}

/** O'qituvchi ekranlari uchun: kirgan o'qituvchi har doim mavjud. */
export function useTeacher(): Teacher {
  const { teacher } = useSession();
  if (!teacher) throw new Error('O‘qituvchi kirmagan');
  return teacher;
}
