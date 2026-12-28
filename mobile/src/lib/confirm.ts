import { Alert, Platform } from 'react-native';

/** Hisobdan chiqishni tasdiqlatish — ota-ona va o'qituvchi profili uchun bir xil. */
export function confirmSignOut(onConfirm: () => void) {
  const text = 'Qayta kirish uchun SMS kod kerak bo‘ladi.';
  if (Platform.OS === 'web') {
    if (window.confirm(`Hisobdan chiqasizmi?\n\n${text}`)) onConfirm();
    return;
  }
  Alert.alert('Hisobdan chiqasizmi?', text, [
    { text: 'Bekor qilish', style: 'cancel' },
    { text: 'Hisobdan chiqish', style: 'destructive', onPress: onConfirm },
  ]);
}
