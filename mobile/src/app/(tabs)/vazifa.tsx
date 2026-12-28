import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { api } from '@/api/client';
import type { Homework } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { dueLabel, HomeworkCard } from '@/components/HomeworkCard';
import { Screen, SectionTitle } from '@/components/Screen';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { ymd } from '@/lib/time';
import { useActiveChild } from '@/store/session';
import { colors, radius, space } from '@/theme/tokens';

type Filter = 'open' | 'past';

/**
 * "Bajarildi" belgilari MongoDB'da (app_hwdone) saqlanadi — ikkala ota-onada bir xil.
 * Bosilganda darhol ko'rinadi (optimistik), server xato qaytarsa — qaytariladi.
 */
function useDone(studentId: string, list: Homework[] | undefined) {
  const [local, setLocal] = useState<{ key: string; over: Record<string, boolean> }>({ key: studentId, over: {} });
  const over = local.key === studentId ? local.over : {};
  const ids = new Set((list ?? []).filter((h) => over[h._id] ?? h.done).map((h) => h._id));
  const toggle = (id: string) => {
    const next = !ids.has(id);
    setLocal({ key: studentId, over: { ...over, [id]: next } });
    api.setHomeworkDone(studentId, id, next).catch(() => {
      setLocal((cur) => ({ key: studentId, over: { ...cur.over, [id]: !next } }));
    });
  };
  return { ids, toggle };
}

export default function HomeworkScreen() {
  const child = useActiveChild();
  const q = useQuery(`hw:${child._id}`, () => api.homework(child._id));
  const [filter, setFilter] = useState<Filter>('open');
  const { ids, toggle } = useDone(child._id, q.data);
  const today = ymd(new Date());

  const groups = useMemo(() => {
    const list = (q.data ?? []).filter((h) => (filter === 'open' ? h.dueDate >= today : h.dueDate < today));
    // Ochiqlar — eng yaqin muddat birinchi; o'tganlar — eng yangisi birinchi
    list.sort((a, b) => (filter === 'open' ? a.dueDate.localeCompare(b.dueDate) : b.dueDate.localeCompare(a.dueDate)));
    const map = new Map<string, Homework[]>();
    for (const h of list) {
      if (!map.has(h.dueDate)) map.set(h.dueDate, []);
      map.get(h.dueDate)!.push(h);
    }
    return [...map.entries()];
  }, [q.data, filter, today]);

  const openLeft = (q.data ?? []).filter((h) => h.dueDate >= today && !ids.has(h._id)).length;

  const tabs = (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: radius.chip, backgroundColor: colors.paper, marginBottom: space.md }}>
      {([['open', 'Bajarilishi kerak'], ['past', 'O‘tganlar']] as [Filter, string][]).map(([f, label]) => {
        const sel = f === filter;
        return (
          <Press
            key={f}
            onPress={() => setFilter(f)}
            scale={0.96}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: sel ? colors.board : 'transparent' }}>
            <T v="smallStrong" c={sel ? colors.chalk : colors.slate}>{label}</T>
          </Press>
        );
      })}
    </View>
  );

  return (
    <Screen tone="board" title="Vazifa" below={tabs} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? <Loading onBoard /> : null}
      {q.error && !q.data ? <ErrorState onBoard message={q.error} onRetry={q.retry} /> : null}
      {q.data && filter === 'open' && openLeft ? (
        <T v="small" c={colors.chalkDim}>
          {child.firstName}ning {openLeft} ta vazifasi bajarilmagan. Bajarilganini belgilab qo‘ying.
        </T>
      ) : null}
      {q.data && !groups.length ? (
        <Empty
          onBoard
          icon={filter === 'open' ? 'check-circle' : 'archive'}
          title={filter === 'open' ? 'Hozircha vazifa yo‘q' : 'O‘tgan vazifalar yo‘q'}
          body={filter === 'open' ? 'O‘qituvchi yangi vazifa bersa, shu yerda ko‘rinadi.' : undefined}
        />
      ) : null}
      {groups.map(([date, list]) => (
        <View key={date}>
          <SectionTitle onBoard>{dueLabel(date)}</SectionTitle>
          {list.map((h) => (
            <HomeworkCard key={h._id} onBoard hw={h} done={ids.has(h._id)} onToggle={() => toggle(h._id)} />
          ))}
        </View>
      ))}
    </Screen>
  );
}
