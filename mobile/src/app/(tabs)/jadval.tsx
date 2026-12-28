import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@/api/client';
import type { BlockKind, ScheduleBlock } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { SwipeDays } from '@/components/ui/SwipeDays';
import { minutesNow, toMinutes, WEEKDAYS, WEEKDAYS_SHORT } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { useActiveChild } from '@/store/session';
import { colors, radius, space, type } from '@/theme/tokens';

const KIND: Record<BlockKind, { color: string; icon: IconName; label: string }> = {
  lesson: { color: colors.chalk, icon: 'book-open', label: 'Dars' },
  meal: { color: colors.sun, icon: 'coffee', label: 'Ovqat' },
  activity: { color: colors.activity, icon: 'star', label: 'Mashg‘ulot' },
  rest: { color: colors.chalkDim, icon: 'moon', label: 'Dam olish' },
};

export default function ScheduleScreen() {
  const child = useActiveChild();
  const now = useNow();
  const todayWd = now.getDay();
  const [wd, setWd] = useState(todayWd >= 1 && todayWd <= 5 ? todayWd : 1);
  const q = useQuery(`sched:${child._id}`, () => api.schedule(child._id));
  const blocks = q.data?.find((d) => d.weekday === wd)?.blocks ?? [];
  const isToday = wd === todayWd;
  const lessons = blocks.filter((b) => b.kind === 'lesson').length;

  const tabs = (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: radius.chip, backgroundColor: colors.paper, marginBottom: space.md }}>
      {[1, 2, 3, 4, 5].map((d) => {
        const sel = d === wd;
        return (
          <Press
            key={d}
            onPress={() => setWd(d)}
            scale={0.94}
            accessibilityRole="tab"
            accessibilityLabel={WEEKDAYS[d]}
            accessibilityState={{ selected: sel }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: sel ? colors.board : 'transparent' }}>
            <T v="smallStrong" c={sel ? colors.chalk : colors.slate}>{WEEKDAYS_SHORT[d]}</T>
            <View style={{ position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: d === todayWd ? colors.sun : 'transparent' }} />
          </Press>
        );
      })}
    </View>
  );

  return (
    <Screen
      tone="board"
      title="Jadval"
      subtitle={blocks.length ? `${WEEKDAYS[wd]}, ${lessons} ta dars, ${blocks[0].start}–${blocks[blocks.length - 1].end}` : WEEKDAYS[wd]}
      below={tabs}
      refreshing={q.refreshing}
      onRefresh={q.refresh}>
      {q.loading ? <Loading onBoard rows={6} /> : null}
      {q.error && !q.data ? <ErrorState onBoard message={q.error} onRetry={q.retry} /> : null}
      <SwipeDays pageKey={String(wd)} onPrev={wd > 1 ? () => setWd(wd - 1) : undefined} onNext={wd < 5 ? () => setWd(wd + 1) : undefined}>
        <View>
          {blocks.map((b, i) => (
            <Row key={b.start} block={b} last={i === blocks.length - 1} state={isToday ? stateOf(b, now) : 'future'} now={now} />
          ))}
        </View>
      </SwipeDays>
    </Screen>
  );
}

function stateOf(b: ScheduleBlock, now: Date): 'past' | 'now' | 'future' {
  const m = minutesNow(now);
  if (m >= toMinutes(b.end)) return 'past';
  if (m >= toMinutes(b.start)) return 'now';
  return 'future';
}

function Row({ block, last, state, now }: { block: ScheduleBlock; last: boolean; state: 'past' | 'now' | 'future'; now: Date }) {
  const k = KIND[block.kind];
  const active = state === 'now';
  const past = state === 'past';
  const lesson = block.kind === 'lesson';
  const left = active ? Math.max(0, Math.round(toMinutes(block.end) - minutesNow(now))) : 0;
  return (
    <View style={{ flexDirection: 'row', opacity: past ? 0.45 : 1 }}>
      <View style={{ width: 58, paddingTop: space.md + 2 }}>
        <T style={[type.heading, { fontVariant: ['tabular-nums'] }]} c={colors.chalk}>{block.start}</T>
        <T v="micro" c={colors.chalkDim}>{block.end}</T>
      </View>
      {/* Rels */}
      <View style={{ width: 18, alignItems: 'center' }}>
        <View style={{ width: 2, height: space.lg + 4, backgroundColor: colors.boardLine }} />
        <View style={{ width: active ? 14 : 9, height: active ? 14 : 9, borderRadius: 7, backgroundColor: active ? colors.sun : k.color, borderWidth: active ? 3 : 0, borderColor: colors.board }} />
        {!last ? <View style={{ width: 2, flex: 1, backgroundColor: colors.boardLine }} /> : null}
      </View>
      <View style={{ flex: 1, paddingLeft: space.sm, paddingBottom: space.sm }}>
        <View
          style={{
            marginTop: space.xs,
            paddingVertical: lesson || active ? space.md : space.sm,
            paddingHorizontal: space.lg,
            borderRadius: radius.block - 6,
            backgroundColor: active ? colors.chalk : lesson ? colors.boardRaised : 'transparent',
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {!lesson ? <Icon name={k.icon} size={14} color={active ? colors.board : colors.chalkDim} /> : null}
            <T v={lesson ? 'subhead' : 'body'} c={active ? colors.board : lesson ? colors.chalk : colors.chalkDim} style={{ flex: 1 }} numberOfLines={1}>
              {block.title}
            </T>
            {active ? (
              <View style={{ backgroundColor: colors.sun, borderRadius: radius.chip, paddingHorizontal: 8, paddingVertical: 2 }}>
                <T v="micro" c={colors.board}>{left} daq qoldi</T>
              </View>
            ) : null}
          </View>
          {block.teacher || block.room ? (
            <T v="small" c={active ? colors.slate : colors.chalkDim} style={{ marginTop: 2 }} numberOfLines={1}>
              {[block.teacher, block.room].filter(Boolean).join(', ')}
            </T>
          ) : null}
        </View>
      </View>
    </View>
  );
}
