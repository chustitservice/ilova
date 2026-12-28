import { makeMutable, withSpring, type SharedValue } from 'react-native-reanimated';

/**
 * Suzuvchi pastki panel (dock) holati — barcha ekranlar uchun bitta.
 * 0 = ko'rinadi, 1 = yashiringan. Pastga aylantirganda yashiriladi, tepaga qaytganda chiqadi —
 * shunda o'qish uchun butun ekran bo'shaydi.
 */
export const dockHidden: SharedValue<number> = makeMutable(0);
/** Animatsiya maqsadi — oraliq qiymatlarda qayta-qayta ishga tushmasligi uchun. */
const dockTarget: SharedValue<number> = makeMutable(0);

const SPRING = { damping: 20, stiffness: 240, mass: 0.8 };

/** Panel balandligi va ekran pastidan masofasi. */
export const DOCK_HEIGHT = 64;
export const DOCK_GAP = 12;

/** Ro'yxat oxiri panel ostida qolmasligi uchun kerakli pastki bo'shliq. */
export const dockSpace = (bottomInset: number) => DOCK_HEIGHT + Math.max(bottomInset, DOCK_GAP) + 32;

function go(to: number) {
  'worklet';
  if (dockTarget.value === to) return;
  dockTarget.value = to;
  dockHidden.value = withSpring(to, SPRING);
}

/**
 * Aylantirish hodisasidan chaqiriladi (worklet ichida).
 * y — joriy siljish, dy — oldingi kadrdan farq.
 */
export function trackDock(y: number, dy: number) {
  'worklet';
  if (y < 40) go(0);
  else if (dy > 4) go(1);
  else if (dy < -4) go(0);
}

/** Ekran almashganda panelni qaytarish. */
export function showDock() {
  'worklet';
  go(0);
}
