import { Text, type TextProps } from 'react-native';

import { colors, type as typeScale } from '@/theme/tokens';

type Variant = keyof typeof typeScale;

export function T({
  v = 'body',
  c = colors.ink,
  style,
  ...rest
}: TextProps & { v?: Variant; c?: string }) {
  return <Text {...rest} style={[typeScale[v], { color: c }, style]} />;
}
