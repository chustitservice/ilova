import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, apiConfigured, isDemo } from '@/api/client';
import type { Role } from '@/api/types';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { result } from '@/lib/haptics';
import { useSession } from '@/store/session';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

/** "90 123 45 67" ko'rinishida formatlash */
function formatPhone(digits: string) {
  const d = digits.slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
}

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

  const requestCode = async () => {
    if (digits.length !== 9) return setError('Telefon raqamini to‘liq kiriting: 9 ta raqam.');
    setError(null);
    setBusy(true);
    try {
      const r = await api.requestCode(phone, role);
      setDevCode(r.devCode ?? null);
      setStep('code');
    } catch (e) {
      result(false);
      setError(e instanceof Error ? e.message : 'Kod yuborilmadi');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (value.length !== 4) return setError('Kod 4 ta raqamdan iborat.');
    setError(null);
    setBusy(true);
    try {
      await signIn(phone, value, role);
      result(true);
    } catch (e) {
      result(false);
      setError(e instanceof Error ? e.message : 'Kod noto‘g‘ri');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.board }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ flex: 1, paddingTop: insets.top + space.xxxl, paddingHorizontal: space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          <MiniRibbon />
          {school ? <T v="smallStrong" c={colors.sun} style={{ marginTop: space.xl }}>{school}</T> : null}
          <T style={[type.display, { marginTop: space.xxxl }]} c={colors.chalk}>
            {role === 'parent' ? 'Bolangizning maktab kuni' : 'Darslaringiz bir joyda'}
          </T>
          <T c={colors.chalkDim} style={{ marginTop: space.md, maxWidth: 360 }}>
            {role === 'parent'
              ? 'Kelish va ketish vaqti, menyu, baholar, uy vazifasi va dars jadvali.'
              : 'Dars jadvalingiz, sinfga baho qo‘yish va uy vazifasi berish.'}
          </T>
        </View>

        <View style={{ backgroundColor: colors.paper, borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel, marginTop: space.xxxl }}>
          <View style={{ padding: space.xl, paddingTop: space.xxl, paddingBottom: insets.bottom + space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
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
                    onChangeText={(t) => setDigits(t.replace(/\D/g, '').slice(0, 9))}
                    keyboardType="phone-pad"
                    placeholder="90 123 45 67"
                    placeholderTextColor={colors.ruleStrong}
                    autoFocus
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
                {/* 4 ta katak — ostida bitta yashirin maydon */}
                <Pressable onPress={() => codeRef.current?.focus()} accessible={false} style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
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
                </Pressable>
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
                  maxLength={4}
                  style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
                />
                {devCode ? (
                  <View style={{ marginTop: space.md, alignSelf: 'flex-start', backgroundColor: colors.sunSoft, borderRadius: radius.chip, paddingHorizontal: space.md, paddingVertical: 6 }}>
                    <T v="smallStrong" c={colors.sunInk}>Sinov rejimi, SMS hali ulanmagan. Kod: {devCode}</T>
                  </View>
                ) : null}
                <Press onPress={() => { setStep('phone'); setCode(''); setError(null); }} style={{ marginTop: space.lg, alignSelf: 'flex-start' }} accessibilityRole="button">
                  <T v="smallStrong" c={colors.leaf}>Raqamni o‘zgartirish</T>
                </Press>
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
