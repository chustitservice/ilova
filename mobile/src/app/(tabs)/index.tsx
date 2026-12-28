import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api/client';
import type { Grade, Homework, Meal, Notice, ScheduleBlock, ScheduleDay, TodaySummary } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { Avatar } from '@/components/Avatar';
import { DayRibbon } from '@/components/DayRibbon';
import { gradeColor } from '@/components/GradeMark';
import { Icon, type IconName } from '@/components/Icon';
import { allergyHits, MEAL_LABEL } from '@/components/Meals';
import { Photo } from '@/components/Photo';
import { CONTENT_MAX } from '@/components/Screen';
import { ErrorState } from '@/components/States';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { Sheet } from '@/components/ui/Sheet';
import { Bone } from '@/components/ui/Skeleton';
import { dockSpace, showDock, trackDock } from '@/lib/dock';
import { addDays, durationLabel, greeting, hhmm, minutesNow, parseYmd, shortDate, toMinutes, WEEKDAYS, ymd } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { useActiveChild, useSession } from '@/store/session';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

/**
 * Bosh sahifa — ikki qavatli:
 *  - tepada oq "varaq": kim, salomlashuv va ikkita asosiy ko'rsatkich (bosilsa — bo'limga o'tadi);
 *  - pastda doska rangidagi qism: bo'limlar, kun lentasi, e'lonlar, menyu, baholar.
 */
export default function TodayScreen() {
  const child = useActiveChild();
  const { parent } = useSession();
  const now = useNow();
  const insets = useSafeAreaInsets();
  const q = useQuery(`today:${child._id}`, () => api.today(child._id));
  const hw = useQuery(`hw:${child._id}`, () => api.homework(child._id));
  const week = useQuery(`schedule:${child._id}`, () => api.schedule(child._id));
  const nextDay = week.data ? nextSchoolDay(week.data, now) : null;
  const unread = q.data?.notices.filter((n) => !n.read).length ?? 0;
  const [block, setBlock] = useState<ScheduleBlock | null>(null);

  const last = useSharedValue(0);
  useFocusEffect(useCallback(() => showDock(), []));
  const onScroll = useAnimatedScrollHandler((e) => {
    const cur = e.contentOffset.y;
    trackDock(cur, cur - last.value);
    last.value = cur;
  });

  const today = ymd(now);
  const openHw = (hw.data ?? []).filter((h) => h.dueDate >= today && !h.done).length;
  const refresh = () => {
    q.refresh();
    hw.refresh();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.board }}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: dockSpace(insets.bottom), flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={refresh} tintColor={colors.board} progressViewOffset={insets.top} />}>
        {/* Tortib yangilaganda tepada oq varaq davom etadi */}
        <View style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: colors.sheet }} />

        {/* Oq varaq */}
        <View style={{ backgroundColor: colors.sheet, paddingTop: insets.top + space.md, borderBottomLeftRadius: radius.panel + 4, borderBottomRightRadius: radius.panel + 4 }}>
          <View style={{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', paddingHorizontal: space.xl, paddingBottom: space.xl }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Press onPress={() => router.push('/profil')} haptic="tap" accessibilityLabel="Profil">
                <Avatar name={`${child.firstName} ${child.lastName}`} uri={child.photoUrl} size={52} />
              </Press>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: fonts.displayMedium, fontSize: 19, lineHeight: 24, letterSpacing: -0.3 }} numberOfLines={1}>
                  {greeting(now)}, {parent?.fullName.split(' ')[0]}
                </T>
                <T v="small" c={colors.slate} numberOfLines={1}>{child.firstName} {child.lastName}, {child.className} sinf</T>
              </View>
              <CircleButton icon="bell" label={unread ? `Xabarlar, ${unread} ta yangi` : 'Xabarlar'} badge={unread} onPress={() => router.push('/xabarlar')} />
            </View>

            {q.data ? (
              <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
                <PresenceTile data={q.data} now={now} nextDay={nextDay} />
                <StatTile
                  value={hw.data ? String(openHw).padStart(2, '0') : '··'}
                  label={openHw === 1 ? 'Ochiq vazifa' : 'Ochiq vazifalar'}
                  onPress={() => router.navigate('/vazifa')}
                />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
                <Bone w="48%" h={92} r={radius.block} />
                <Bone w="48%" h={92} r={radius.block} />
              </View>
            )}
          </View>
        </View>

        {/* Doska qismi */}
        <View style={{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', paddingTop: space.xl }}>
          <QuickChips />
          <View style={{ paddingHorizontal: space.xl }}>
            {q.error && !q.data ? (
              <View style={{ backgroundColor: colors.paper, borderRadius: radius.block, paddingHorizontal: space.xl, marginTop: space.xl }}>
                <ErrorState message={q.error} onRetry={q.retry} />
              </View>
            ) : null}
            {q.loading ? <DarkSkeleton /> : null}
            {q.data ? <Body data={q.data} now={now} onSelect={setBlock} selected={block} nextDay={nextDay} homework={hw.data ?? []} /> : null}
          </View>
        </View>
      </Animated.ScrollView>

      <Sheet open={!!block} onClose={() => setBlock(null)}>
        {block ? <BlockDetail block={block} now={now} /> : null}
      </Sheet>
    </View>
  );
}

// ------------------------------------------------------------------ yuqori varaq

function CircleButton({ icon, label, badge, onPress }: { icon: IconName; label: string; badge?: number; onPress: () => void }) {
  return (
    <Press
      onPress={onPress}
      haptic="tap"
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={20} color={colors.ink} />
      {badge ? <View style={{ position: 'absolute', top: 12, right: 13, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.alert, borderWidth: 2, borderColor: colors.paper }} /> : null}
    </Press>
  );
}

type Tone = 'in' | 'out' | 'alert' | 'calm';

function presence(d: TodaySummary, now: Date): { state: string; tone: Tone; note?: string } {
  const a = d.attendance;
  const nowMin = minutesNow(now);
  if (a.status === 'holiday') return { state: 'Dam olish kuni', tone: 'calm', note: 'Darslar dushanba kuni boshlanadi.' };
  if (a.status === 'nodata') return { state: 'Ma’lumot kelmadi', tone: 'calm', note: 'Bugun turniketdan yozuv kelmagan.' };
  if (a.status === 'absent' || a.status === 'excused') return { state: 'Bugun kelmadi', tone: 'calm', note: a.note ?? 'Sabab ko‘rsatilmagan.' };
  if (a.outAt) return { state: 'Maktabdan chiqdi', tone: 'out' };
  if (a.inAt) return { state: 'Maktabda', tone: 'in' };
  // Kechikish chegarasi CRM sozlamalaridan (settings.lateThreshold)
  const late = d.school?.lateThreshold ?? d.school?.startTime ?? '08:30';
  if (nowMin > toMinutes(late)) return { state: 'Hali kelmadi', tone: 'alert', note: 'Turniketdan o‘tgani qayd etilmagan.' };
  return { state: 'Kutilmoqda', tone: 'calm', note: 'Kirishi bilan xabar beramiz.' };
}

/** Asosiy plita: farzand hozir qayerda. Bosilsa — Davomat. */
function PresenceTile({ data, now, nextDay }: { data: TodaySummary; now: Date; nextDay: NextDay | null }) {
  const p = presence(data, now);
  const a = data.attendance;
  // Vaqt bo'lsa — vaqt; bo'lmasa holatning o'zi (masalan, "Dam olish"), ostida qisqa izoh
  const NO_TIME: Record<string, [string, string]> = {
    'Dam olish kuni': ['Dam olish', nextDay ? `Darslar ${nextDay.label}` : 'Bugun dars yo‘q'],
    'Ma’lumot kelmadi': ['Noma’lum', 'Turniketdan yozuv yo‘q'],
    'Bugun kelmadi': ['Kelmadi', a.note ?? 'Sabab ko‘rsatilmagan'],
    'Hali kelmadi': ['Kelmadi', 'Darslar boshlangan'],
    Kutilmoqda: ['Kutilmoqda', 'Kirishi bilan xabar beramiz'],
  };
  const [value, label] = a.outAt
    ? [hhmm(a.outAt), 'Maktabdan chiqdi']
    : a.inAt
      ? [hhmm(a.inAt), a.status === 'late' ? 'Keldi, kechikib' : 'Keldi, maktabda']
      : NO_TIME[p.state] ?? [p.state, ''];
  // Oltin faqat bitta ma'noda: farzand hozir maktab ichida. Qolgan holatlar tinch.
  const tone: TileTone = p.tone === 'in' ? 'sun' : p.tone === 'alert' ? 'alert' : 'calm';
  return <StatTile value={value} label={label} onPress={() => router.navigate('/davomat')} live={p.tone === 'in'} tone={tone} />;
}

type TileTone = 'sun' | 'alert' | 'calm';

const TILE: Record<TileTone, { bg: string; fg: string; sub: string; btn: string; arrow: string }> = {
  sun: { bg: colors.sun, fg: colors.board, sub: colors.board, btn: colors.board, arrow: colors.sun },
  alert: { bg: colors.alert, fg: colors.sheet, sub: colors.sheet, btn: colors.sheet, arrow: colors.alert },
  calm: { bg: colors.paper, fg: colors.ink, sub: colors.slate, btn: colors.board, arrow: colors.chalk },
};

function StatTile({ value, label, onPress, live, tone = 'calm' }: { value: string; label: string; onPress: () => void; live?: boolean; tone?: TileTone }) {
  const t = TILE[tone];
  return (
    <Press
      onPress={onPress}
      haptic="tap"
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={{ flex: 1, minHeight: 92, borderRadius: radius.block, backgroundColor: t.bg, paddingVertical: space.lg, paddingLeft: space.lg, paddingRight: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ flexShrink: 1, fontFamily: fonts.displayMedium, fontSize: value.length > 6 ? 19 : 24, lineHeight: 28, letterSpacing: -0.6, fontVariant: ['tabular-nums'] }}
            c={t.fg}>
            {value}
          </T>
          {live ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.board }} /> : null}
        </View>
        <T v="small" c={t.sub} numberOfLines={2} style={{ marginTop: 2 }}>{label}</T>
      </View>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.btn, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="chevron-right" size={20} color={t.arrow} />
      </View>
    </Press>
  );
}

// ------------------------------------------------------------------ doska qismi

const CHIPS: { label: string; icon: IconName; to: string }[] = [
  { label: 'Davomat', icon: 'log-in', to: '/davomat' },
  { label: 'Menyu', icon: 'coffee', to: '/menyu' },
  { label: 'Jadval', icon: 'calendar', to: '/jadval' },
  { label: 'Baholar', icon: 'award', to: '/baholar' },
  { label: 'Vazifa', icon: 'edit-3', to: '/vazifa' },
  { label: 'Xabarlar', icon: 'bell', to: '/xabarlar' },
];

function QuickChips() {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.sm }}>
      {CHIPS.map((c) => (
        <Press
          key={c.to}
          onPress={() => (c.to === '/xabarlar' ? router.push('/xabarlar') : router.navigate(c.to as never))}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 6, paddingRight: space.lg, paddingVertical: 6, borderRadius: radius.chip, backgroundColor: colors.boardRaised }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.boardDeep, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={c.icon} size={16} color={colors.sun} />
          </View>
          <T v="bodyStrong" c={colors.chalk}>{c.label}</T>
        </Press>
      ))}
    </ScrollView>
  );
}

function DarkHeading({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.xxl, marginBottom: space.md }}>
      <T style={{ fontFamily: fonts.displayMedium, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 }} c={colors.chalk} accessibilityRole="header">{children}</T>
      {action ? (
        <Press onPress={onAction} hitSlop={8} accessibilityRole="link">
          <T v="smallStrong" c={colors.chalkDim}>{action}</T>
        </Press>
      ) : null}
    </View>
  );
}

function currentBlocks(blocks: ScheduleBlock[], now: Date) {
  const m = minutesNow(now);
  return { current: blocks.find((b) => toMinutes(b.start) <= m && m < toMinutes(b.end)), next: blocks.find((b) => toMinutes(b.start) > m) };
}

type NextDay = { date: Date; /** "Ertaga" yoki "Dushanba" */ name: string; /** "ertaga" yoki "dushanbada" */ label: string; blocks: ScheduleBlock[] };

/** Bugundan keyingi birinchi darsli kun (yakshanba o'tkaziladi). "Ertaga" yoki hafta kuni nomi bilan. */
function nextSchoolDay(days: ScheduleDay[], now: Date): NextDay | null {
  for (let i = 1; i <= 7; i++) {
    const date = addDays(now, i);
    const wd = date.getDay();
    if (wd === 0) continue;
    const blocks = days.find((d) => d.weekday === wd)?.blocks ?? [];
    if (blocks.some((b) => b.kind === 'lesson')) {
      const name = i === 1 ? 'Ertaga' : WEEKDAYS[wd];
      return { date, blocks, name, label: i === 1 ? 'ertaga' : `${WEEKDAYS[wd].toLowerCase()}da` };
    }
  }
  return null;
}

function Body({ data, now, onSelect, selected, nextDay, homework }: { data: TodaySummary; now: Date; onSelect: (b: ScheduleBlock) => void; selected: ScheduleBlock | null; nextDay: NextDay | null; homework: Homework[] }) {
  const p = presence(data, now);
  const a = data.attendance;
  const inside = !!a.inAt && !a.outAt;
  const { current, next } = currentBlocks(data.schedule, now);
  const announcements = data.notices.filter((n) => n.kind === 'announcement').slice(0, 1);
  const stayed = a.inAt ? ((a.outAt ? new Date(a.outAt) : now).getTime() - new Date(a.inAt).getTime()) / 60000 : 0;

  return (
    <>
      {/* Dam olish kuni: bugun haqida takrorlash o'rniga — keyingi o'quv kuni */}
      {a.status === 'holiday' ? <NextDayCard nextDay={nextDay} homework={homework} /> : (<>
      {/* Bugungi kun */}
      <DarkHeading action="Jadval" onAction={() => router.navigate('/jadval')}>Bugungi kun</DarkHeading>
      <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block, padding: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: p.tone === 'in' ? colors.sun : p.tone === 'alert' ? colors.alert : colors.chalkDim }} />
            <T v="subhead" c={colors.chalk}>{p.state}</T>
          </View>
          {a.inAt ? (
            <View style={{ borderWidth: 1, borderColor: colors.boardLine, borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 3 }}>
              <T v="micro" c={colors.chalkDim}>{durationLabel(stayed)}</T>
            </View>
          ) : null}
        </View>
        {data.schedule.length ? (
          <DayRibbon blocks={data.schedule} attendance={a} now={now} live selected={selected} onSelect={onSelect} />
        ) : (
          <T c={colors.chalkDim}>{p.note ?? 'Bugun darslar yo‘q.'}</T>
        )}
        {inside && (current || next) ? (
          <Press onPress={() => onSelect((current ?? next)!)} haptic="tap" style={{ marginTop: space.md, flexDirection: 'row', gap: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.boardLine }}>
            {current ? <NowCell caption={`Hozir, ${current.end} gacha`} block={current} strong /> : null}
            {next ? <NowCell caption={`Keyin, ${next.start} da`} block={next} /> : null}
          </Press>
        ) : null}
        {p.tone === 'alert' && data.student.classTeacher.phone ? (
          <Press
            onPress={() => Linking.openURL(`tel:${data.student.classTeacher.phone.replace(/\s/g, '')}`)}
            haptic="tap"
            style={{ marginTop: space.lg, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chalk, borderRadius: radius.chip, paddingVertical: space.md }}>
            <Icon name="phone" size={16} color={colors.board} />
            <T v="bodyStrong" c={colors.board}>Sinf rahbariga qo‘ng‘iroq qilish</T>
          </Press>
        ) : null}
      </View>
      </>)}

      {/* E'lon */}
      {announcements.length ? (
        <>
          <DarkHeading action="Barchasi" onAction={() => router.push('/xabarlar')}>E’lonlar</DarkHeading>
          {announcements.map((n) => <AnnouncementCard key={n._id} n={n} now={now} />)}
        </>
      ) : null}

      {/* Menyu */}
      {data.menu.meals.length ? (
        <>
          <DarkHeading action="Haftalik" onAction={() => router.navigate('/menyu')}>Bugungi menyu</DarkHeading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.xl }} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md }}>
            {data.menu.meals.map((m) => <MealTile key={m.kind} meal={m} allergies={data.student.allergies} />)}
          </ScrollView>
        </>
      ) : null}

      {/* Baholar */}
      {data.recentGrades.length ? (
        <>
          <DarkHeading action="Barchasi" onAction={() => router.navigate('/baholar')}>So‘nggi baholar</DarkHeading>
          <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block }}>
            {data.recentGrades.map((g, i) => <GradeRow key={g._id} grade={g} first={i === 0} />)}
          </View>
        </>
      ) : null}
    </>
  );
}

function NextDayCard({ nextDay, homework }: { nextDay: NextDay | null; homework: Homework[] }) {
  if (!nextDay) return null;
  const lessons = nextDay.blocks.filter((b) => b.kind === 'lesson');
  const first = lessons[0];
  const last = lessons[lessons.length - 1];
  const due = homework.filter((h) => h.dueDate === ymd(nextDay.date) && !h.done);
  return (
    <>
      <DarkHeading action="Jadval" onAction={() => router.navigate('/jadval')}>{nextDay.name === 'Ertaga' ? 'Ertangi kun' : nextDay.name}</DarkHeading>
      <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block, padding: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
          <T style={{ fontFamily: fonts.displayLight, fontSize: 36, lineHeight: 40, letterSpacing: -1.2, fontVariant: ['tabular-nums'] }} c={colors.chalk}>{first.start}</T>
          <T c={colors.chalkDim}>dan {last.end} gacha, {lessons.length} ta dars</T>
        </View>
        <T v="small" c={colors.chalkDim} style={{ marginTop: space.md }} numberOfLines={2}>
          {lessons.map((l) => l.title).join(', ')}
        </T>
        <Press
          onPress={() => router.navigate('/vazifa')}
          haptic="tap"
          accessibilityRole="button"
          style={{ marginTop: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.boardLine, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon name="edit-3" size={16} color={due.length ? colors.sun : colors.chalkDim} />
          <T v="bodyStrong" c={colors.chalk} style={{ flex: 1 }} numberOfLines={1}>
            {due.length ? `${due.length} ta vazifa ${nextDay.label} topshiriladi` : `${nextDay.name === 'Ertaga' ? 'Ertaga' : nextDay.name + 'ga'} vazifa yo‘q`}
          </T>
          {due.length ? <Icon name="chevron-right" size={18} color={colors.chalkDim} /> : null}
        </Press>
      </View>
    </>
  );
}

function NowCell({ caption, block, strong }: { caption: string; block: ScheduleBlock; strong?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <T v="micro" c={strong ? colors.sun : colors.chalkDim}>{caption}</T>
      <T v="subhead" c={colors.chalk} numberOfLines={1} style={{ marginTop: 2 }}>{block.title}</T>
      {block.teacher || block.room ? <T v="small" c={colors.chalkDim} numberOfLines={1}>{block.teacher ?? block.room}</T> : null}
    </View>
  );
}

function ago(iso: string, now: Date) {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} daq oldin`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} soat oldin`;
  return shortDate(new Date(iso));
}

function AnnouncementCard({ n, now }: { n: Notice; now: Date }) {
  return (
    <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block, padding: space.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
        <T style={{ flex: 1, fontFamily: fonts.displayMedium, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 }} c={colors.chalk}>{n.title}</T>
        <View style={{ borderWidth: 1, borderColor: colors.boardLine, borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 3 }}>
          <T v="micro" c={colors.chalkDim}>{ago(n.at, now)}</T>
        </View>
      </View>
      {n.body ? <T c={colors.chalkDim} style={{ marginTop: space.sm }}>{n.body}</T> : null}
      <Press
        onPress={() => router.push('/xabarlar')}
        haptic="tap"
        accessibilityRole="button"
        style={{ marginTop: space.lg, backgroundColor: colors.sheet, borderRadius: radius.chip, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
        <T v="bodyStrong">Batafsil</T>
        <Icon name="arrow-right" size={16} color={colors.ink} />
      </Press>
    </View>
  );
}

/** Suratli plita: surat ustida xira shisha yozuv. Surat bo'lmasa — yumshoq to'q fon va belgi. */
function MealTile({ meal, allergies }: { meal: Meal; allergies: string[] }) {
  const cover = meal.imageUrl ?? meal.dishes.find((d) => d.imageUrl)?.imageUrl;
  const hits = allergyHits(meal, allergies);
  const kcal = meal.dishes.reduce((s, d) => s + (d.kcal ?? 0), 0);
  return (
    <Press onPress={() => router.navigate('/menyu')} style={{ width: 168, height: 200, borderRadius: radius.block, overflow: 'hidden', backgroundColor: colors.boardRaised, borderWidth: hits.length ? 2 : 0, borderColor: colors.alert }}>
      {cover ? (
        <Photo uri={cover} width="100%" height={200} radius={0} fallback="coffee" label={MEAL_LABEL[meal.kind]} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#24524A' }}>
          <Icon name="coffee" size={30} color={colors.chalkDim} />
        </View>
      )}
      <View style={{ position: 'absolute', left: 8, right: 8, bottom: 8, borderRadius: radius.small, paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: 'rgba(238,243,238,0.9)' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T v="subhead">{MEAL_LABEL[meal.kind]}</T>
          <T v="micro" c={colors.slate}>{meal.time}</T>
        </View>
        <T v="micro" c={hits.length ? colors.alert : colors.slate} numberOfLines={1}>
          {hits.length ? 'Tarkibida allergen bor' : `${kcal} kkal, ${meal.dishes.length} ta taom`}
        </T>
      </View>
    </Press>
  );
}

function GradeRow({ grade, first }: { grade: Grade; first: boolean }) {
  const c = gradeColor(grade.value);
  const tile = grade.value >= 4.5 ? { bg: colors.sun, fg: colors.board } : c;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md + 2, borderTopWidth: first ? 0 : 1, borderTopColor: colors.boardLine }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: tile.bg, alignItems: 'center', justifyContent: 'center' }}>
        <T style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 24 }} c={tile.fg}>{grade.value}</T>
      </View>
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" c={colors.chalk} numberOfLines={1}>{grade.subject}</T>
        <T v="small" c={colors.chalkDim} numberOfLines={1}>{grade.comment ?? grade.teacher}</T>
      </View>
      <T v="small" c={colors.chalkDim}>{shortDate(parseYmd(grade.date))}</T>
    </View>
  );
}

function BlockDetail({ block, now }: { block: ScheduleBlock; now: Date }) {
  const m = minutesNow(now);
  const s = toMinutes(block.start);
  const e = toMinutes(block.end);
  const status = m >= e ? 'Tugagan' : m >= s ? `Davom etmoqda, ${Math.round(e - m)} daqiqa qoldi` : `${Math.round(s - m)} daqiqadan keyin boshlanadi`;
  const KIND: Record<ScheduleBlock['kind'], string> = { lesson: 'Dars', meal: 'Ovqatlanish', activity: 'Mashg‘ulot', rest: 'Dam olish' };
  return (
    <View style={{ gap: space.lg }}>
      <View>
        <T v="small" c={colors.slate}>{KIND[block.kind]}</T>
        <T v="title" style={{ marginTop: 2 }}>{block.title}</T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
        <T style={type.bigNumeral}>{block.start}</T>
        <T v="body" c={colors.mist}>dan</T>
        <T style={type.bigNumeral}>{block.end}</T>
        <T v="body" c={colors.mist}>gacha</T>
      </View>
      <T v="smallStrong" c={m >= s && m < e ? colors.leaf : colors.slate}>{status}</T>
      {block.teacher || block.room ? (
        <View style={{ backgroundColor: colors.sheet, borderRadius: radius.block, padding: space.lg, gap: space.md }}>
          {block.teacher ? <DetailRow icon="user" text={block.teacher} /> : null}
          {block.room ? <DetailRow icon="map-pin" text={block.room} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function DetailRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Icon name={icon} size={17} color={colors.slate} />
      <T v="bodyStrong">{text}</T>
    </View>
  );
}

function DarkSkeleton() {
  return (
    <View style={{ marginTop: space.xxl, gap: space.lg }}>
      <Bone w={150} h={20} tone="dark" />
      <Bone h={130} r={radius.block} tone="dark" />
      <Bone w={150} h={20} tone="dark" />
      <Bone h={150} r={radius.block} tone="dark" />
    </View>
  );
}
