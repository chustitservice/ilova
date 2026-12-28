import { View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { T } from './T';
import { Press } from './ui/Press';
import { ListSkeleton } from './ui/Skeleton';

/** Yuklanish — sahifa shaklidagi skelet (aylanuvchi belgi emas). */
export function Loading({ rows = 4, onBoard }: { rows?: number; onBoard?: boolean }) {
  return (
    <View style={{ paddingVertical: space.xl }}>
      <ListSkeleton rows={rows} tone={onBoard ? 'dark' : 'light'} />
    </View>
  );
}

export function ErrorState({ message, onRetry, onBoard }: { message: string; onRetry: () => void; onBoard?: boolean }) {
  return (
    <View style={[{ paddingVertical: space.xxxl, alignItems: 'flex-start', gap: space.md }, onBoard ? { backgroundColor: colors.paper, borderRadius: radius.block, paddingHorizontal: space.xl, paddingVertical: space.xl } : null]}>
      <View style={{ width: 48, height: 48, borderRadius: radius.small, backgroundColor: colors.alertSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="wifi-off" size={22} color={colors.alert} />
      </View>
      <T v="heading">Ma’lumot yuklanmadi</T>
      <T c={colors.slate} style={{ maxWidth: 340 }}>{message}</T>
      <Press
        onPress={onRetry}
        haptic="tap"
        accessibilityRole="button"
        style={{ marginTop: space.sm, backgroundColor: colors.board, paddingHorizontal: space.xl, paddingVertical: space.md, borderRadius: radius.chip }}>
        <T v="bodyStrong" c={colors.chalk}>Qayta yuklash</T>
      </Press>
    </View>
  );
}

export function Empty({ icon, title, body, onBoard }: { icon: IconName; title: string; body?: string; onBoard?: boolean }) {
  return (
    <View style={{ paddingVertical: space.xxxl + space.xl, paddingHorizontal: space.xl, alignItems: 'center', gap: space.sm }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: onBoard ? colors.boardRaised : colors.sheet, borderWidth: onBoard ? 0 : 1, borderColor: colors.rule, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm }}>
        <Icon name={icon} size={24} color={onBoard ? colors.chalkDim : colors.slate} />
      </View>
      <T v="heading" c={onBoard ? colors.chalk : undefined} style={{ textAlign: 'center' }}>{title}</T>
      {body ? <T c={onBoard ? colors.chalkDim : colors.slate} style={{ textAlign: 'center', maxWidth: 300 }}>{body}</T> : null}
    </View>
  );
}
