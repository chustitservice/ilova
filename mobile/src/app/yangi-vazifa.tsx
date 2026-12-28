import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { teacherApi } from '@/api/client';
import type { LocalFile, UploadedFile } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { dueLabel } from '@/components/HomeworkCard';
import { Icon, type IconName } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { StackHeader } from '@/components/StackHeader';
import { ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { pickFile, type AttachSource } from '@/lib/attach';
import { classSubjects, nextLessonDate, nextSchoolDays, pairKey, type ClassSubject } from '@/lib/teacher';
import { ymd } from '@/lib/time';
import { useTeacher } from '@/store/session';
import { colors, fonts, radius, space } from '@/theme/tokens';

/** Tez-tez beriladigan vazifalar: bosilsa nom va izohga qo'yiladi, keyin tahrirlanadi. */
const TEMPLATES: { title: string; description: string }[] = [
  { title: 'Darslikdagi mashqlar', description: 'Darslikning __-betidagi __-mashqlarni daftarga bajaring.' },
  { title: 'Mavzuni takrorlash', description: 'Bugungi mavzuni o‘qib, asosiy qoidalarni yozib keling.' },
  { title: 'Yod olish', description: 'Berilgan matn yoki qoidani yod oling.' },
  { title: 'Nazoratga tayyorgarlik', description: 'Shu chorakdagi mavzularni takrorlang, keyingi darsda nazorat ishi.' },
  { title: 'Mustaqil ish', description: 'Mavzu bo‘yicha 3 ta misol yoki savolni o‘zingiz tuzib, yeching.' },
];

const SOURCES: { source: AttachSource; label: string; icon: IconName }[] = [
  { source: 'camera', label: 'Suratga olish', icon: 'camera' },
  { source: 'gallery', label: 'Galereya', icon: 'image' },
  { source: 'pdf', label: 'PDF', icon: 'file-text' },
];

/** O'qituvchi sinfga yangi uy vazifasi beradi. */
export default function NewHomeworkScreen() {
  const teacher = useTeacher();
  const insets = useSafeAreaInsets();
  const sched = useQuery(`tsched:${teacher._id}`, () => teacherApi.schedule());
  const pairs = useMemo(() => classSubjects(sched.data ?? []), [sched.data]);
  const params = useLocalSearchParams<{ className?: string; subject?: string }>();
  const [picked, setPicked] = useState<ClassSubject | null>(
    params.className && params.subject ? { className: params.className, subject: params.subject } : null,
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<LocalFile | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  // Yuklangan fayl: vazifa saqlanmay qolsa, qayta urinishda fayl ikkinchi marta yuklanmaydi
  const uploaded = useRef<{ uri: string; result: UploadedFile } | null>(null);

  const descRef = useRef<ComponentRef<typeof TextInput>>(null);

  const pair = picked ?? pairs[0] ?? null;
  // Muddat tanlanmagan bo'lsa — shu sinfdagi keyingi dars kuni
  const suggested = pair && sched.data ? nextLessonDate(sched.data, pair) : null;
  const dueDate = due ?? suggested;
  const dueOptions = useMemo(() => {
    const opts = nextSchoolDays(5).map(ymd);
    if (suggested && !opts.includes(suggested)) opts.push(suggested);
    return opts.sort();
  }, [suggested]);

  const attach = async (source: AttachSource) => {
    setError(null);
    try {
      const f = await pickFile(source);
      if (f) setFile(f);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fayl tanlanmadi');
    }
  };
  const upload = async (f: LocalFile) => {
    if (uploaded.current?.uri !== f.uri) {
      setProgress(0);
      uploaded.current = { uri: f.uri, result: await teacherApi.uploadFile(f, setProgress) };
    }
    return uploaded.current.result;
  };

  const submit = async () => {
    if (!pair || !dueDate) return;
    if (title.trim().length < 3) return setError('Vazifa nomini yozing, kamida 3 ta harf.');
    setError(null);
    setBusy(true);
    try {
      const sent = file ? await upload(file) : undefined;
      setProgress(null);
      await teacherApi.addHomework({ className: pair.className, subject: pair.subject, title: title.trim(), description: description.trim() || undefined, dueDate, file: sent });
      if (router.canGoBack()) router.back();
      else router.replace('/oqituvchi/vazifa');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vazifa saqlanmadi');
      setProgress(null);
      setBusy(false);
    }
  };

  const input = { fontFamily: fonts.body, fontSize: 16, color: colors.ink, backgroundColor: colors.sheet, borderRadius: radius.block, borderWidth: 1.5, borderColor: colors.rule, paddingHorizontal: space.lg, paddingVertical: space.md } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <StackHeader title="Yangi vazifa" close />
      {sched.loading ? <Loading /> : null}
      {sched.error && !sched.data ? <ErrorState message={sched.error} onRetry={sched.retry} /> : null}
      {sched.data ? (
        <KeyboardAwareScrollView bottomOffset={space.xxl} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          <Label>Sinf va fan</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {pairs.map((p) => {
              const sel = pair && pairKey(p) === pairKey(pair);
              return (
                <Chip key={pairKey(p)} selected={!!sel} onPress={() => { setPicked(p); setDue(null); }} lead={p.className}>
                  {p.subject}
                </Chip>
              );
            })}
          </View>

          <Label>Vazifa</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.xs, paddingBottom: space.sm }}>
            {TEMPLATES.map((t) => (
              <Pressable
                key={t.title}
                onPress={() => { setTitle(t.title); setDescription(t.description); setError(null); }}
                accessibilityRole="button"
                accessibilityHint="Namunani qo‘yish, keyin tahrirlash mumkin"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: colors.leafSoft, opacity: pressed ? 0.7 : 1 })}>
                <T v="small" c="#1B5238">{t.title}</T>
              </Pressable>
            ))}
          </ScrollView>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Masalan: 92–95-misollar"
            placeholderTextColor={colors.mist}
            maxLength={120}
            accessibilityLabel="Vazifa nomi"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => descRef.current?.focus()}
            style={[input, { fontFamily: fonts.bodySemi, borderColor: error && title.trim().length < 3 ? colors.alert : colors.rule }]}
          />
          <TextInput
            ref={descRef}
            value={description}
            onChangeText={setDescription}
            placeholder="Izoh: qaysi bet, qanday bajarish kerak (ixtiyoriy)"
            placeholderTextColor={colors.mist}
            multiline
            maxLength={1000}
            accessibilityLabel="Vazifa izohi"
            style={[input, { marginTop: space.sm, minHeight: 96, textAlignVertical: 'top' }]}
          />

          <Label>Rasm yoki PDF (ixtiyoriy)</Label>
          {file ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, paddingRight: space.md, borderRadius: radius.block, backgroundColor: colors.sheet, borderWidth: 1, borderColor: colors.rule }}>
              {file.type === 'image' ? (
                <Photo uri={file.uri} size={56} radius={radius.small} label="Tanlangan rasm" />
              ) : (
                <View style={{ width: 56, height: 56, borderRadius: radius.small, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="file-text" size={22} color={colors.board} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <T v="bodyStrong" numberOfLines={1}>{file.type === 'image' ? 'Rasm' : file.name}</T>
                <T v="small" c={colors.slate}>{file.size ? `${(file.size / 1024 / 1024).toFixed(1).replace('.', ',')} MB, ` : ''}vazifa bilan yuboriladi</T>
              </View>
              <Pressable onPress={() => setFile(null)} disabled={busy} hitSlop={10} accessibilityRole="button" accessibilityLabel="Faylni olib tashlash">
                <Icon name="x" size={18} color={colors.slate} />
              </Pressable>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: space.xs }}>
              {SOURCES.map((s) => (
                <Pressable
                  key={s.source}
                  onPress={() => attach(s.source)}
                  disabled={busy}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: space.md, borderRadius: radius.block, backgroundColor: colors.sheet, borderWidth: 1, borderColor: colors.rule, opacity: pressed ? 0.7 : 1 })}>
                  <Icon name={s.icon} size={18} color={colors.board} />
                  <T v="smallStrong">{s.label}</T>
                </Pressable>
              ))}
            </View>
          )}

          <Label>Topshirish muddati</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {dueOptions.map((d) => (
              <Chip key={d} selected={d === dueDate} onPress={() => setDue(d)}>
                {dueLabel(d) + (d === suggested ? ' · keyingi dars' : '')}
              </Chip>
            ))}
          </View>

          {error ? <T v="small" c={colors.alert} style={{ marginTop: space.md }} accessibilityRole="alert">{error}</T> : null}

          <Pressable
            onPress={submit}
            disabled={busy || !pair}
            accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: space.xxl, backgroundColor: colors.board, borderRadius: radius.chip, paddingVertical: space.lg, alignItems: 'center', opacity: pressed || busy ? 0.8 : 1 })}>
            {busy ? (
              progress !== null ? <T v="subhead" c={colors.chalk}>Fayl yuklanmoqda, {Math.round(progress * 100)}%</T> : <ActivityIndicator color={colors.chalk} />
            ) : <T v="subhead" c={colors.chalk}>Vazifani berish</T>}
          </Pressable>
          {pair ? (
            <T v="small" c={colors.mist} style={{ marginTop: space.md, textAlign: 'center' }}>
              {pair.className} sinf ota-onalari vazifani ilovada darhol ko‘radi.
            </T>
          ) : null}
        </KeyboardAwareScrollView>
      ) : null}
    </View>
  );
}

function Label({ children }: { children: string }) {
  return <T v="smallStrong" c={colors.slate} style={{ marginTop: space.xl, marginBottom: space.sm }}>{children}</T>;
}

function Chip({ children, selected, onPress, lead }: { children: string; selected: boolean; onPress: () => void; lead?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip, backgroundColor: selected ? colors.board : colors.sheet, borderWidth: 1, borderColor: selected ? colors.board : colors.rule, opacity: pressed ? 0.8 : 1 })}>
      {lead ? <T style={{ fontFamily: fonts.display, fontSize: 13, lineHeight: 18 }} c={selected ? colors.sun : colors.board}>{lead}</T> : null}
      <T v="smallStrong" c={selected ? colors.chalk : colors.ink}>{children}</T>
    </Pressable>
  );
}
