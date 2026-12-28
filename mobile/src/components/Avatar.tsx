import { View } from 'react-native';

import { colors, fonts } from '@/theme/tokens';
import { Photo } from './Photo';
import { T } from './T';

/** Bosh harflar. Farzand rangi ismdan aniqlanadi, shunda har bola o'z rangiga ega. */
const TINTS = [
  { bg: colors.sunSoft, fg: colors.sunInk },
  { bg: colors.leafSoft, fg: colors.leafInk },
  { bg: '#DCE6F2', fg: '#2B4C72' },
  { bg: '#ECDFEF', fg: '#683A6E' },
];

/**
 * Surat bo'lsa — surat (doira), bo'lmasa bosh harflar.
 * `ring` — doska ustida turganda ajralib turishi uchun nozik halqa.
 */
export function Avatar({
  name,
  size = 40,
  onBoard = false,
  uri,
  ring = false,
}: {
  name: string;
  size?: number;
  onBoard?: boolean;
  uri?: string;
  ring?: boolean;
}) {
  const parts = name.trim().split(/\s+/);
  const initials = (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
  const tint = TINTS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TINTS.length];
  const ringStyle = ring ? { borderWidth: 2, borderColor: onBoard ? colors.boardRaised : colors.sheet } : null;

  if (uri) {
    return <Photo uri={uri} size={size} radius={size / 2} fallback="user" label={name} style={ringStyle} />;
  }
  return (
    <View
      accessibilityLabel={name}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: onBoard ? colors.boardRaised : tint.bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        ringStyle,
      ]}>
      <T style={{ fontFamily: fonts.display, fontSize: size * 0.36, lineHeight: size * 0.44, letterSpacing: -0.3 }} c={onBoard ? colors.chalk : tint.fg}>
        {initials.toUpperCase()}
      </T>
    </View>
  );
}
