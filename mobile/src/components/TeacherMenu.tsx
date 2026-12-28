import { Alert, Platform, Pressable } from 'react-native';

import { useSession, useTeacher } from '@/store/session';
import { Avatar } from './Avatar';

/** O'qituvchi sarlavhasidagi avatar: bosilsa hisobdan chiqish taklif qilinadi. */
export function TeacherMenu() {
  const teacher = useTeacher();
  const { signOut } = useSession();
  const ask = () => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${teacher.fullName}\n\nHisobdan chiqasizmi?`)) signOut();
      return;
    }
    Alert.alert(teacher.fullName, `${teacher.phone}\n\nQayta kirish uchun SMS kod kerak bo‘ladi.`, [
      { text: 'Bekor qilish', style: 'cancel' },
      { text: 'Hisobdan chiqish', style: 'destructive', onPress: signOut },
    ]);
  };
  return (
    <Pressable onPress={ask} accessibilityRole="button" accessibilityLabel={`${teacher.fullName}, hisob`} hitSlop={6}>
      {({ pressed }) => <Avatar name={teacher.fullName} size={40} onBoard={pressed} />}
    </Pressable>
  );
}
