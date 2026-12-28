import { View } from 'react-native';

import type { Meal } from '@/api/types';
import { colors, radius, space } from '@/theme/tokens';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { T } from './T';

export const MEAL_LABEL: Record<Meal['kind'], string> = {
  nonushta: 'Nonushta',
  tushlik: 'Tushlik',
  poldnik: 'Poldnik',
};

const EATEN: Record<NonNullable<Meal['eaten']>, { label: string; fg: string; bg: string }> = {
  full: { label: 'To‘liq yedi', fg: '#1B5238', bg: colors.leafSoft },
  half: { label: 'Yarmini yedi', fg: '#6E4F0A', bg: colors.sunSoft },
  none: { label: 'Yemadi', fg: '#7F2617', bg: colors.alertSoft },
};

export function EatenTag({ eaten }: { eaten?: Meal['eaten'] }) {
  if (!eaten) return null;
  const e = EATEN[eaten];
  return (
    <View style={{ backgroundColor: e.bg, borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <T v="micro" c={e.fg}>{e.label}</T>
    </View>
  );
}

/** Ovqatdagi allergenlar bilan farzand allergiyalari kesishmasi. */
export function allergyHits(meal: Meal, allergies: string[]) {
  if (!allergies.length) return [];
  return meal.dishes.filter((d) => d.allergens?.some((a) => allergies.includes(a)));
}

export function AllergyNote({ dishes, allergies }: { dishes: string[]; allergies: string[] }) {
  if (!dishes.length) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: 'row', gap: space.sm, backgroundColor: colors.alertSoft, borderRadius: radius.tight, padding: space.md, marginTop: space.sm }}>
      <Icon name="alert-triangle" size={16} color={colors.alert} />
      <T v="small" c="#7F2617" style={{ flex: 1 }}>
        {dishes.join(', ')} tarkibida {allergies.join(', ')} bor. Oshxona xabardor qilingan, farzandingizga muqobil taom beriladi.
      </T>
    </View>
  );
}

/** Ixcham ro'yxat — bosh sahifa uchun. */
export function MealCompactList({ meals, allergies }: { meals: Meal[]; allergies: string[] }) {
  return (
    <View style={{ backgroundColor: colors.sheet, borderRadius: radius.block, borderWidth: 1, borderColor: colors.rule }}>
      {meals.map((m, i) => {
        const hits = allergyHits(m, allergies);
        return (
          <View
            key={m.kind}
            style={{ flexDirection: 'row', gap: space.lg, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: colors.rule }}>
            <View style={{ width: 46 }}>
              <T v="numeral" c={colors.slate}>{m.time}</T>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
                <T v="subhead">{MEAL_LABEL[m.kind]}</T>
                <EatenTag eaten={m.eaten} />
              </View>
              <T v="small" c={colors.slate}>{m.dishes.map((d) => d.name).join(', ')}</T>
              {m.dishes.some((d) => d.imageUrl) ? (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                  {m.dishes.filter((d) => d.imageUrl).slice(0, 4).map((d) => (
                    <Photo key={d.name} uri={d.imageUrl} size={44} radius={10} label={d.name} hideOnError />
                  ))}
                </View>
              ) : null}
              <AllergyNote dishes={hits.map((d) => d.name)} allergies={allergies} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
