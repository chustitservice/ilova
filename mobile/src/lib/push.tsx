/**
 * Push xabarlar: ruxsat so'rash, Expo push tokenini olish va serverga yuborish,
 * xabar bosilganda kerakli ekranni ochish.
 *
 * Eslatma: Android'da Expo Go push xabarlarni qo'llamaydi — development build kerak
 * (npx eas-cli build --profile development). Token olish uchun app.json'da
 * extra.eas.projectId bo'lishi kerak (npx eas-cli init).
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { api } from '@/api/client';
import { useSession } from '@/store/session';

export type PushStatus =
  | 'idle'
  | 'enabled' // token serverda
  | 'denied' // foydalanuvchi ruxsat bermagan
  | 'unsupported' // veb yoki emulyator
  | 'no-project' // EAS projectId sozlanmagan
  | 'error';

if (Platform.OS !== 'web') {
  // Ilova ochiq turganda ham xabar ko'rinsin
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function obtainToken(ask: boolean): Promise<{ status: PushStatus; token?: string }> {
  if (Platform.OS === 'web' || !Device.isDevice) return { status: 'unsupported' };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Davomat va baholar',
      // eslint-disable-next-line import/namespace -- enum ichma-ich 'export *' orqali eksport qilingan
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#F4B400',
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return { status: 'denied' };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return { status: 'no-project' };

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return { status: 'enabled', token: data };
}

interface PushState {
  status: PushStatus;
  /** Ruxsatni qayta so'rash (profil ekranidan). */
  enable: () => Promise<void>;
  /** Chiqishdan oldin — bu qurilmaga xabar yuborishni to'xtatish. */
  unregister: () => Promise<void>;
}

const Ctx = createContext<PushState>({ status: 'idle', enable: async () => {}, unregister: async () => {} });

export function PushProvider({ children }: { children: ReactNode }) {
  const { token, role } = useSession();
  // Push xabarlar hozircha faqat ota-onalar uchun
  const session = role === 'parent' ? token : null;
  const [status, setStatus] = useState<PushStatus>('idle');
  const pushToken = useRef<string | null>(null);

  /** Token olib serverga yuboradi; natija holatini qaytaradi. */
  const register = useCallback(async (ask: boolean): Promise<PushStatus> => {
    try {
      const r = await obtainToken(ask);
      if (r.token) {
        await api.registerPush(r.token, Platform.OS);
        pushToken.current = r.token;
      }
      return r.status;
    } catch (e) {
      console.warn('Push ro‘yxatdan o‘tmadi', e);
      return 'error';
    }
  }, []);

  // Kirgandan keyin bir marta ruxsat so'raymiz
  useEffect(() => {
    if (!session) return;
    let alive = true;
    register(true).then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, [session, register]);

  const unregister = useCallback(async () => {
    if (!pushToken.current) return;
    await api.unregisterPush(pushToken.current).catch(() => {});
    pushToken.current = null;
    setStatus('idle');
  }, []);

  return (
    <Ctx.Provider value={{ status, enable: () => register(true).then(setStatus), unregister }}>
      {session && Platform.OS !== 'web' ? <OpenFromNotification /> : null}
      {children}
    </Ctx.Provider>
  );
}

/** Xabar bosilganda tegishli ekranni ochadi (faqat telefonda). */
function OpenFromNotification() {
  const last = Notifications.useLastNotificationResponse();
  const { students, selectChild } = useSession();
  useEffect(() => {
    if (!last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { url, studentId } = last.notification.request.content.data ?? {};
    // Bir nechta farzand bo'lsa — xabar qaysi biri haqida bo'lsa, o'shani tanlaymiz
    if (typeof studentId === 'string' && students.some((s) => s._id === studentId)) selectChild(studentId);
    if (typeof url === 'string') router.push(url as never);
  }, [last, students, selectChild]);
  return null;
}

export const usePush = () => useContext(Ctx);
