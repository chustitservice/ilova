import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { teacherApi } from '@/api/client';
import type { Homework } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { HomeworkCard } from '@/components/HomeworkCard';
import { Icon } from '@/components/Icon';
import { Screen, SectionTitle } from '@/components/Screen';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { TeacherMenu } from '@/components/TeacherMenu';
import { longDate, parseYmd, ymd } from '@/lib/time';
import { useTeacher } from '@/store/session';
import { colors, radius, space } from '@/theme/tokens';

export default function TeacherHomeworkScreen() {
  const teacher = useTeacher();
  const q = useQuery(`thw:${teacher._id}`, () => teacherApi.homework());
  const [error, setError] = useState<string | null>(null);

  // "Yangi vazifa" oynasidan qaytganda ro'yxatni yangilaymiz
  const first = useRef(true);
  const { refresh } = q;
  useFocusEffect(useCallback(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    refresh();
  }, [refresh]));

  const groups = useMemo(() => {
    const map = new Map<string, Homework[]>();
    for (const h of q.data ?? []) {
      if (!map.has(h.date)) map.set(h.date, []);
      map.get(h.date)!.push(h);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [q.data]);

  const remove = (h: Homework) => {
    const go = async () => {
      setError(null);
      try {
        await teacherApi.removeHomework(h._id);
        q.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Vazifa o‘chirilmadi');
      }
    };
    const text = `${h.className}, ${h.subject}: “${h.title}”. Ota-onalar uni endi ko‘rmaydi.`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Vazifani o‘chirasizmi?\n\n${text}`)) go();
      return;
    }
    Alert.alert('Vazifani o‘chirasizmi?', text, [
      { text: 'Bekor qilish', style: 'cancel' },
      { text: 'O‘chirish', style: 'destructive', onPress: go },
    ]);
  };

  const add = (
    <Pressable
      onPress={() => router.push('/yangi-vazifa')}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.board, borderRadius: radius.chip, paddingVertical: space.md, marginBottom: space.md, opacity: pressed ? 0.85 : 1 })}>
      <Icon name="plus" size={18} color={colors.chalk} />
      <T v="subhead" c={colors.chalk}>Yangi vazifa berish</T>
    </Pressable>
  );

  const today = ymd(new Date());
  return (
    <Screen title="Vazifalar" below={add} right={<TeacherMenu />} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? <Loading /> : null}
      {q.error && !q.data ? <ErrorState message={q.error} onRetry={q.retry} /> : null}
      {error ? <T v="small" c={colors.alert} accessibilityRole="alert" style={{ marginTop: space.sm }}>{error}</T> : null}
      {q.data && !groups.length ? (
        <Empty icon="edit-3" title="Hali vazifa bermagansiz" body="Yuqoridagi tugma orqali sinfga uy vazifasi bering. Ota-onalar uni darhol ko‘radi." />
      ) : null}
      {groups.map(([date, list]) => (
        <View key={date}>
          <SectionTitle>{date === today ? 'Bugun berilgan' : longDate(parseYmd(date))}</SectionTitle>
          {list.map((h) => (
            <HomeworkCard key={h._id} hw={{ ...h, teacher: '' }} showClass onDelete={h.mine ? () => remove(h) : undefined} />
          ))}
        </View>
      ))}
    </Screen>
  );
}
