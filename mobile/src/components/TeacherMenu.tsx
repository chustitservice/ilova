import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { useTeacher } from '@/store/session';
import { Avatar } from './Avatar';

/** O'qituvchi sarlavhasidagi avatar: profil bo'limini ochadi. */
export function TeacherMenu() {
  const teacher = useTeacher();
  return (
    <Pressable onPress={() => router.navigate('/oqituvchi/profil')} accessibilityRole="button" accessibilityLabel={`${teacher.fullName}, profil`} hitSlop={6}>
      {({ pressed }) => <Avatar name={teacher.fullName} size={40} onBoard={pressed} />}
    </Pressable>
  );
}
