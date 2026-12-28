import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';

/**
 * CRM'dan kelgan surat (Cloudinary). Yuklanmasa yoki yo'q bo'lsa — sokin zaxira belgi,
 * shunda ro'yxat qatorlari bir xil balandlikda qoladi.
 */
export function Photo({
  uri,
  size,
  width,
  height,
  radius = 12,
  fallback = 'image',
  label,
  style,
  hideOnError = false,
}: {
  uri?: string;
  size?: number;
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  fallback?: IconName;
  label?: string;
  style?: StyleProp<ViewStyle>;
  /** Yuklanmasa umuman ko'rsatmaslik (kichik suratlar qatori uchun). */
  hideOnError?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const w = width ?? size;
  const h = height ?? size;
  const box: StyleProp<ViewStyle> = [{ width: w, height: h, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.rule }, style];

  if (hideOnError && (!uri || failed)) return null;
  if (!uri || failed) {
    return (
      <View style={[box, { alignItems: 'center', justifyContent: 'center' }]} accessible={!!label} accessibilityLabel={label}>
        <Icon name={fallback} size={Math.min(22, (h ?? 40) * 0.4)} color={colors.mist} />
      </View>
    );
  }
  return (
    <View style={box}>
      <Image
        source={{ uri }}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        transition={180}
        cachePolicy="memory-disk"
        accessibilityLabel={label}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
