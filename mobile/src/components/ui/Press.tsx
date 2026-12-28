import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { tap, tick } from '@/lib/haptics';

const APressable = Animated.createAnimatedComponent(Pressable);

/**
 * Bosilganda yengil siqiladigan element + haptika.
 * Harakat faqat foydalanuvchi bosganda — o'z-o'zidan hech narsa qimirlamaydi.
 */
export function Press({
  children,
  style,
  haptic = 'tick',
  scale = 0.97,
  onPress,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  haptic?: 'tick' | 'tap' | 'none';
  scale?: number;
}) {
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        if (!reduce) s.set(withSpring(scale, { damping: 20, stiffness: 400 }));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, { damping: 16, stiffness: 300 }));
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic === 'tick') tick();
        else if (haptic === 'tap') tap();
        onPress?.(e);
      }}
      style={[style, anim]}>
      {children}
    </APressable>
  );
}
