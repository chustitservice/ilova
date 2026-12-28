import { router } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, space } from '@/theme/tokens';
import { Icon } from './Icon';
import { T } from './T';
import { Press } from './ui/Press';

/** Ichki ekran sarlavhasi: chapda dumaloq "orqaga" (yoki "yopish") tugmasi, o'rtada sarlavha. */
export function StackHeader({ title, close = false }: { title: string; close?: boolean }) {
  const insets = useSafeAreaInsets();
  // iOS'da modal varaq soat ostidan boshlanadi; Android'da u butun ekranni egallaydi
  const top = close && Platform.OS === 'ios' ? space.lg : Math.max(insets.top, space.lg);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={{ paddingTop: top + space.sm, backgroundColor: colors.paper }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, paddingBottom: space.lg, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Press
          onPress={back}
          haptic="tap"
          accessibilityRole="button"
          accessibilityLabel={close ? 'Yopish' : 'Orqaga'}
          hitSlop={8}
          style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: colors.sheet, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={close ? 'x' : 'arrow-left'} size={20} />
        </Press>
        <T
          accessibilityRole="header"
          numberOfLines={1}
          style={{ flex: 1, textAlign: 'center', fontFamily: fonts.displayMedium, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 }}>
          {title}
        </T>
        {/* Sarlavha aniq o'rtada turishi uchun tugma kengligidagi bo'sh joy */}
        <View style={{ width: 50 }} />
      </View>
    </View>
  );
}
