import { useMemo } from 'react';
import { SectionList, View } from 'react-native';

import { api } from '@/api/client';
import type { Notice } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { Icon, type IconName } from '@/components/Icon';
import { StackHeader } from '@/components/StackHeader';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { addDays, hhmm, shortDate, WEEKDAYS, ymd } from '@/lib/time';
import { useActiveChild } from '@/store/session';
import { colors, radius, space } from '@/theme/tokens';

const KIND: Record<Notice['kind'], { icon: IconName; bg: string; fg: string }> = {
  attendance: { icon: 'log-in', bg: colors.sunSoft, fg: colors.sunInk },
  grade: { icon: 'award', bg: colors.leafSoft, fg: colors.leafInk },
  menu: { icon: 'coffee', bg: colors.sunSoft, fg: colors.sunInk },
  announcement: { icon: 'volume-2', bg: '#DCE6F2', fg: '#2B4C72' },
  payment: { icon: 'credit-card', bg: colors.rule, fg: colors.slate },
};

/** "Bugun", "Kecha", "16-dekabr, seshanba" */
function dayTitle(key: string, now: Date) {
  if (key === ymd(now)) return 'Bugun';
  if (key === ymd(addDays(now, -1))) return 'Kecha';
  const d = new Date(key + 'T00:00:00');
  return `${shortDate(d)}, ${WEEKDAYS[d.getDay()].toLowerCase()}`;
}

export default function NoticesScreen() {
  const child = useActiveChild();
  const q = useQuery(`notices:${child._id}`, () => api.notices(child._id));
  const now = new Date();

  // Kunlar bo'yicha guruhlash — tasma o'qilishi oson bo'ladi
  const sections = useMemo(() => {
    const map = new Map<string, Notice[]>();
    for (const n of q.data ?? []) {
      const k = ymd(new Date(n.at));
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(n);
    }
    return [...map.entries()].map(([key, data]) => ({ key, data }));
  }, [q.data]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <StackHeader title="Xabarlar" />
      {q.loading ? <View style={{ paddingHorizontal: space.xl }}><Loading rows={6} /></View> : null}
      {q.error && !q.data ? <View style={{ paddingHorizontal: space.xl }}><ErrorState message={q.error} onRetry={q.retry} /></View> : null}
      {q.data ? (
        <SectionList
          sections={sections}
          keyExtractor={(n) => n._id}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxxl, width: '100%', maxWidth: 560, alignSelf: 'center' }}
          ListEmptyComponent={<Empty icon="bell" title="Hozircha xabar yo‘q" body="Farzandingiz maktabga kelganda yoki baho olganda shu yerda ko‘rasiz." />}
          renderSectionHeader={({ section }) => (
            <T v="heading" style={{ marginTop: space.xl, marginBottom: space.md }}>{dayTitle(section.key, now)}</T>
          )}
          renderItem={({ item: n, index, section }) => {
            const k = KIND[n.kind];
            const d = new Date(n.at);
            const first = index === 0;
            const last = index === section.data.length - 1;
            const time = d.getHours() || d.getMinutes() ? hhmm(d) : '';
            return (
              <View
                style={{
                  flexDirection: 'row',
                  gap: space.md,
                  padding: space.lg,
                  backgroundColor: colors.sheet,
                  borderTopLeftRadius: first ? radius.block : 0,
                  borderTopRightRadius: first ? radius.block : 0,
                  borderBottomLeftRadius: last ? radius.block : 0,
                  borderBottomRightRadius: last ? radius.block : 0,
                  borderTopWidth: first ? 0 : 1,
                  borderTopColor: colors.rule,
                }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={k.icon} size={18} color={k.fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                    <T v={n.read ? 'body' : 'bodyStrong'} style={{ flex: 1 }}>{n.title}</T>
                    {time ? <T v="numeral" c={colors.mist} style={{ fontSize: 13 }}>{time}</T> : null}
                  </View>
                  {n.body ? <T v="small" c={colors.slate} style={{ marginTop: 2 }}>{n.body}</T> : null}
                </View>
                {!n.read ? <View accessibilityLabel="O‘qilmagan" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sun, marginTop: 7 }} /> : null}
              </View>
            );
          }}
        />
      ) : null}
    </View>
  );
}
