import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOCK_GAP, DOCK_HEIGHT, dockHidden, showDock } from '@/lib/dock';
import { colors, radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { T } from './T';
import { Press } from './ui/Press';
import { Sheet } from './ui/Sheet';

export type TabMeta = Record<string, { label: string; icon: IconName }>;

/** Ota-ona uchun: panelda 4 ta asosiy bo'lim, qolganlari "Ko'proq" oynasida. */
const PARENT_TABS: TabMeta = {
  index: { label: 'Bugun', icon: 'home' },
  davomat: { label: 'Davomat', icon: 'log-in' },
  menyu: { label: 'Menyu', icon: 'coffee' },
  baholar: { label: 'Baholar', icon: 'award' },
};
const PARENT_MORE: { key: string; label: string; icon: IconName; hint: string; tab?: string; href?: string }[] = [
  { key: 'jadval', label: 'Dars jadvali', icon: 'calendar', hint: 'Haftalik darslar', tab: 'jadval' },
  { key: 'vazifa', label: 'Uy vazifasi', icon: 'edit-3', hint: 'Bajarilishi kerak', tab: 'vazifa' },
  { key: 'xabarlar', label: 'Xabarlar', icon: 'bell', hint: 'Kelish, baho, e’lon', href: '/xabarlar' },
  { key: 'profil', label: 'Profil', icon: 'user', hint: 'Farzand va hisob', href: '/profil' },
];

const CIRCLE = 50;

/**
 * Suzuvchi shishasimon panel: bir xil dumaloq belgilar, faol belgi — doska rangidagi doira ichida oltin.
 * Oxirgi doira "Ko'proq" — qolgan bo'limlar pastki oynada.
 * Pastga aylantirganda panel sirpanib yashiriladi.
 */
export function TabBar({ state, navigateToTab, tabs }: BottomTabBarProps & { tabs?: TabMeta }) {
  const insets = useSafeAreaInsets();
  const [more, setMore] = useState(false);
  const isParent = !tabs;
  const meta = tabs ?? PARENT_TABS;
  const bottom = Math.max(insets.bottom, DOCK_GAP);
  const hideBy = DOCK_HEIGHT + bottom + 24;
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: dockHidden.value * hideBy }],
    opacity: 1 - dockHidden.value * 0.4,
  }));

  const current = state.routes[state.index]?.name;
  const inMore = isParent && PARENT_MORE.some((m) => m.tab === current);
  const go = (name: string) => {
    const r = state.routes.find((x) => x.name === name);
    showDock();
    if (r && r.name !== current) navigateToTab(r.key);
  };

  return (
    <>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center' }, slide]}>
        <View style={styles.shadow}>
          <View style={styles.shell}>
            <BlurView intensity={Platform.OS === 'android' ? 40 : 60} tint="systemChromeMaterialLight" blurMethod="dimezisBlurViewSdk31Plus" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(214,221,214,0.78)' }]} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: (DOCK_HEIGHT - CIRCLE) / 2 }}>
              {state.routes
                .filter((r) => meta[r.name])
                .map((r) => (
                  <Circle key={r.key} icon={meta[r.name].icon} label={meta[r.name].label} active={r.name === current} onPress={() => go(r.name)} />
                ))}
              {isParent ? <Circle icon="grid" label="Ko‘proq" active={inMore || more} onPress={() => setMore(true)} /> : null}
            </View>
          </View>
        </View>
      </Animated.View>

      {isParent ? (
        <Sheet open={more} onClose={() => setMore(false)}>
          <T v="title" style={{ marginBottom: space.lg }}>Bo‘limlar</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {PARENT_MORE.map((m) => {
              const active = m.tab === current;
              return (
                <Press
                  key={m.key}
                  onPress={() => {
                    setMore(false);
                    if (m.tab) go(m.tab);
                    else if (m.href) router.push(m.href as never);
                  }}
                  accessibilityRole="button"
                  style={{ width: '47.5%', padding: space.lg, borderRadius: radius.block, backgroundColor: active ? colors.board : colors.sheet, gap: space.md }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: active ? colors.boardRaised : colors.paper, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={m.icon} size={19} color={active ? colors.sun : colors.board} />
                  </View>
                  <View>
                    <T v="subhead" c={active ? colors.chalk : colors.ink}>{m.label}</T>
                    <T v="small" c={active ? colors.chalkDim : colors.slate}>{m.hint}</T>
                  </View>
                </Press>
              );
            })}
          </View>
        </Sheet>
      ) : null}
    </>
  );
}

function Circle({ icon, label, active, onPress }: { icon: IconName; label: string; active: boolean; onPress: () => void }) {
  return (
    <Press
      onPress={onPress}
      haptic={active ? 'none' : 'tick'}
      scale={0.88}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={{
        width: CIRCLE,
        height: CIRCLE,
        borderRadius: CIRCLE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? colors.board : 'rgba(255,255,255,0.55)',
      }}>
      <Icon name={icon} size={20} color={active ? colors.sun : colors.ink} />
    </Press>
  );
}

const styles = StyleSheet.create({
  // Soya alohida qatlamda: overflow:hidden iOS'da soyani kesib qo'yadi
  shadow: {
    borderRadius: DOCK_HEIGHT / 2,
    backgroundColor: 'rgba(255,255,255,0.01)',
    shadowColor: '#0A221D',
    shadowOpacity: 0.18,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  shell: {
    borderRadius: DOCK_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
});
