import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { teacherApi } from '@/api/client';
import type { ClassStudent, Grade, GradeKind } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { CommentSheet } from '@/components/CommentSheet';
import { gradeColor, GradeMark } from '@/components/GradeMark';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { TeacherMenu } from '@/components/TeacherMenu';
import { classSubjects, pairKey, recentSchoolDays, type ClassSubject } from '@/lib/teacher';
import { longDate, parseYmd, WEEKDAYS_SHORT, ymd } from '@/lib/time';
import { useTeacher } from '@/store/session';
import { colors, fonts, radius, space } from '@/theme/tokens';

const VALUES: Grade['value'][] = [5, 4, 3, 2, 1];
const KINDS: { kind: GradeKind; label: string; icon: IconName }[] = [
  { kind: 'dars', label: 'Dars', icon: 'book-open' },
  { kind: 'uy vazifasi', label: 'Uy vazifasi', icon: 'home' },
  { kind: 'nazorat', label: 'Nazorat', icon: 'clipboard' },
  { kind: 'imtihon', label: 'Imtihon', icon: 'flag' },
];
const KIND_TEXT: Record<GradeKind, string> = { dars: 'dars bahosi', 'uy vazifasi': 'uy vazifasi bahosi', nazorat: 'nazorat ishi', imtihon: 'imtihon' };

export default function GradeScreen() {
  const teacher = useTeacher();
  const params = useLocalSearchParams<{ className?: string; subject?: string }>();
  const sched = useQuery(`tsched:${teacher._id}`, () => teacherApi.schedule());
  const pairs = useMemo(() => classSubjects(sched.data ?? []), [sched.data]);
  const [picked, setPicked] = useState<ClassSubject | null>(null);
  const [date, setDate] = useState(() => ymd(new Date()));
  const [kind, setKind] = useState<GradeKind>('dars');

  // Jadvaldan dars bosilsa — o'sha sinf va fan tanlanadi
  const fromParams = params.className && params.subject ? { className: params.className, subject: params.subject } : null;
  const [seenParams, setSeenParams] = useState<string | null>(null);
  if (fromParams && pairKey(fromParams) !== seenParams) {
    setSeenParams(pairKey(fromParams));
    setPicked(fromParams);
  }

  const pair = picked ?? pairs[0] ?? null;
  const days = useMemo(() => recentSchoolDays(5), []);
  const today = ymd(new Date());

  const header = (
    <View style={{ paddingBottom: space.md, gap: space.sm }}>
      <PairChips pairs={pairs} selected={pair} onPick={setPicked} />
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {days.map((d) => {
          const key = ymd(d);
          const sel = key === date;
          return (
            <Pressable
              key={key}
              onPress={() => setDate(key)}
              accessibilityRole="tab"
              accessibilityLabel={longDate(d)}
              accessibilityState={{ selected: sel }}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 12, backgroundColor: sel ? colors.sheet : 'transparent', borderWidth: 1, borderColor: sel ? colors.board : colors.rule, opacity: pressed ? 0.8 : 1 })}>
              <T v="micro" c={sel ? colors.board : colors.slate}>{key === today ? 'Bugun' : WEEKDAYS_SHORT[d.getDay()]}</T>
              <T v="smallStrong" c={sel ? colors.board : colors.ink}>{d.getDate()}</T>
            </Pressable>
          );
        })}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
        {KINDS.map((k) => {
          const sel = k.kind === kind;
          return (
            <Pressable
              key={k.kind}
              onPress={() => setKind(k.kind)}
              accessibilityRole="tab"
              accessibilityState={{ selected: sel }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.chip, backgroundColor: sel ? colors.leafSoft : 'transparent', borderWidth: 1, borderColor: sel ? colors.leaf : colors.rule, opacity: pressed ? 0.8 : 1 })}>
              <Icon name={k.icon} size={13} color={sel ? colors.leaf : colors.slate} />
              <T v="smallStrong" c={sel ? '#1B5238' : colors.slate}>{k.label}</T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  if (!sched.data || !pair) {
    return (
      <Screen title="Baho qo‘yish" right={<TeacherMenu />} refreshing={sched.refreshing} onRefresh={sched.refresh}>
        {sched.loading ? <Loading /> : null}
        {sched.error && !sched.data ? <ErrorState message={sched.error} onRetry={sched.retry} /> : null}
        {sched.data && !pair ? <Empty icon="calendar" title="Jadvalingizda dars topilmadi" body="Dars jadvali to‘ldirilgach, sinflaringiz shu yerda chiqadi." /> : null}
      </Screen>
    );
  }

  return <ClassJournal key={`${pairKey(pair)}|${date}|${kind}`} header={header} pair={pair} date={date} kind={kind} />;
}

/** Sinf va fan tanlagich: tanlangani har doim ko'rinadigan joyga suriladi. */
function PairChips({ pairs, selected, onPick }: { pairs: ClassSubject[]; selected: ClassSubject | null; onPick: (p: ClassSubject) => void }) {
  const ref = useRef<ScrollViewInstance>(null);
  const xs = useRef<Record<string, number>>({});
  const key = selected ? pairKey(selected) : null;
  const reveal = () => {
    const x = key ? xs.current[key] : undefined;
    if (x !== undefined) ref.current?.scrollTo({ x: Math.max(0, x - space.xl), animated: true });
  };
  useEffect(reveal);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
      {pairs.map((p) => {
        const k = pairKey(p);
        const sel = k === key;
        return (
          <Pressable
            key={k}
            onPress={() => onPick(p)}
            onLayout={(e) => {
              xs.current[k] = e.nativeEvent.layout.x;
              if (sel) reveal();
            }}
            accessibilityRole="tab"
            accessibilityLabel={`${p.className}, ${p.subject}`}
            accessibilityState={{ selected: sel }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: sel ? colors.board : colors.sheet, borderWidth: 1, borderColor: sel ? colors.board : colors.rule, opacity: pressed ? 0.8 : 1 })}>
            <T style={{ fontFamily: fonts.display, fontSize: 13, lineHeight: 18 }} c={sel ? colors.sun : colors.board}>{p.className}</T>
            <T v="smallStrong" c={sel ? colors.chalk : colors.ink}>{p.subject}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type Snapshot = Record<string, Grade | null>;
interface Toast {
  text: string;
  undo?: Snapshot;
}

/** Tanlangan sinf, fan, kun va baho turi bo'yicha jurnal. */
function ClassJournal({ header, pair, date, kind }: { header: ReactNode; pair: ClassSubject; date: string; kind: GradeKind }) {
  const students = useQuery(`cls:${pair.className}`, () => teacherApi.students(pair.className));
  const existing = useQuery(`cg:${pairKey(pair)}|${date}|${kind}`, () => teacherApi.grades(pair.className, pair.subject, date, kind));
  const [local, setLocal] = useState<Snapshot>({});
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [sheet, setSheet] = useState<{ mode: 'one'; student: ClassStudent } | { mode: 'bulk' } | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const list = useMemo(() => students.data ?? [], [students.data]);
  const gradeOf = (id: string): Grade | null => (id in local ? local[id] : existing.data?.find((g) => g.studentId === id) ?? null);
  const graded = list.filter((s) => gradeOf(s._id));
  const ungraded = list.filter((s) => !gradeOf(s._id));
  const values = graded.map((s) => gradeOf(s._id)!.value);
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

  const showToast = (t: Toast) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };
  const snapshot = (ids: string[]): Snapshot => Object.fromEntries(ids.map((id) => [id, gradeOf(id)]));
  /** true — bajarildi, false — xato (matni `error` da). */
  const withBusy = async (ids: string[], fn: () => Promise<void>): Promise<boolean> => {
    setBusyIds(new Set(ids));
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saqlanmadi. Qayta urinib ko‘ring.');
      return false;
    } finally {
      setBusyIds(new Set());
    }
  };

  /** Ko'rsatilgan holatni serverga yozadi: null — bahoni olib tashlash. */
  const apply = async (target: Snapshot) => {
    const toSave = Object.entries(target).filter((e): e is [string, Grade] => !!e[1]);
    const toRemove = Object.entries(target).filter(([id, g]) => !g && gradeOf(id)).map(([id]) => gradeOf(id)!);
    const saved = toSave.length
      ? await teacherApi.saveGrades({ className: pair.className, subject: pair.subject, date, kind, items: toSave.map(([studentId, g]) => ({ studentId, value: g.value, comment: g.comment })) })
      : [];
    await Promise.all(toRemove.map((g) => teacherApi.removeGrade(g._id)));
    setLocal((m) => {
      const next = { ...m };
      for (const g of saved) next[g.studentId] = g;
      for (const g of toRemove) next[g.studentId] = null;
      return next;
    });
  };

  const setOne = (s: ClassStudent, value: Grade['value']) => {
    const cur = gradeOf(s._id);
    const before = snapshot([s._id]);
    withBusy([s._id], async () => {
      if (cur && cur.value === value) {
        await apply({ [s._id]: null });
        showToast({ text: `${s.firstName}ning bahosi olib tashlandi`, undo: before });
      } else {
        await apply({ [s._id]: { ...(cur ?? ({} as Grade)), value } });
      }
    });
  };

  const setBulk = (value: Grade['value']) => {
    if (!selected?.size) return;
    const ids = [...selected];
    const before = snapshot(ids);
    withBusy(ids, async () => {
      await apply(Object.fromEntries(ids.map((id) => [id, { ...(gradeOf(id) ?? ({} as Grade)), value }])));
      setSelected(null);
      showToast({ text: `${ids.length} ta o‘quvchiga «${value}» qo‘yildi`, undo: before });
    });
  };

  const removeBulk = () => {
    if (!selected?.size) return;
    const ids = [...selected].filter((id) => gradeOf(id));
    if (!ids.length) return setSelected(null);
    const before = snapshot(ids);
    withBusy(ids, async () => {
      await apply(Object.fromEntries(ids.map((id) => [id, null])));
      setSelected(null);
      showToast({ text: `${ids.length} ta baho olib tashlandi`, undo: before });
    });
  };

  const undo = () => {
    const snap = toast?.undo;
    if (!snap) return;
    setToast(null);
    withBusy(Object.keys(snap), () => apply(snap));
  };

  const saveComment = async (text: string) => {
    if (!sheet) return;
    const ids = sheet.mode === 'one' ? [sheet.student._id] : [...(selected ?? [])].filter((id) => gradeOf(id));
    setSheetBusy(true);
    const ok = await withBusy(ids, async () => {
      await apply(Object.fromEntries(ids.map((id) => [id, { ...gradeOf(id)!, comment: text || undefined }])));
      if (sheet.mode === 'bulk') {
        setSelected(null);
        showToast({ text: `${ids.length} ta o‘quvchiga izoh yozildi` });
      }
    });
    setSheetBusy(false);
    if (ok) setSheet(null);
  };

  const toggle = (id: string) => setSelected((cur) => {
    const next = new Set(cur ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const selecting = selected !== null;
  const selCount = selected?.size ?? 0;
  const selGraded = [...(selected ?? [])].filter((id) => gradeOf(id)).length;
  const loading = students.loading || existing.loading;
  const failed = students.error ?? existing.error;

  const footer = selecting ? (
    <BulkDock
      count={selCount}
      gradedCount={selGraded}
      busy={busyIds.size > 0}
      onGrade={setBulk}
      onComment={() => setSheet({ mode: 'bulk' })}
      onRemove={removeBulk}
      onClose={() => setSelected(null)}
    />
  ) : toast ? (
    <ToastBar text={toast.text} onUndo={toast.undo ? undo : undefined} onClose={() => setToast(null)} />
  ) : null;

  const sheetStudent = sheet?.mode === 'one' ? sheet.student : null;
  const sheetGrade = sheetStudent ? gradeOf(sheetStudent._id) : null;
  const bulkValues = [...(selected ?? [])].map((id) => gradeOf(id)?.value).filter(Boolean);
  const bulkValue = bulkValues.length && bulkValues.every((v) => v === bulkValues[0]) ? bulkValues[0]! : null;

  return (
    <Screen title="Baho qo‘yish" below={header} right={<TeacherMenu />} footer={footer} refreshing={existing.refreshing} onRefresh={existing.refresh}>
      {loading ? <Loading /> : null}
      {failed && !loading ? <ErrorState message={failed} onRetry={() => { students.retry(); existing.retry(); }} /> : null}
      {!loading && !failed ? (
        <>
          <JournalPanel pair={pair} date={date} kind={kind} total={list.length} values={values} avg={avg} />

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.lg, marginBottom: space.sm }}>
            {selecting ? (
              <>
                <ToolButton icon="check-square" label="Hammasi" onPress={() => setSelected(new Set(list.map((s) => s._id)))} />
                <ToolButton icon="square" label={`Baholanmaganlar (${ungraded.length})`} onPress={() => setSelected(new Set(ungraded.map((s) => s._id)))} disabled={!ungraded.length} />
              </>
            ) : (
              <>
                <ToolButton icon="check-square" label="Belgilash" onPress={() => setSelected(new Set())} strong />
                {ungraded.length && graded.length ? (
                  <ToolButton icon="square" label={`Baholanmaganlar (${ungraded.length})`} onPress={() => setSelected(new Set(ungraded.map((s) => s._id)))} />
                ) : null}
              </>
            )}
          </View>

          {error ? <T v="small" c={colors.alert} accessibilityRole="alert" style={{ marginBottom: space.sm }}>{error}</T> : null}
          {!list.length ? <Empty icon="users" title="Bu sinfda o‘quvchi topilmadi" /> : null}

          {list.length ? (
            <View style={{ backgroundColor: colors.sheet, borderRadius: radius.block, borderWidth: 1, borderColor: colors.rule, overflow: 'hidden' }}>
              {list.map((s, i) => (
                <StudentRow
                  key={s._id}
                  index={i + 1}
                  student={s}
                  grade={gradeOf(s._id)}
                  busy={busyIds.has(s._id)}
                  selecting={selecting}
                  checked={!!selected?.has(s._id)}
                  onToggle={() => toggle(s._id)}
                  onLongPress={() => setSelected(new Set([s._id]))}
                  onGrade={(v) => setOne(s, v)}
                  onComment={() => setSheet({ mode: 'one', student: s })}
                />
              ))}
            </View>
          ) : null}

          <T v="small" c={colors.mist} style={{ marginTop: space.md, textAlign: 'center', paddingHorizontal: space.lg }}>
            {selecting
              ? 'O‘quvchilarni bosib belgilang, keyin pastdan bahoni tanlang.'
              : 'Baho ota-onaga darhol ko‘rinadi. Ismni bosib izoh yozing, uzoq bosib guruhni belgilang.'}
          </T>
          {footer ? <View style={{ height: 150 }} /> : null}
        </>
      ) : null}

      <CommentSheet
        visible={!!sheet}
        title={sheetStudent ? `${sheetStudent.lastName} ${sheetStudent.firstName}` : `${selGraded} ta o‘quvchi`}
        subtitle={sheetStudent
          ? `${pair.subject}, ${KIND_TEXT[kind]}`
          : selGraded < selCount ? `Bahosi yo‘q ${selCount - selGraded} ta o‘quvchiga izoh yozilmaydi` : `${pair.subject}, ${KIND_TEXT[kind]}`}
        value={sheetStudent ? sheetGrade?.value : bulkValue}
        initial={sheetStudent ? sheetGrade?.comment ?? '' : ''}
        busy={sheetBusy}
        error={error}
        onSave={saveComment}
        onClose={() => { setSheet(null); setError(null); }}
      />
    </Screen>
  );
}

/** Doska paneli: qaysi dars, nechta baho qo'yildi va baholar taqsimoti. */
function JournalPanel({ pair, date, kind, total, values, avg }: {
  pair: ClassSubject;
  date: string;
  kind: GradeKind;
  total: number;
  values: Grade['value'][];
  avg: number | null;
}) {
  const counts = VALUES.map((v) => ({ v, n: values.filter((x) => x === v).length }));
  const left = total - values.length;
  const tone = (v: number) => (v >= 5 ? colors.chalk : gradeColor(v).bg);
  return (
    <View style={{ marginTop: space.xs, backgroundColor: colors.board, borderRadius: radius.panel - 6, padding: space.lg, paddingBottom: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, letterSpacing: -0.5 }} c={colors.chalk}>{pair.className}</T>
          <T v="bodyStrong" c={colors.chalk} style={{ marginTop: 2 }}>{pair.subject}</T>
          <T v="small" c={colors.chalkDim}>{longDate(parseYmd(date))}, {KIND_TEXT[kind]}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T style={{ fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 34, letterSpacing: -0.5 }} c={avg ? colors.sun : colors.boardLine}>
            {avg ? avg.toFixed(1).replace('.', ',') : '–'}
          </T>
          <T v="micro" c={colors.chalkDim}>o‘rtacha</T>
        </View>
      </View>

      {/* Taqsimot lentasi: har bir o'quvchi — lentaning bir bo'lagi */}
      <View accessible accessibilityLabel={`${values.length} ta o‘quvchi baholandi, ${left} ta qoldi`} style={{ flexDirection: 'row', height: 10, gap: 2, marginTop: space.lg }}>
        {counts.map(({ v, n }) => (n ? <View key={v} style={{ flex: n, borderRadius: 3, backgroundColor: tone(v) }} /> : null))}
        {left || !total ? <View style={{ flex: left || 1, borderRadius: 3, backgroundColor: colors.boardLine }} /> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm }}>
        <T v="smallStrong" c={colors.chalk}>
          {values.length} / {total} <T v="small" c={colors.chalkDim}>baholandi</T>
        </T>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          {counts.filter((c) => c.n).map(({ v, n }) => (
            <T key={v} v="small" c={colors.chalkDim}>
              <T v="smallStrong" c={tone(v)}>{v}</T>{` ${n}`}
            </T>
          ))}
        </View>
      </View>
    </View>
  );
}

function ToolButton({ icon, label, onPress, disabled, strong }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; strong?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: strong ? colors.sheet : 'transparent', borderWidth: 1, borderColor: strong ? colors.board : colors.rule, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}>
      <Icon name={icon} size={15} color={colors.board} />
      <T v="smallStrong" c={colors.board}>{label}</T>
    </Pressable>
  );
}

function StudentRow({ index, student, grade, busy, selecting, checked, onToggle, onLongPress, onGrade, onComment }: {
  index: number;
  student: ClassStudent;
  grade: Grade | null;
  busy: boolean;
  selecting: boolean;
  checked: boolean;
  onToggle: () => void;
  onLongPress: () => void;
  onGrade: (v: Grade['value']) => void;
  onComment: () => void;
}) {
  const name = `${student.lastName} ${student.firstName}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm + 2, paddingHorizontal: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule, marginBottom: -1, backgroundColor: checked ? colors.leafSoft : 'transparent' }}>
      <Pressable
        onPress={selecting ? onToggle : grade ? onComment : undefined}
        onLongPress={selecting ? undefined : onLongPress}
        delayLongPress={350}
        accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked } : undefined}
        accessibilityLabel={selecting ? name : `${name}${grade ? `, baho ${grade.value}` : ''}`}
        accessibilityHint={selecting ? undefined : grade ? 'Izoh yozish. Uzoq bosib belgilash' : 'Uzoq bosib belgilash'}
        style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {selecting ? (
          <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: checked ? colors.leaf : colors.mist, backgroundColor: checked ? colors.leaf : colors.sheet, alignItems: 'center', justifyContent: 'center' }}>
            {checked ? <Icon name="check" size={14} color={colors.sheet} /> : null}
          </View>
        ) : (
          <T v="micro" c={colors.mist} style={{ width: 18, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{index}</T>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="bodyStrong" numberOfLines={1}>{student.lastName}</T>
          <T v="small" c={colors.slate} numberOfLines={1}>
            {student.firstName}
            {grade && !selecting ? (
              grade.comment
                ? <T v="small" c={colors.slate}>{`, ${grade.comment}`}</T>
                : <T v="small" c={colors.leaf}>{'   + izoh'}</T>
            ) : null}
          </T>
        </View>
      </Pressable>

      {busy ? (
        <View style={{ width: 32, alignItems: 'center' }}><ActivityIndicator size="small" color={colors.board} /></View>
      ) : selecting ? (
        grade ? <GradeMark value={grade.value} size={32} /> : <T v="small" c={colors.mist} style={{ width: 32, textAlign: 'center' }}>–</T>
      ) : (
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {VALUES.map((v) => {
            const sel = grade?.value === v;
            const c = gradeColor(v);
            return (
              <Pressable
                key={v}
                onPress={() => onGrade(v)}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel }}
                accessibilityLabel={`${name}: ${v}`}
                hitSlop={{ top: 6, bottom: 6 }}
                style={({ pressed }) => ({ width: 31, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? c.bg : colors.paper, borderWidth: sel ? 0 : 1, borderColor: colors.rule, opacity: pressed ? 0.6 : grade && !sel ? 0.55 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                <T style={{ fontFamily: sel ? fonts.displayBold : fonts.bodySemi, fontSize: 15, lineHeight: 20 }} c={sel ? c.fg : colors.slate}>{v}</T>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Belgilangan o'quvchilar uchun pastki doska paneli. */
function BulkDock({ count, gradedCount, busy, onGrade, onComment, onRemove, onClose }: {
  count: number;
  gradedCount: number;
  busy: boolean;
  onGrade: (v: Grade['value']) => void;
  onComment: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const off = !count || busy;
  return (
    <View style={{ backgroundColor: colors.board, borderRadius: radius.panel - 6, padding: space.md, paddingTop: space.sm + 2, shadowColor: colors.boardDeep, shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Belgilashni yakunlash" style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.boardDeep }}>
          <Icon name="x" size={16} color={colors.chalk} />
        </Pressable>
        <T v="bodyStrong" c={colors.chalk} style={{ flex: 1 }} accessibilityLiveRegion="polite">
          {count ? `${count} ta belgilandi` : 'O‘quvchilarni belgilang'}
        </T>
        <DockButton icon="message-square" label="Izoh" onPress={onComment} disabled={!gradedCount || busy} />
        <DockButton icon="trash-2" a11y="Baholarni olib tashlash" onPress={onRemove} disabled={!gradedCount || busy} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.xs, marginTop: space.sm + 2 }}>
        {VALUES.map((v) => (
          <Pressable
            key={v}
            onPress={() => onGrade(v)}
            disabled={off}
            accessibilityRole="button"
            accessibilityLabel={`Belgilanganlarga ${v} qo‘yish`}
            style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.sun : colors.boardDeep, borderWidth: 1, borderColor: colors.boardLine, opacity: off ? 0.4 : 1 })}>
            {({ pressed }) => (
              <T style={{ fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 28 }} c={pressed ? colors.board : v >= 4 ? colors.chalk : gradeColor(v).bg}>{v}</T>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DockButton({ icon, label, a11y, onPress, disabled }: { icon: IconName; label?: string; a11y?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      hitSlop={6}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: space.md, borderRadius: 17, backgroundColor: colors.boardDeep, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 })}>
      <Icon name={icon} size={15} color={colors.chalk} />
      {label ? <T v="smallStrong" c={colors.chalk}>{label}</T> : null}
    </Pressable>
  );
}

function ToastBar({ text, onUndo, onClose }: { text: string; onUndo?: () => void; onClose: () => void }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.ink, borderRadius: radius.block, paddingLeft: space.lg, paddingRight: space.sm, paddingVertical: space.sm, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
      <Icon name="check-circle" size={16} color={colors.sun} />
      <T v="smallStrong" c={colors.chalk} style={{ flex: 1 }}>{text}</T>
      {onUndo ? (
        <Pressable onPress={onUndo} accessibilityRole="button" hitSlop={6} style={({ pressed }) => ({ paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: pressed ? colors.boardLine : 'transparent' })}>
          <T v="smallStrong" c={colors.sun}>Bekor qilish</T>
        </Pressable>
      ) : null}
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Yopish" hitSlop={8} style={{ padding: space.xs }}>
        <Icon name="x" size={16} color={colors.chalkDim} />
      </Pressable>
    </View>
  );
}
