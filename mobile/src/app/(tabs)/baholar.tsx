import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@/api/client';
import type { Grade } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { GradeMark, gradeColor } from '@/components/GradeMark';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { Sheet } from '@/components/ui/Sheet';
import { parseYmd, shortDate } from '@/lib/time';
import { useActiveChild } from '@/store/session';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

const avg = (gs: Grade[]) => gs.reduce((a, g) => a + g.value, 0) / gs.length;

type SubjectSummary = { subject: string; grades: Grade[]; avg: number; teacher: string };

export default function GradesScreen() {
  const child = useActiveChild();
  const q = useQuery(`grades:${child._id}`, () => api.grades(child._id));
  // Tanlanmagan bo'lsa — eng so'nggi baho qo'yilgan chorak
  const [picked, setQuarter] = useState<number | null>(null);
  const quarter = picked ?? q.data?.[0]?.quarter ?? 2;
  const list = useMemo(() => (q.data ?? []).filter((g) => g.quarter === quarter), [q.data, quarter]);
  const [open, setOpen] = useState<SubjectSummary | null>(null);

  const bySubject = useMemo<SubjectSummary[]>(() => {
    const map = new Map<string, Grade[]>();
    list.forEach((g) => map.set(g.subject, [...(map.get(g.subject) ?? []), g]));
    return [...map.entries()]
      .map(([subject, grades]) => ({ subject, grades, avg: avg(grades), teacher: grades[0].teacher }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [list]);

  const overall = list.length ? avg(list) : null;

  // Chorak tanlagich — bitta trek ichidagi segmentlar
  const tabs = (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: radius.chip, backgroundColor: colors.paper, marginBottom: space.md }}>
      {[1, 2, 3, 4].map((n) => {
        const sel = n === quarter;
        return (
          <Press
            key={n}
            onPress={() => setQuarter(n)}
            scale={0.95}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: sel ? colors.board : 'transparent' }}>
            <T v="smallStrong" c={sel ? colors.chalk : colors.slate}>{n}-chorak</T>
          </Press>
        );
      })}
    </View>
  );

  return (
    <Screen tone="board" title="Baholar" below={tabs} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? <Loading onBoard /> : null}
      {q.error && !q.data ? <ErrorState onBoard message={q.error} onRetry={q.retry} /> : null}
      {q.data && !list.length ? <Empty onBoard icon="award" title={`${quarter}-chorakda hali baho yo‘q`} body="O‘qituvchi baho qo‘yganida shu yerda paydo bo‘ladi." /> : null}
      {overall != null ? (
        <>
          <Overview grades={list} overall={overall} subjects={bySubject.length} />
          <View style={{ marginTop: space.lg, backgroundColor: colors.boardRaised, borderRadius: radius.block }}>
            {bySubject.map((s, i) => <SubjectRow key={s.subject} s={s} first={i === 0} onPress={() => setOpen(s)} />)}
          </View>
        </>
      ) : null}

      <Sheet open={!!open} onClose={() => setOpen(null)}>
        {open ? <SubjectDetail s={open} /> : null}
      </Sheet>
    </Screen>
  );
}

/** Umumiy ko'rinish: katta o'rtacha baho va baholar taqsimoti chizig'i. */
function Overview({ grades, overall, subjects }: { grades: Grade[]; overall: number; subjects: number }) {
  const counts = [5, 4, 3, 2].map((v) => ({ v, n: grades.filter((g) => (v === 2 ? g.value <= 2 : g.value === v)).length }));
  const total = grades.length;
  const tint: Record<number, string> = { 5: colors.sun, 4: colors.leafBright, 3: colors.chalkDim, 2: colors.alertBright };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <T style={{ fontFamily: fonts.displayLight, fontSize: 64, lineHeight: 66, letterSpacing: -2.5, fontVariant: ['tabular-nums'] }} c={colors.chalk}>
            {overall.toFixed(1)}
          </T>
          <T v="small" c={colors.chalkDim}>o‘rtacha baho</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T style={type.heading} c={colors.chalk}>{total}</T>
          <T v="small" c={colors.chalkDim}>baho, {subjects} fan</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: space.xl, gap: 2 }}>
        {counts.filter((c) => c.n).map((c) => (
          <View key={c.v} style={{ flex: c.n, backgroundColor: tint[c.v] }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md }}>
        {counts.map((c) => (
          <View key={c.v} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tint[c.v] }} />
            <T v="smallStrong" c={colors.chalk}>{c.v === 2 ? '2 va past' : c.v}</T>
            <T v="small" c={colors.chalkDim}>{c.n}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Fan qatori: so'nggi baholar mini-ustunlarda (balandlik = baho). */
function SubjectRow({ s, first, onPress }: { s: SubjectSummary; first: boolean; onPress: () => void }) {
  const c = s.avg >= 4.5 ? { bg: colors.chalk, fg: colors.board } : gradeColor(s.avg);
  const recent = [...s.grades].reverse().slice(-10);
  return (
    <Press
      onPress={onPress}
      scale={0.985}
      accessibilityRole="button"
      accessibilityLabel={`${s.subject}, o‘rtacha ${s.avg.toFixed(1)}, ${s.grades.length} ta baho`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 2, borderTopWidth: first ? 0 : 1, borderTopColor: colors.boardLine }}>
      <View style={{ flex: 1 }}>
        <T v="subhead" c={colors.chalk} numberOfLines={1}>{s.subject}</T>
        <T v="small" c={colors.chalkDim} numberOfLines={1}>{s.teacher || `${s.grades.length} ta baho`}</T>
      </View>
      {/* So'nggi 10 ta baho: ustun balandligi = baho */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 24 }} accessible={false}>
        {recent.map((g) => (
          <View key={g._id} style={{ width: 4, height: 6 + (g.value - 1) * 4.5, borderRadius: 2, backgroundColor: barTint(g.value) }} />
        ))}
      </View>
      <View style={{ minWidth: 46, alignItems: 'center', backgroundColor: c.bg, borderRadius: radius.tight + 2, paddingVertical: 5 }}>
        <T v="numeral" c={c.fg}>{s.avg.toFixed(1)}</T>
      </View>
    </Press>
  );
}

const barTint = (v: number) => (v >= 5 ? colors.sun : v >= 4 ? colors.leafBright : v >= 3 ? colors.chalkDim : colors.alertBright);

const KIND: Record<Grade['kind'], string> = { dars: 'Darsdagi javob', nazorat: 'Nazorat ishi', 'uy vazifasi': 'Uy vazifasi', imtihon: 'Imtihon' };

function SubjectDetail({ s }: { s: SubjectSummary }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <T v="title">{s.subject}</T>
          {s.teacher ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Icon name="user" size={14} color={colors.slate} />
              <T v="small" c={colors.slate}>{s.teacher}</T>
            </View>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T style={type.bigNumeral}>{s.avg.toFixed(1)}</T>
          <T v="micro" c={colors.mist}>o‘rtacha</T>
        </View>
      </View>
      <ScrollView style={{ maxHeight: 380, marginTop: space.lg }}>
        {s.grades.map((g, i) => (
          <View key={g._id} style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: colors.rule }}>
            <GradeMark value={g.value} size={38} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="smallStrong">{KIND[g.kind]}</T>
                <T v="small" c={colors.mist}>{shortDate(parseYmd(g.date))}</T>
              </View>
              {g.comment ? <T v="small" c={colors.slate} style={{ marginTop: 2 }}>{g.comment}</T> : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
