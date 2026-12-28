import { View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { T } from './T';
import { Press } from './ui/Press';

/** Oq blok ichidagi qatorlar guruhi (profil ekranlari). */
export function Group({ children }: { children: React.ReactNode }) {
  return <View style={{ backgroundColor: colors.sheet, borderRadius: radius.block, overflow: 'hidden' }}>{children}</View>;
}

function IconTile({ name, tone }: { name: IconName; tone?: 'alert' }) {
  return (
    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: tone === 'alert' ? colors.alertSoft : colors.paper, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={17} color={tone === 'alert' ? colors.alert : colors.board} />
    </View>
  );
}

export function Item({ icon, title, sub, onPress, action, tone }: { icon: IconName; title: string; sub?: string; onPress?: () => void; action?: IconName; tone?: 'alert' }) {
  const fg = tone === 'alert' ? colors.alert : colors.ink;
  return (
    <Press
      onPress={onPress}
      disabled={!onPress}
      scale={0.985}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderBottomWidth: 1, borderBottomColor: colors.rule, marginBottom: -1 }}>
      <IconTile name={icon} tone={tone} />
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" c={fg}>{title}</T>
        {sub ? <T v="small" c={colors.slate}>{sub}</T> : null}
      </View>
      {action ? (
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.board, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={action} size={16} color={colors.chalk} />
        </View>
      ) : onPress ? (
        <Icon name="chevron-right" size={18} color={colors.mist} />
      ) : null}
    </Press>
  );
}
