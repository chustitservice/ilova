import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dockSpace, showDock, trackDock } from '@/lib/dock';
import { colors, fonts, radius, space, type } from '@/theme/tokens';
import { ChildSwitcher } from './ChildSwitcher';
import { T } from './T';
import { Press } from './ui/Press';

export const CONTENT_MAX = 560;
const BAR_H = 52;

/**
 * Tab ekranlari uchun umumiy karkas (iOS uslubidagi "katta sarlavha"):
 * - katta sarlavha aylantirganda yuqoriga siljib so'nadi, tepadagi ixcham panelda kichik sarlavha paydo bo'ladi;
 * - `below` (masalan, kun tanlagich) tepaga yopishib qoladi;
 * - pastga aylantirganda suzuvchi panel yashiriladi.
 *
 * `tone="board"` — bosh sahifa bilan bir xil v3 tuzilishi: sarlavha va `below` oq varaqda
 * (pastki burchaklari yumaloq), kontent esa doska rangida.
 */
export function Screen({
  title,
  subtitle,
  children,
  refreshing = false,
  onRefresh,
  below,
  right,
  footer,
  tone = 'paper',
}: {
  title: string;
  /** "board" — oq varaq + doska (v3). "paper" — eski och fon (o'qituvchi ekranlari). */
  tone?: 'paper' | 'board';
  /** Sarlavha ostidagi qisqa izoh (masalan, sana yoki sinf). */
  subtitle?: string;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Sarlavha ostida qotib turadigan qism (masalan, kun tanlagich). */
  below?: ReactNode;
  /** Sarlavha o'ng tomoni. Berilmasa — farzand tanlagich. */
  right?: ReactNode;
  /** Ro'yxat ustida pastda qotib turadigan panel (masalan, guruh amallari). */
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  const last = useSharedValue(0);
  // Ekran ochilganda suzuvchi panel doim ko'rinadi
  useFocusEffect(useCallback(() => showDock(), []));

  const onScroll = useAnimatedScrollHandler((e) => {
    const cur = e.contentOffset.y;
    trackDock(cur, cur - last.value);
    last.value = cur;
    y.value = cur;
  });

  const bigTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, 44], [1, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(y.value, [-80, 0, 60], [12, 0, -10], Extrapolation.CLAMP) },
      { scale: interpolate(y.value, [-120, 0], [1.08, 1], Extrapolation.CLAMP) },
    ],
  }));
  const smallTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [30, 60], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.value, [30, 60], [6, 0], Extrapolation.CLAMP) }],
  }));
  const hairline = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [40, 80], [0, 1], Extrapolation.CLAMP) }));

  const bottomPad = dockSpace(insets.bottom);
  const board = tone === 'board';
  const top = board ? colors.sheet : colors.paper;
  const sheetEdge = { borderBottomLeftRadius: radius.panel + 4, borderBottomRightRadius: radius.panel + 4 };

  return (
    <View style={{ flex: 1, backgroundColor: board ? colors.board : colors.paper }}>
      {/* Ixcham panel */}
      <View style={{ paddingTop: insets.top, backgroundColor: top, zIndex: 2 }}>
        <View style={{ height: BAR_H, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
          <Animated.View style={[{ flexShrink: 1 }, smallTitle]}>
            <T style={{ fontFamily: fonts.display, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 }} numberOfLines={1}>{title}</T>
          </Animated.View>
          {right ?? <ChildSwitcher />}
        </View>
        {board ? null : <Animated.View style={[{ height: 1, backgroundColor: colors.rule }, hairline]} />}
      </View>

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        stickyHeaderIndices={below ? [1] : undefined}
        contentContainerStyle={{ paddingBottom: bottomPad }}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.board} /> : undefined}>
        {/* Katta sarlavha */}
        <View style={[{ backgroundColor: top }, board && !below ? sheetEdge : null]}>
          {/* Tortib yangilaganda tepada oq varaq davom etadi */}
          {board ? <View style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: colors.sheet }} /> : null}
          <Animated.View style={[{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: space.xs, paddingBottom: board && !below ? space.xl : space.lg, transformOrigin: 'left' }, bigTitle]}>
            <T style={type.hero} accessibilityRole="header">{title}</T>
            {subtitle ? <T v="body" c={colors.slate} style={{ marginTop: 2 }}>{subtitle}</T> : null}
          </Animated.View>
        </View>

        {/* Yopishqoq boshqaruv qismi */}
        {below ? (
          <View style={[{ backgroundColor: top }, board ? [sheetEdge, { paddingBottom: space.sm }] : null]}>
            <View style={{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: space.xs }}>{below}</View>
          </View>
        ) : null}

        <Animated.View
          entering={reduce ? undefined : FadeIn.duration(220)}
          style={{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: board ? space.xl : 0 }}>
          {children}
        </Animated.View>
      </Animated.ScrollView>

      {footer ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: bottomPad - 24, alignItems: 'center' }}>
          <View pointerEvents="box-none" style={{ width: '100%', maxWidth: CONTENT_MAX, paddingHorizontal: space.md, paddingBottom: space.md }}>
            {footer}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Bo'lim sarlavhasi. Yorliq emas — oddiy matn sarlavha, kerak bo'lsa amal tugmasi bilan. */
export function SectionTitle({ children, action, onBoard }: { children: ReactNode; action?: ReactNode; onBoard?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: onBoard ? space.xxl : space.xxxl, marginBottom: space.md }}>
      {onBoard ? (
        <T style={{ fontFamily: fonts.displayMedium, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 }} c={colors.chalk} accessibilityRole="header">{children}</T>
      ) : (
        <T v="heading" accessibilityRole="header">{children}</T>
      )}
      {action}
    </View>
  );
}

export function TextLink({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="link" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <T v="smallStrong" c={colors.leaf}>{children}</T>
    </Press>
  );
}
