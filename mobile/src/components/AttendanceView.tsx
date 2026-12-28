import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import type { AttendanceDay, DayStatus } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { Icon } from '@/components/Icon';
import { Screen, SectionTitle } from '@/components/Screen';
import { ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { hhmm, MONTHS, MONTHS_TITLE, parseYmd, WEEKDAYS, ymd } from '@/lib/time';
import { colors, radius, space, type } from '@/theme/tokens';

const STATUS: Record<DayStatus, { label: string; color: string; ring?: boolean }> = {
  present: { label: 'Vaqtida', color: colors.leafBright },
  late: { label: 'Kechikdi', color: colors.sun },
  absent: { label: 'Kelmadi', color: colors.alertBright },
  excused: { label: 'Sababli', color: colors.chalkDim, ring: true },
  holiday: { label: 'Dam olish', color: 'transparent' },
  future: { label: '', color: 'transparent' },
  nodata: { label: 'Ma’lumot yo‘q', color: colors.chalkDim, ring: true },
};

const SCHOOL: DayStatus[] = ['present', 'late', 'absent', 'excused'];

/**
 * Oylik davomat ekrani: ota-onaga — farzandniki, o'qituvchiga — o'zniki.
 * `own` — o'qituvchining o'zi: "olib ketdi" va "sababli" kabi faqat o'quvchiga tegishli matnlar ko'rinmaydi.
 */
export function AttendanceView({ id, load, own = false, right }: { id: string; load: (year: number, month: number) => Promise<AttendanceDay[]>; own?: boolean; right?: ReactNode }) {
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState<string>(ymd(today));
  const q = useQuery(`${id}:${cursor.y}-${cursor.m}`, () => load(cursor.y, cursor.m));
  const isCurrentMonth = cursor.y === today.getFullYear() && cursor.m === today.getMonth();

  const shift = (d: number) => {
    const date = new Date(cursor.y, cursor.m + d, 1);
    setCursor({ y: date.getFullYear(), m: date.getMonth() });
  };

  const nav = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: space.md }}>
      <T v="heading">{MONTHS_TITLE[cursor.m]} {cursor.y}</T>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <NavButton icon="chevron-left" label="Oldingi oy" onPress={() => shift(-1)} />
        <NavButton icon="chevron-right" label="Keyingi oy" onPress={() => shift(1)} disabled={isCurrentMonth} />
      </View>
    </View>
  );

  return (
    <Screen tone="board" title="Davomat" below={nav} right={right} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? <Loading onBoard /> : null}
      {q.error && !q.data ? <ErrorState onBoard message={q.error} onRetry={q.retry} /> : null}
      {q.data ? <Month days={q.data} own={own} selected={selected} onSelect={setSelected} /> : null}
    </Screen>
  );
}

function NavButton({ icon, label, onPress, disabled }: { icon: 'chevron-left' | 'chevron-right'; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Icon name={icon} size={18} color={colors.ink} />
    </Press>
  );
}

function Month({ days, own, selected, onSelect }: { days: AttendanceDay[]; own: boolean; selected: string; onSelect: (d: string) => void }) {
  const todayKey = ymd(new Date());
  const stats = useMemo(() => {
    const school = days.filter((d) => SCHOOL.includes(d.status));
    const came = school.filter((d) => d.status === 'present' || d.status === 'late');
    const late = school.filter((d) => d.status === 'late').length;
    const ins = came.filter((d) => d.inAt).map((d) => { const x = new Date(d.inAt!); return x.getHours() * 60 + x.getMinutes(); });
    const avg = ins.length ? Math.round(ins.reduce((a, b) => a + b, 0) / ins.length) : null;
    return {
      came: came.length,
      school: school.length,
      late,
      avg: avg != null ? `${String(Math.floor(avg / 60)).padStart(2, '0')}:${String(avg % 60).padStart(2, '0')}` : '—',
    };
  }, [days]);

  const first = parseYmd(days[0].date);
  const lead = (first.getDay() + 6) % 7; // dushanbadan boshlab
  const cells: (AttendanceDay | null)[] = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const sel = days.find((d) => d.date === selected);
  const history = days.filter((d) => SCHOOL.includes(d.status)).reverse();

  return (
    <>
      {/* Oy natijasi — katta yengil raqamlar, quti emas */}
      <View style={{ flexDirection: 'row', marginBottom: space.xl }}>
        <Stat value={`${stats.came}`} suffix={`/${stats.school}`} label="kun keldi" />
        <Stat value={String(stats.late)} label={stats.late === 0 ? 'kechikmadi' : 'marta kechikdi'} />
        <Stat value={stats.avg} label="o‘rtacha kelish" />
      </View>

      {/* Kalendar */}
      <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block, padding: space.md }}>
        <View style={{ flexDirection: 'row', paddingBottom: space.sm }}>
          {['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((d) => (
            <T key={d} v="micro" c={colors.chalkDim} style={{ flex: 1, textAlign: 'center' }}>{d}</T>
          ))}
        </View>
        {weeks.map((w, i) => (
          <View key={i} style={{ flexDirection: 'row' }}>
            {w.map((d, j) => {
              if (!d) return <View key={j} style={{ flex: 1, height: 50 }} />;
              const st = STATUS[d.status];
              const isSel = d.date === selected;
              const isToday = d.date === todayKey;
              const muted = d.status === 'holiday' || d.status === 'future' || d.status === 'nodata';
              const n = parseYmd(d.date).getDate();
              return (
                <Press
                  key={j}
                  onPress={() => onSelect(d.date)}
                  scale={0.9}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSel }}
                  accessibilityLabel={`${n}-${MONTHS[parseYmd(d.date).getMonth()]}. ${st.label}`}
                  style={{ flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' }}>
                  <View
                    style={{
                      width: 40,
                      height: 44,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      backgroundColor: isSel ? colors.chalk : 'transparent',
                      borderWidth: isToday && !isSel ? 1.5 : 0,
                      borderColor: colors.chalkDim,
                    }}>
                    <T v="numeral" c={isSel ? colors.board : colors.chalk} style={{ opacity: muted && !isSel ? 0.45 : 1 }}>{n}</T>
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        backgroundColor: st.ring ? 'transparent' : st.color,
                        borderWidth: st.ring ? 1.3 : 0,
                        borderColor: st.color,
                      }}
                    />
                  </View>
                </Press>
              );
            })}
          </View>
        ))}
        <Legend own={own} />
      </View>

      {sel ? <DayDetail day={sel} own={own} /> : null}

      {history.length ? (
        <>
          <SectionTitle onBoard>Kelish va ketish</SectionTitle>
          <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block }}>
            {history.map((d, i) => <HistoryRow key={d.date} day={d} own={own} first={i === 0} onPress={() => onSelect(d.date)} />)}
          </View>
        </>
      ) : null}
    </>
  );
}

function Stat({ value, suffix, label }: { value: string; suffix?: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <T style={[type.bigNumeral, { fontSize: 32, lineHeight: 36, letterSpacing: -1 }]} c={colors.chalk}>{value}</T>
        {suffix ? <T style={[type.subhead, { fontFamily: type.numeral.fontFamily, fontVariant: ['tabular-nums'] }]} c={colors.chalkDim}>{suffix}</T> : null}
      </View>
      <T v="small" c={colors.chalkDim}>{label}</T>
    </View>
  );
}

function Dot({ status, size = 7 }: { status: DayStatus; size?: number }) {
  const s = STATUS[status];
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: s.ring ? 'transparent' : s.color, borderWidth: s.ring ? 1.3 : 0, borderColor: s.color }} />;
}

function Legend({ own }: { own: boolean }) {
  const items: DayStatus[] = own ? ['present', 'late', 'absent', 'nodata'] : ['present', 'late', 'absent', 'excused', 'nodata'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs, marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.boardLine, justifyContent: 'center' }}>
      {items.map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot status={k} />
          <T v="micro" c={colors.chalkDim}>{STATUS[k].label}</T>
        </View>
      ))}
    </View>
  );
}

/** Tanlangan kun — doska ustidagi yagona och sirt, ko'z birinchi shu yerga tushadi. */
function DayDetail({ day, own }: { day: AttendanceDay; own: boolean }) {
  const date = parseYmd(day.date);
  const title = `${date.getDate()}-${MONTHS[date.getMonth()]}, ${WEEKDAYS[date.getDay()].toLowerCase()}`;
  const st = STATUS[day.status];
  const showStatus = st.label && day.status !== 'holiday' && day.status !== 'future';
  return (
    <View style={{ marginTop: space.md, backgroundColor: colors.paper, borderRadius: radius.block, padding: space.xl }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="smallStrong" c={colors.slate}>{title}</T>
        {showStatus ? (
          <View style={{ borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: day.status === 'late' ? colors.sunSoft : day.status === 'absent' ? colors.alertSoft : day.status === 'present' ? colors.leafSoft : colors.rule }}>
            <T v="micro" c={day.status === 'late' ? colors.sunInk : day.status === 'absent' ? colors.alertInk : day.status === 'present' ? colors.leafInk : colors.slate}>{st.label}</T>
          </View>
        ) : null}
      </View>
      {day.inAt ? (
        <View style={{ flexDirection: 'row', marginTop: space.lg, gap: space.xl }}>
          <View style={{ flex: 1 }}>
            <T style={type.bigNumeral} c={day.status === 'late' ? colors.sunInk : colors.ink}>{hhmm(day.inAt)}</T>
            <T v="small" c={colors.slate}>keldi</T>
          </View>
          <View style={{ width: 1, backgroundColor: colors.ruleStrong }} />
          <View style={{ flex: 1 }}>
            <T style={type.bigNumeral}>{day.outAt ? hhmm(day.outAt) : '—'}</T>
            <T v="small" c={colors.slate} numberOfLines={1}>
              {day.outAt ? (day.pickedUpBy ? `ketdi, ${day.pickedUpBy}` : 'ketdi') : 'chiqish qayd etilmagan'}
            </T>
          </View>
        </View>
      ) : (
        <T v="subhead" style={{ marginTop: space.md }}>
          {day.status === 'holiday'
            ? (own ? 'Bu kuni darsingiz yo‘q' : 'Dam olish kuni, darslar yo‘q')
            : day.status === 'future'
              ? 'Bu kun uchun hali qayd yo‘q'
              : day.status === 'nodata'
                ? 'Bu kuni turniketdan ma’lumot kelmagan'
                : `${st.label}${day.note ? `. ${day.note}` : ''}`}
        </T>
      )}
    </View>
  );
}

/**
 * Kun qatori. Odatiy kun jim turadi; ko'zga faqat istisno tashlanadi — kechikish va kelmaslik.
 * (Har qatorda takrorlanadigan "Face ID orqali tasdiqlandi" olib tashlandi: hamma kun uchun bir xil edi.)
 */
function HistoryRow({ day, own, first, onPress }: { day: AttendanceDay; own: boolean; first: boolean; onPress: () => void }) {
  const date = parseYmd(day.date);
  const st = STATUS[day.status];
  const late = day.status === 'late';
  const absent = day.status === 'absent';
  return (
    <Press
      onPress={onPress}
      scale={0.985}
      accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: first ? 0 : 1, borderTopColor: colors.boardLine }}>
      <View style={{ width: 44, alignItems: 'center' }}>
        <T style={[type.heading, { fontVariant: ['tabular-nums'] }]} c={colors.chalk}>{date.getDate()}</T>
        <T v="micro" c={colors.chalkDim}>{WEEKDAYS[date.getDay()].slice(0, 3).toLowerCase()}</T>
      </View>
      <View style={{ flex: 1 }}>
        {day.inAt ? (
          <>
            <T v="subhead" c={colors.chalk} style={{ fontVariant: ['tabular-nums'] }}>
              {hhmm(day.inAt)} – {day.outAt ? hhmm(day.outAt) : '…'}
            </T>
            {own && day.outAt ? null : (
              <T v="small" c={colors.chalkDim} numberOfLines={1}>
                {day.pickedUpBy ? `Olib ketdi: ${day.pickedUpBy}` : day.outAt ? 'O‘zi ketdi' : 'Chiqish qayd etilmagan'}
              </T>
            )}
          </>
        ) : (
          <>
            <T v="subhead" c={absent ? colors.alertBright : colors.chalk}>{st.label}</T>
            {day.note ? <T v="small" c={colors.chalkDim} numberOfLines={2}>{day.note}</T> : null}
          </>
        )}
      </View>
      {late ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot status="late" />
          <T v="smallStrong" c={colors.sun}>Kechikdi</T>
        </View>
      ) : null}
    </Press>
  );
}
