import { useState, type ReactNode } from 'react';
import { PanResponder, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';

import { tick } from '@/lib/haptics';

/**
 * Kontentni chapga/o'ngga surib kunni almashtirish.
 * Gorizontal surish aniq bo'lgandagina ishlaydi — vertikal aylantirishga xalaqit bermaydi.
 * Yangi kun kontenti surilgan tomondan kirib keladi.
 */
export function SwipeDays({
  pageKey,
  onPrev,
  onNext,
  children,
}: {
  /** Joriy sahifa kaliti (masalan, sana) — o'zgarganda kirish animatsiyasi o'ynaydi. */
  pageKey: string;
  onPrev?: () => void;
  onNext?: () => void;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const [dir, setDir] = useState<1 | -1>(1);
  // Har renderda joriy ishlovchilar bilan yaratiladi — surish faqat qo'yib yuborilganda yakunlanadi
  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8,
    onPanResponderRelease: (_, g) => {
      const fast = Math.abs(g.vx) > 0.35;
      if ((g.dx < -60 || (fast && g.dx < -20)) && onNext) {
        setDir(1);
        tick();
        onNext();
      } else if ((g.dx > 60 || (fast && g.dx > 20)) && onPrev) {
        setDir(-1);
        tick();
        onPrev();
      }
    },
  });

  const entering = reduce ? undefined : (dir === 1 ? FadeInRight : FadeInLeft).duration(240);

  return (
    <View {...responder.panHandlers}>
      <Animated.View key={pageKey} entering={entering}>
        {children}
      </Animated.View>
    </View>
  );
}
