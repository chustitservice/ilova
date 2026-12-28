import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tap } from '@/lib/haptics';
import { colors, radius, space } from '@/theme/tokens';

/**
 * Pastdan chiqadigan oyna — tafsilotlar uchun. Fon xiralashadi, oyna sirpanib chiqadi.
 * Fon bosilsa yopiladi.
 */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  // Yopilish animatsiyasi tugaguncha Modal ko'rinib turadi
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setClosing(!open);
  }
  const mounted = open || closing;
  const y = useSharedValue(40);
  const o = useSharedValue(0);

  useEffect(() => {
    if (open) {
      tap();
      y.set(reduce ? 0 : withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) }));
      o.set(withTiming(1, { duration: reduce ? 0 : 200 }));
      return;
    }
    o.set(withTiming(0, { duration: reduce ? 0 : 160 }));
    y.set(withTiming(40, { duration: reduce ? 0 : 160 }));
    const t = setTimeout(() => setClosing(false), reduce ? 0 : 170);
    return () => clearTimeout(t);
  }, [open, reduce, o, y]);

  const backdrop = useAnimatedStyle(() => ({ opacity: o.value }));
  const panel = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(8,26,22,0.55)' }, backdrop]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Yopish" />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View
          style={[
            {
              backgroundColor: colors.paper,
              borderTopLeftRadius: radius.panel,
              borderTopRightRadius: radius.panel,
              paddingTop: space.md,
              paddingHorizontal: space.xl,
              paddingBottom: insets.bottom + space.xl,
              width: '100%',
              maxWidth: 560,
              alignSelf: 'center',
            },
            panel,
          ]}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.rule, marginBottom: space.lg }} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
