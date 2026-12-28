import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, apiConfigured, isDemo } from '@/api/client';
import type { Role } from '@/api/types';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { result } from '@/lib/haptics';
import { formatPhone, phoneDigits } from '@/lib/phone';
import { useSession } from '@/store/session';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

/** Server bir raqamga daqiqasiga bitta SMS yuboradi. */
const RESEND_SEC = 60;

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useSession();
  const [role, setRole] = useState<Role>('parent');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const codeRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Klaviatura ochiqligida (yoki ekran past bo'lsa) sarlavha yig'iladi: maydon va tugma doim ko'rinib turadi
  const typing = useKeyboardState((s) => s.isVisible);
  const { height } = useWindowDimensions();
  const compact = typing || height < 600;
  const keepFormVisible = () => {
    if (typing) scrollRef.current?.scrollToEnd({ animated: false });
  };
  // Oxirgi SMS: kimga va qachon — qayta yuborish vaqtini hisoblash uchun
  const [sent, setSent] = useState<{ key: string; at: number } | null>(null);
  const [left, setLeft] = useState(0);
  // Maktab nomi — CRM sozlamalaridan (MongoDB settings)
  const [school, setSchool] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api.school().then((s) => alive && s && setSchool(s.name)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const phone = `+998 ${formatPhone(digits)}`;
  const sentKey = `${role}:${digits}`;

  useEffect(() => {
    if (!sent) return;
    const tick = () => setLeft(Math.max(0, RESEND_SEC - Math.floor((Date.now() - sent.at) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [sent]);

  const backToPhone = () => {
    setStep('phone');
    setCode('');
    setError(null);
  };
  // Android'ning "orqaga" tugmasi kod bosqichida ilovani yopmasin, raqamga qaytarsin
  useEffect(() => {
    if (step !== 'code') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      backToPhone();
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const requestCode = async () => {
    if (busy) return;
    if (digits.length !== 9) return setError('Telefon raqamini to‘liq kiriting: 9 ta raqam.');
    setError(null);
    // Shu raqamga kod hozirgina ketgan bo'lsa — yangisini so'ramaymiz, o'shani kiritsin
    if (step === 'phone' && sent?.key === sentKey && Date.now() - sent.at < RESEND_SEC * 1000) return setStep('code');
    setBusy(true);
    try {
      const r = await api.requestCode(phone, role);
      setDevCode(r.devCode ?? null);
      setSent({ key: sentKey, at: Date.now() });
      setCode('');
      setStep('code');
    } catch (e) {
      result(false);
      setError(e instanceof Error ? e.message : 'Kod yuborilmadi');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (busy) return;
    if (value.length !== 4) return setError('Kod 4 ta raqamdan iborat.');
    setError(null);
    setBusy(true);
    try {
      await signIn(phone, value, role);
      result(true);
    } catch (e) {
      result(false);
      setError(e instanceof Error ? e.message : 'Kod noto‘g‘ri');
      // Xato kodni o'chirib o'tirmasdan, darhol qayta yozish mumkin bo'lsin
      setCode('');
      codeRef.current?.focus();
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.board }} behavior="padding">
      <ScrollView ref={scrollRef} onLayout={keepFormVisible} onContentSizeChange={keepFormVisible} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ flex: 1, paddingTop: insets.top + (compact ? space.lg : space.xxxl), paddingHorizontal: space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          <MiniRibbon />
          {school ? <T v="smallStrong" c={colors.sun} style={{ marginTop: compact ? space.md : space.xl }}>{school}</T> : null}
          {compact ? null : (
            <>
          <T style={[type.display, { marginTop: space.xxxl }]} c={colors.chalk}>
            {role === 'parent' ? 'Bolangizning maktab kuni' : 'Darslaringiz bir joyda'}
          </T>
          <T c={colors.chalkDim} style={{ marginTop: space.md, maxWidth: 360 }}>
            {role === 'parent'
              ? 'Kelish va ketish vaqti, menyu, baholar, uy vazifasi va dars jadvali.'
              : 'Dars jadvalingiz, sinfga baho qo‘yish va uy vazifasi berish.'}
          </T>
            </>
          )}
        </View>

        <View style={{ backgroundColor: colors.paper, borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel, marginTop: compact ? space.lg : space.xxxl }}>
          <View style={{ padding: space.xl, paddingTop: compact ? space.xl : space.xxl, paddingBottom: typing ? space.lg : insets.bottom + space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
            {step === 'phone' ? (
              <>
                <RoleSwitch value={role} onChange={(r) => { setRole(r); setError(null); }} />
                <T v="title" style={{ marginTop: space.xl }}>Kirish</T>
                <T c={colors.slate} style={{ marginTop: 4 }}>Maktabda ro‘yxatdan o‘tgan telefon raqamingiz.</T>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginTop: space.xl,
                    backgroundColor: colors.sheet,
                    borderRadius: radius.block,
                    borderWidth: 1.5,
                    borderColor: error ? colors.alert : focused ? colors.board : colors.sheet,
                    paddingHorizontal: space.lg,
                  }}>
                  <T style={{ fontFamily: fonts.displayMedium, fontSize: 20 }} c={colors.mist}>+998</T>
                  <TextInput
                    value={formatPhone(digits)}
                    onChangeText={(t) => setDigits(phoneDigits(t))}
                    keyboardType="phone-pad"
                    placeholder="90 123 45 67"
                    placeholderTextColor={colors.ruleStrong}
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="done"
                    submitBehavior="submit"
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    accessibilityLabel="Telefon raqami"
                    onSubmitEditing={requestCode}
                    style={{ flex: 1, fontFamily: fonts.displayMedium, fontSize: 20, letterSpacing: 0.5, color: colors.ink, paddingVertical: space.lg + 2, paddingLeft: space.md }}
                  />
                </View>
              </>
            ) : (
              <>
                <T v="title">Kodni kiriting</T>
                <T c={colors.slate} style={{ marginTop: 4 }}>{phone} raqamiga 4 xonali kod yubordik.</T>
                {/* 4 ta katak, ustida bitta shaffof maydon: bosish, uzoq bosib qo'yish va SMS'dan to'ldirish tizimning o'zida ishlaydi */}
                <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
                  {[0, 1, 2, 3].map((i) => {
                    const ch = code[i];
                    const active = i === Math.min(code.length, 3);
                    return (
                      <View
                        key={i}
                        style={{
                          flex: 1,
                          height: 64,
                          borderRadius: radius.block - 4,
                          backgroundColor: colors.sheet,
                          borderWidth: 1.5,
                          borderColor: error ? colors.alert : active ? colors.board : colors.sheet,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <T style={{ fontFamily: fonts.display, fontSize: 28 }}>{ch ?? ''}</T>
                      </View>
                    );
                  })}
                <TextInput
                  ref={codeRef}
                  value={code}
                  onChangeText={(t) => {
                    const v = t.replace(/\D/g, '').slice(0, 4);
                    setCode(v);
                    if (v.length === 4) verify(v);
                  }}
                  keyboardType="number-pad"
                  autoFocus
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  accessibilityLabel="SMS kod"
                  caretHidden
                  style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, color: 'transparent', backgroundColor: 'transparent', fontSize: 16, outlineWidth: 0 }}
                />
                </View>
                {devCode ? (
                  <View style={{ marginTop: space.md, alignSelf: 'flex-start', backgroundColor: colors.sunSoft, borderRadius: radius.chip, paddingHorizontal: space.md, paddingVertical: 6 }}>
                    <T v="smallStrong" c={colors.sunInk}>Sinov rejimi, SMS hali ulanmagan. Kod: {devCode}</T>
                  </View>
                ) : null}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md, marginTop: space.lg }}>
                  <Press onPress={backToPhone} hitSlop={10} accessibilityRole="button">
                    <T v="smallStrong" c={colors.leaf}>Raqamni o‘zgartirish</T>
                  </Press>
                  {left > 0 ? (
                    <T v="small" c={colors.slate} style={{ fontVariant: ['tabular-nums'] }}>Yangi kod: {left} soniyadan keyin</T>
                  ) : (
                    <Press onPress={requestCode} disabled={busy} hitSlop={10} accessibilityRole="button">
                      <T v="smallStrong" c={colors.leaf}>Kodni qayta yuborish</T>
                    </Press>
                  )}
                </View>
              </>
            )}

            {error ? <T v="small" c={colors.alert} style={{ marginTop: space.md }} accessibilityRole="alert">{error}</T> : null}

            <Press
              onPress={() => (step === 'phone' ? requestCode() : verify())}
              disabled={busy}
              haptic="tap"
              accessibilityRole="button"
              style={{ marginTop: space.xl, backgroundColor: colors.board, borderRadius: radius.chip, paddingVertical: space.lg + 2, alignItems: 'center', opacity: busy ? 0.85 : 1 }}>
              {busy ? <ActivityIndicator color={colors.chalk} /> : <T v="subhead" c={colors.chalk}>{step === 'phone' ? 'Kod olish' : 'Kirish'}</T>}
            </Press>

            {!isDemo && !apiConfigured ? (
              <T v="small" c={colors.alert} style={{ marginTop: space.lg, textAlign: 'center' }} accessibilityRole="alert">
                Server manzili sozlanmagan. app.json faylidagi expo.extra.apiUrl ni to‘ldiring.
              </T>
            ) : null}
            {isDemo ? (
              <T v="small" c={colors.mist} style={{ marginTop: space.lg, textAlign: 'center' }}>
                Demo rejim: istalgan raqam va istalgan 4 xonali kod ishlaydi.
              </T>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Kim kirmoqda: ota-ona yoki o'qituvchi. */
function RoleSwitch({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  const opts: [Role, string][] = [['parent', 'Ota-ona'], ['teacher', 'O‘qituvchi']];
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.sheet, borderRadius: radius.chip, padding: 4 }}>
      {opts.map(([r, label]) => {
        const sel = r === value;
        return (
          <Press
            key={r}
            onPress={() => onChange(r)}
            scale={0.96}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.chip, backgroundColor: sel ? colors.board : 'transparent' }}>
            <T v="bodyStrong" c={sel ? colors.chalk : colors.slate}>{label}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** Kirish ekranidagi kichik kun lentasi — ilovaning belgisi (bosh sahifadagi lenta bilan bir xil til). */
function MiniRibbon() {
  const parts: [number, string][] = [[5, colors.chalk], [9, '#3A6A5F'], [9, '#3A6A5F'], [6, colors.chalk], [9, '#3A6A5F'], [9, '#3A6A5F'], [5, colors.chalk], [12, '#82AB9D']];
  return (
    <View accessible={false} style={{ height: 40, borderRadius: 12, backgroundColor: colors.boardDeep, flexDirection: 'row', paddingHorizontal: 6, paddingTop: 6, paddingBottom: 12, gap: 3 }}>
      {parts.map(([f, c], i) => <View key={i} style={{ flex: f, borderRadius: 4, backgroundColor: c, opacity: i > 4 ? 0.4 : 0.92 }} />)}
      <View style={{ position: 'absolute', left: 6, bottom: 4, width: '58%', height: 3, borderRadius: 2, backgroundColor: colors.sun }} />
    </View>
  );
}
