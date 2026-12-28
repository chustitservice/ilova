import { View } from 'react-native';

import { colors, fonts } from '@/theme/tokens';
import { T } from './T';

/** Baho — 5 ballik tizim. Rang ma'noni takrorlaydi, raqam esa asosiy axborot. */
export function gradeColor(v: number) {
  if (v >= 4.5) return { bg: colors.board, fg: colors.chalk };
  if (v >= 3.5) return { bg: colors.leafSoft, fg: '#1B5238' };
  if (v >= 2.5) return { bg: colors.sunSoft, fg: '#6E4F0A' };
  return { bg: colors.alertSoft, fg: '#7F2617' };
}

export function GradeMark({ value, size = 40 }: { value: number; size?: number }) {
  const c = gradeColor(value);
  return (
    <View
      accessibilityLabel={`Baho ${value}`}
      style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ fontFamily: fonts.displayBold, fontSize: size * 0.45, lineHeight: size * 0.56 }} c={c.fg}>
        {value}
      </T>
    </View>
  );
}
