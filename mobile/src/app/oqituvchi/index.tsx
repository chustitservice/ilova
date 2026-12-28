import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { teacherApi } from '@/api/client';
import type { AttendanceDay, TeacherDay, TeacherLesson } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { TeacherMenu } from '@/components/TeacherMenu';
import { addDays, durationLabel, greeting, hhmm, minutesNow, toMinutes, WEEKDAYS, WEEKDAYS_SHORT, ymd } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { useTeacher } from '@/store/session';
import { colors, fonts, radius, space } from '@/theme/tokens';

export default function TeacherScheduleScreen() {
  const teacher = useTeacher();
  const now = useNow();
  const todayWd = now.getDay();
  const [wd, setWd] = useState(todayWd >= 1 && todayWd <= 6 ? todayWd : 1);
  const q = useQuery(`tsched:${teacher._id}`, () => teacherApi.schedule());
  const att = useQuery(`tatt:${teacher._id}:${now.getFullYear()}-${now.getMonth()}`, () => teacherApi.attendance(now.getFullYear(), now.getMonth()));
  const attToday = att.data?.find((d) => d.date === ymd(now));
  const refresh = () => {
    q.refresh();
    att.refresh();
  };
  const days = q.data ?? [];
  const lessons = days.find((d) => d.weekday === wd)?.lessons ?? [];
  const hasSaturday = days.some((d) => d.weekday === 6 && d.lessons.length);
  const isToday = wd === todayWd;
  const weekTotal = days.reduce((n, d) => n + d.lessons.length, 0);

  const tabs = (
    <View style={{ flexDirection: 'row', gap: space.xs, paddingBottom: space.md }}>
      {(hasSaturday ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]).map((d) => {
        const sel = d === wd;
        const count = days.find((x) => x.weekday === d)?.lessons.length ?? 0;
        return (
          <Pressable
            key={d}
            onPress={() => setWd(d)}
            accessibilityRole="tab"
            accessibilityLabel={`${WEEKDAYS[d]}, ${count} ta dars`}
            accessibilityState={{ selected: sel }}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: 14, backgroundColor: sel ? colors.board : colors.sheet, borderWidth: 1, borderColor: sel ? colors.board : colors.rule, opacity: pressed ? 0.8 : 1 })}>
            <T v="smallStrong" c={sel ? colors.chalk : colors.ink}>{WEEKDAYS_SHORT[d]}</T>
            <T v="micro" c={sel ? colors.chalkDim : colors.mist}>{count || '–'}</T>
            <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 2, backgroundColor: d === todayWd ? (sel ? colors.sun : colors.board) : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Screen title="Jadvalim" below={tabs} right={<TeacherMenu />} refreshing={q.refreshing} onRefresh={refresh}>
      {q.loading ? <Loading /> : null}
      {q.error && !q.data ? <ErrorState message={q.error} onRetry={q.retry} /> : null}
      {isToday ? <TodayAttendance day={attToday} /> : null}
      {q.data && isToday ? <NowCard days={days} now={now} /> : null}
      {q.data ? (
        <T v="small" c={colors.slate} style={{ marginTop: space.sm, marginBottom: space.lg }}>
          {greeting(now)}, {teacher.fullName.split(' ')[0]}. {WEEKDAYS[wd]}: {lessons.length ? `${lessons.length} ta dars` : 'dars yo‘q'}. Haftada jami {weekTotal} ta.
        </T>
      ) : null}
      {q.data && !lessons.length ? <Empty icon="coffee" title="Bu kuni darsingiz yo‘q" /> : null}
      {lessons.map((l) => (
        <LessonRow key={l.start + l.className} lesson={l} state={isToday ? stateOf(l, now) : 'future'} />
      ))}
      {lessons.length ? (
        <T v="small" c={colors.mist} style={{ marginTop: space.md, textAlign: 'center' }}>
          Darsni bossangiz, shu sinfga baho qo‘yish ochiladi.
        </T>
      ) : null}
    </Screen>
  );
}

/** Bugun qachon kelgani va ketgani. Darssiz kunda yozuv ham bo'lmasa — ko'rinmaydi. */
function TodayAttendance({ day }: { day?: AttendanceDay }) {
  if (!day || day.status === 'holiday') return null;
  const late = day.status === 'late';
  const title = day.inAt
    ? `Bugun ${hhmm(day.inAt)} da keldingiz`
    : day.status === 'nodata' ? 'Bugun Face ID’dan ma’lumot kelmagan' : 'Bugun hali qayd etilmagansiz';
  const sub = [late ? 'Birinchi darsga kechikdingiz' : null, day.outAt ? `${hhmm(day.outAt)} da ketdingiz` : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => router.navigate('/oqituvchi/davomat')}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub ? `${sub}. ` : ''}Davomatni ochish`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs, marginBottom: space.sm, padding: space.md, borderRadius: radius.block, backgroundColor: colors.sheet, borderWidth: 1, borderColor: colors.rule, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: late ? colors.sunSoft : day.inAt ? colors.leafSoft : colors.paper }}>
        <Icon name="log-in" size={16} color={late ? colors.sunInk : day.inAt ? colors.leafInk : colors.slate} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="bodyStrong">{title}</T>
        {sub ? <T v="small" c={late ? colors.sunInk : colors.slate}>{sub}</T> : null}
      </View>
      <Icon name="chevron-right" size={18} color={colors.mist} />
    </Pressable>
  );
}

const openGrade = (l: TeacherLesson) => router.navigate({ pathname: '/oqituvchi/baho', params: { className: l.className, subject: l.subject } });
const openHomework = (l: TeacherLesson) => router.push({ pathname: '/yangi-vazifa', params: { className: l.className, subject: l.subject } });

/** Bugungi joriy yoki keyingi dars: eng ko'p kerak bo'ladigan ikki amal bilan. */
function NowCard({ days, now }: { days: TeacherDay[]; now: Date }) {
  const today = days.find((d) => d.weekday === now.getDay())?.lessons ?? [];
  const m = minutesNow(now);
  const current = today.find((l) => m >= toMinutes(l.start) && m < toMinutes(l.end));
  const next = today.find((l) => toMinutes(l.start) > m);
  const lesson = current ?? next;

  if (!lesson) {
    // Bugun dars qolmagan — keyingi ish kunidagi birinchi dars
    let tomorrow: { date: Date; lesson: TeacherLesson } | null = null;
    for (let i = 1; i <= 7 && !tomorrow; i++) {
      const d = addDays(now, i);
      const first = days.find((x) => x.weekday === d.getDay())?.lessons[0];
      if (first) tomorrow = { date: d, lesson: first };
    }
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs, padding: space.lg, borderRadius: radius.block, backgroundColor: colors.sheet, borderWidth: 1, borderColor: colors.rule }}>
        <Icon name="moon" size={18} color={colors.slate} />
        <View style={{ flex: 1 }}>
          <T v="bodyStrong">{today.length ? 'Bugungi darslar tugadi' : 'Bugun darsingiz yo‘q'}</T>
          {tomorrow ? (
            <T v="small" c={colors.slate}>
              {i18nDay(tomorrow.date, now)} birinchi dars {tomorrow.lesson.start} da, {tomorrow.lesson.className}, {tomorrow.lesson.subject}
            </T>
          ) : null}
        </View>
      </View>
    );
  }

  const isNow = lesson === current;
  const left = isNow ? toMinutes(lesson.end) - m : toMinutes(lesson.start) - m;
  return (
    <View style={{ marginTop: space.xs, backgroundColor: colors.board, borderRadius: radius.panel - 6, padding: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: isNow ? colors.sun : colors.chalkDim }} />
        <T v="smallStrong" c={isNow ? colors.sun : colors.chalkDim}>
          {isNow ? `Hozir, tugashiga ${durationLabel(left)}` : `Keyingi dars, ${durationLabel(left)}dan keyin`}
        </T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md, marginTop: space.md }}>
        <T style={{ fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 44, letterSpacing: -1 }} c={colors.chalk}>{lesson.className}</T>
        <View style={{ flex: 1, paddingBottom: 4 }}>
          <T v="bodyStrong" c={colors.chalk} numberOfLines={1}>{lesson.subject}</T>
          <T v="small" c={colors.chalkDim}>{lesson.start}–{lesson.end}{lesson.room ? `, ${lesson.room}` : ''}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
        <Pressable onPress={() => openGrade(lesson)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.md, borderRadius: radius.chip, backgroundColor: colors.sun, opacity: pressed ? 0.85 : 1 })}>
          <Icon name="award" size={16} color={colors.board} />
          <T v="bodyStrong" c={colors.board}>Baho qo‘yish</T>
        </Pressable>
        <Pressable onPress={() => openHomework(lesson)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.md, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.chalkDim, opacity: pressed ? 0.7 : 1 })}>
          <Icon name="edit-3" size={16} color={colors.chalk} />
          <T v="bodyStrong" c={colors.chalk}>Vazifa berish</T>
        </Pressable>
      </View>
    </View>
  );
}

function i18nDay(d: Date, now: Date) {
  return addDays(now, 1).toDateString() === d.toDateString() ? 'Ertaga' : WEEKDAYS[d.getDay()];
}

function stateOf(l: TeacherLesson, now: Date): 'past' | 'now' | 'future' {
  const m = minutesNow(now);
  if (m >= toMinutes(l.end)) return 'past';
  if (m >= toMinutes(l.start)) return 'now';
  return 'future';
}

function LessonRow({ lesson, state }: { lesson: TeacherLesson; state: 'past' | 'now' | 'future' }) {
  const active = state === 'now';
  const open = () => openGrade(lesson);
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${lesson.start}, ${lesson.className}, ${lesson.subject}. Baho qo‘yish`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        marginBottom: space.sm,
        borderRadius: radius.block,
        backgroundColor: active ? colors.board : colors.sheet,
        borderWidth: active ? 0 : 1,
        borderColor: colors.rule,
        opacity: pressed ? 0.8 : state === 'past' ? 0.6 : 1,
      })}>
      <View style={{ width: 48 }}>
        <T v="numeral" c={active ? colors.chalk : colors.ink}>{lesson.start}</T>
        <T v="micro" c={active ? colors.chalkDim : colors.mist}>{lesson.end}</T>
      </View>
      <View style={{ minWidth: 52, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.tight, backgroundColor: active ? colors.sun : colors.leafSoft, alignItems: 'center' }}>
        <T style={{ fontFamily: fonts.display, fontSize: 14, lineHeight: 20 }} c={active ? colors.board : '#1B5238'}>{lesson.className}</T>
      </View>
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" c={active ? colors.chalk : colors.ink}>{lesson.subject}</T>
        {lesson.room || active ? (
          <T v="small" c={active ? colors.sun : colors.slate}>{[active ? 'hozir' : null, lesson.room].filter(Boolean).join(' · ')}</T>
        ) : null}
      </View>
      <Icon name="chevron-right" size={18} color={active ? colors.chalkDim : colors.mist} />
    </Pressable>
  );
}
