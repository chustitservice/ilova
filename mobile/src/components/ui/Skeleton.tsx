import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/**
 * Yuklanish skeleti — sahifa shaklini oldindan ko'rsatadi, aylanuvchi belgi o'rniga.
 * Ustidan yumshoq yorug'lik to'lqini o'tib turadi (harakat kamaytirilgan bo'lsa — jim).
 */
export function Bone({
  w = '100%',
  h = 14,
  r = 8,
  tone = 'light',
  style,
}: {
  w?: DimensionValue;
  h?: number;
  r?: number;
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduce) t.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [t, reduce]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: -width + t.value * width * 2 }] }));
  const dark = tone === 'dark';
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[{ width: w, height: h, borderRadius: r, overflow: 'hidden', backgroundColor: dark ? 'rgba(238,243,238,0.08)' : '#E6EBE5' }, style]}>
      {width > 0 && !reduce ? (
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width }, sweep]}>
          <LinearGradient
            colors={dark ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0)'] : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Ro'yxat skeleti: n ta qator (rasm + ikki qator matn). */
export function ListSkeleton({ rows = 4, tone = 'light' }: { rows?: number; tone?: 'light' | 'dark' }) {
  return (
    <View accessibilityLabel="Yuklanmoqda" style={{ gap: 18, paddingVertical: 8 }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Bone w={48} h={48} r={14} tone={tone} />
          <View style={{ flex: 1, gap: 8 }}>
            <Bone w="62%" h={14} tone={tone} />
            <Bone w="38%" h={11} tone={tone} />
          </View>
        </View>
      ))}
    </View>
  );
}
