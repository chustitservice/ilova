import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Yengil "tanlandi" titrashi — tab, chip, kun tanlash. Vebda jim. */
export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

/** Sezilarli bosish — asosiy tugmalar, pastki oyna ochilishi. */
export function tap() {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Muvaffaqiyat yoki xato natijasi. */
export function result(ok: boolean) {
  if (Platform.OS !== 'web') {
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  }
}
