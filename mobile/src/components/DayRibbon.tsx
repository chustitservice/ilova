import { useEffect, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { AttendanceDay, ScheduleBlock } from '@/api/types';
import { hhmm, minutesNow, toMinutes } from '@/lib/time';
import { colors, fonts } from '@/theme/tokens';
import { T } from './T';
import { Press } from './ui/Press';

/**
 * Kun lentasi — ilovaning asosiy belgisi.
 * Maktab kuni bitta chiziqda: darslar, ovqat, to'garaklar, kelgan va ketgan nuqtalar,
 * "hozir" chizig'i. Har bir blok bosiladi — tafsilot `onSelect` orqali ochiladi.
 * Yagona orkestrlangan harakat: oltin chiziq kelgan vaqtdan hozirgacha chiziladi.
 */

const TRACK_H = 52;

const BLOCK_COLOR: Record<ScheduleBlock['kind'], string> = {
  lesson: '#3A6A5F',
  meal: colors.chalk,
  activity: '#82AB9D',
  rest: colors.boardLine,
};

const isoMin = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};

export function DayRibbon({
  blocks,
  attendance,
  now,
  live,
  selected,
  onSelect,
}: {
  blocks: ScheduleBlock[];
  attendance: AttendanceDay;
  now: Date;
  /** Bugungi kun bo'lsa — "hozir" chizig'i ko'rsatiladi. */
  live: boolean;
  selected?: ScheduleBlock | null;
  onSelect?: (b: ScheduleBlock) => void;
}) {
  const [w, setW] = useState(0);
  const reduce = useReducedMotion();
  const grow = useSharedValue(0);
  const nowMin = minutesNow(now);

  const inMin = attendance.inAt ? isoMin(attendance.inAt) : null;
  const outMin = attendance.outAt ? isoMin(attendance.outAt) : null;
  const presenceEnd = outMin ?? (live ? nowMin : null);

  // Oraliq jadval va kelish/ketish vaqtidan olinadi, butun soatga yaxlitlanadi
  const { start, end } = useMemo(() => {
    const mins = [
      ...blocks.flatMap((b) => [toMinutes(b.start), toMinutes(b.end)]),
      ...(inMin != null ? [inMin] : []),
      ...(outMin != null ? [outMin] : []),
    ];
    const lo = mins.length ? Math.min(...mins) : 8 * 60;
    const hi = mins.length ? Math.max(...mins) : 17 * 60;
    return { start: Math.floor((lo - 15) / 60) * 60, end: Math.ceil((hi + 15) / 60) * 60 };
  }, [blocks, inMin, outMin]);
  const span = end - start;
  const pos = (m: number) => Math.min(1, Math.max(0, (m - start) / span));

  useEffect(() => {
    grow.set(reduce ? 1 : withDelay(200, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [grow, reduce]);

  const presenceW = w > 0 && inMin != null && presenceEnd != null ? Math.max(6, (pos(presenceEnd) - pos(inMin)) * w) : 0;
  const presenceStyle = useAnimatedStyle(() => ({ width: presenceW * grow.value }));

  const hours: number[] = [];
  for (let h = start / 60; h <= end / 60; h += span > 9 * 60 ? 2 : 1) hours.push(h);

  const summary = [
    inMin != null ? `${hhmm(attendance.inAt!)} da keldi` : 'Hali kelmadi',
    outMin != null ? `${hhmm(attendance.outAt!)} da ketdi` : null,
  ].filter(Boolean).join(', ');

  return (
    <View accessibilityLabel={`Kun lentasi. ${summary}`} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height: TRACK_H, borderRadius: 16, backgroundColor: colors.boardDeep, overflow: 'hidden' }}>
        {w > 0 &&
          blocks.map((b) => {
            const s = toMinutes(b.start);
            const e = toMinutes(b.end);
            const done = !live || e <= nowMin;
            const isSel = selected?.start === b.start;
            return (
              <Press
                key={b.start}
                onPress={() => onSelect?.(b)}
                disabled={!onSelect}
                scale={0.9}
                accessibilityRole="button"
                accessibilityLabel={`${b.title}, ${b.start} dan ${b.end} gacha`}
                hitSlop={{ top: 8, bottom: 8 }}
                style={{
                  position: 'absolute',
                  left: pos(s) * w + 1.5,
                  width: Math.max(3, (pos(e) - pos(s)) * w - 3),
                  top: 8,
                  bottom: 14,
                  borderRadius: 6,
                  backgroundColor: BLOCK_COLOR[b.kind],
                  opacity: isSel ? 1 : live && !done ? 0.34 : 0.92,
                  borderWidth: isSel ? 2 : 0,
                  borderColor: colors.sun,
                }}
              />
            );
          })}
        {/* Maktabda bo'lgan vaqt — oltin chiziq */}
        {presenceW > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', left: pos(inMin!) * w, bottom: 5, height: 4, borderRadius: 2, backgroundColor: colors.sun }, presenceStyle]}
          />
        ) : null}
        {/* Hozir chizig'i */}
        {w > 0 && live && nowMin > start && nowMin < end ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: pos(nowMin) * w - 1, top: 0, bottom: 0, width: 2, backgroundColor: colors.chalk, opacity: 0.85 }} />
        ) : null}
      </View>

      {/* Soatlar va belgilar */}
      <View style={{ height: 20, marginTop: 8 }}>
        {w > 0 &&
          hours.map((h) => (
            <T
              key={h}
              style={{ position: 'absolute', left: Math.min(w - 40, Math.max(0, pos(h * 60) * w - 20)), width: 40, textAlign: pos(h * 60) * w < 20 ? 'left' : pos(h * 60) * w > w - 20 ? 'right' : 'center', fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] }}
              c={colors.chalkDim}>
              {String(h).padStart(2, '0')}:00
            </T>
          ))}
      </View>
    </View>
  );
}
