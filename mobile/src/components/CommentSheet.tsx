import { useState } from 'react';
import { ActivityIndicator, Keyboard, Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Grade } from '@/api/types';
import { commentGroups, useRecentComments } from '@/lib/comments';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { GradeMark } from './GradeMark';
import { Icon } from './Icon';
import { T } from './T';

/**
 * Izoh yozish oynasi: bitta o'quvchi yoki belgilangan guruh uchun.
 * Namunalar bahoga qarab tartiblanadi; bosilgan namuna matnga qo'shiladi.
 */
export function CommentSheet({
  visible,
  title,
  subtitle,
  value,
  initial = '',
  busy = false,
  error,
  onSave,
  onClose,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  value?: Grade['value'] | null;
  initial?: string;
  busy?: boolean;
  /** Saqlanmasa — oyna ochiq qoladi, yozilgan matn yo'qolmaydi. */
  error?: string | null;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {visible ? (
        <Sheet title={title} subtitle={subtitle} value={value} initial={initial} busy={busy} error={error} onSave={onSave} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

function Sheet({ title, subtitle, value, initial, busy, error, onSave, onClose }: {
  title: string;
  subtitle?: string;
  value?: Grade['value'] | null;
  initial: string;
  busy: boolean;
  error?: string | null;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const typing = useKeyboardState((s) => s.isVisible);
  const [text, setText] = useState(initial);
  const { recent, remember } = useRecentComments();
  const groups = commentGroups(value);

  const add = (s: string) => {
    setText((cur) => {
      const t = cur.trim();
      if (!t) return s;
      if (t.includes(s)) return t;
      return `${t.replace(/[.,;]$/, '')}. ${s}`;
    });
  };
  const save = () => {
    remember(text);
    onSave(text.trim());
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
      {/* Yozayotganda fonga bosish avval klaviaturani yopadi — matn tasodifan yo'qolmasin */}
      <Pressable onPress={() => (typing ? Keyboard.dismiss() : onClose())} accessibilityLabel="Yopish" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(12,39,34,0.45)' }} />
        <View style={{ flexShrink: 1, backgroundColor: colors.paper, borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel, maxHeight: height - insets.top - space.xxxl, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          <View style={{ alignItems: 'center', paddingTop: space.sm }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.rule }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingTop: space.md }}>
            {value ? <GradeMark value={value} size={40} /> : null}
            <View style={{ flex: 1 }}>
              <T v="heading" numberOfLines={1}>{title}</T>
              {subtitle ? <T v="small" c={colors.slate}>{subtitle}</T> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Yopish" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.sheet, borderWidth: 1, borderColor: colors.rule, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" size={18} />
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: space.xl, paddingTop: space.lg }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Ota-ona ko‘radigan izoh"
              placeholderTextColor={colors.mist}
              multiline
              maxLength={300}
              accessibilityLabel="Izoh"
              style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.ink, backgroundColor: colors.sheet, borderRadius: radius.block, borderWidth: 1.5, borderColor: text ? colors.board : colors.rule, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, minHeight: 84, maxHeight: 132, textAlignVertical: 'top' }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs }}>
              {text ? (
                <Pressable onPress={() => setText('')} hitSlop={8} accessibilityRole="button">
                  <T v="smallStrong" c={colors.slate}>Tozalash</T>
                </Pressable>
              ) : <View />}
              <T v="micro" c={colors.mist}>{text.length}/300</T>
            </View>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: space.md }}>
            {recent.length ? <ChipGroup title="Oxirgi yozganlaringiz" items={recent} onPick={add} tone="recent" /> : null}
            {groups.map((g, i) => (
              <ChipGroup key={g.title} title={g.title} items={g.items} onPick={add} tone={i === 0 ? 'primary' : 'plain'} />
            ))}
          </ScrollView>

          <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: (typing ? 0 : insets.bottom) + space.lg, borderTopWidth: 1, borderTopColor: colors.rule }}>
            {error ? <T v="small" c={colors.alert} accessibilityRole="alert" style={{ marginBottom: space.sm }}>{error}</T> : null}
            <Pressable
              onPress={save}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => ({ backgroundColor: colors.board, borderRadius: radius.chip, paddingVertical: space.lg, alignItems: 'center', opacity: pressed || busy ? 0.85 : 1 })}>
              {busy ? <ActivityIndicator color={colors.chalk} /> : <T v="subhead" c={colors.chalk}>{text.trim() ? 'Izohni saqlash' : initial ? 'Izohni olib tashlash' : 'Izohsiz saqlash'}</T>}
            </Pressable>
          </View>
        </View>
    </KeyboardAvoidingView>
  );
}

function ChipGroup({ title, items, onPick, tone }: { title: string; items: string[]; onPick: (s: string) => void; tone: 'primary' | 'plain' | 'recent' }) {
  return (
    <View style={{ marginTop: space.lg }}>
      <T v="smallStrong" c={colors.slate} style={{ marginBottom: space.sm, paddingHorizontal: space.xl }}>{title}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.xs, paddingHorizontal: space.xl }}>
        {items.map((s) => (
          <Pressable
            key={s}
            onPress={() => onPick(s)}
            accessibilityRole="button"
            accessibilityHint="Izohga qo‘shish"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: space.md,
              paddingVertical: space.sm,
              borderRadius: radius.chip,
              backgroundColor: tone === 'primary' ? colors.leafSoft : colors.sheet,
              borderWidth: 1,
              borderColor: tone === 'primary' ? 'transparent' : colors.rule,
              opacity: pressed ? 0.7 : 1,
            })}>
            {tone === 'recent' ? <Icon name="clock" size={12} color={colors.mist} /> : null}
            <T v="small" c={tone === 'primary' ? '#1B5238' : colors.ink}>{s}</T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
