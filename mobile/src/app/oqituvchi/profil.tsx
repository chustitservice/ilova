import { useMemo } from 'react';
import { View } from 'react-native';

import { isDemo, teacherApi } from '@/api/client';
import { useQuery } from '@/api/useQuery';
import { Avatar } from '@/components/Avatar';
import { Group, Item } from '@/components/ListRows';
import { Screen, SectionTitle } from '@/components/Screen';
import { ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { confirmSignOut } from '@/lib/confirm';
import { classSubjects } from '@/lib/teacher';
import { useSession, useTeacher } from '@/store/session';
import { colors, radius, space } from '@/theme/tokens';

/** O'qituvchi profili: kim kirgan, qaysi sinflarga dars beradi va hisobdan chiqish. */
export default function TeacherProfileScreen() {
  const teacher = useTeacher();
  const { signOut } = useSession();
  const q = useQuery(`tsched:${teacher._id}`, () => teacherApi.schedule());
  const classes = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of classSubjects(q.data ?? [])) map.set(p.className, [...(map.get(p.className) ?? []), p.subject]);
    return [...map.entries()];
  }, [q.data]);

  return (
    <Screen title="Profil" right={<View />} refreshing={q.refreshing} onRefresh={q.refresh}>
      <View style={{ backgroundColor: colors.board, borderRadius: radius.panel, padding: space.xl, alignItems: 'center' }}>
        <Avatar name={teacher.fullName} size={88} onBoard ring />
        <T v="title" c={colors.chalk} style={{ marginTop: space.md, textAlign: 'center' }}>{teacher.fullName}</T>
        <T c={colors.chalkDim} style={{ marginTop: 2 }}>{teacher.phone}</T>
      </View>

      <SectionTitle>Hisob</SectionTitle>
      <Group>
        <Item icon="log-out" title="Hisobdan chiqish" sub="Qayta kirish uchun SMS kod kerak bo‘ladi" onPress={() => confirmSignOut(signOut)} tone="alert" />
      </Group>

      <SectionTitle>Sinflarim</SectionTitle>
      {q.loading ? <Loading /> : null}
      {q.error && !q.data ? <ErrorState message={q.error} onRetry={q.retry} /> : null}
      {q.data ? (
        <Group>
          {classes.length
            ? classes.map(([name, subjects]) => <Item key={name} icon="users" title={`${name} sinf`} sub={subjects.join(', ')} />)
            : <Item icon="calendar" title="Jadvalda dars topilmadi" sub="Dars jadvali to‘ldirilgach, sinflaringiz shu yerda chiqadi" />}
        </Group>
      ) : null}

      {isDemo ? <T v="small" c={colors.mist} style={{ marginTop: space.xl, textAlign: 'center' }}>Namunaviy ma’lumotlar ko‘rsatilmoqda.</T> : null}
    </Screen>
  );
}
