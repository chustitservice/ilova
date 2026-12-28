import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@/api/client';
import type { Dish, Meal } from '@/api/types';
import { useQuery } from '@/api/useQuery';
import { Icon } from '@/components/Icon';
import { allergyHits, AllergyNote, EatenTag, MEAL_LABEL } from '@/components/Meals';
import { Photo } from '@/components/Photo';
import { Screen } from '@/components/Screen';
import { Empty, ErrorState, Loading } from '@/components/States';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { SwipeDays } from '@/components/ui/SwipeDays';
import { addDays, shortDate, startOfWeek, WEEKDAYS_SHORT, ymd } from '@/lib/time';
import { useActiveChild } from '@/store/session';
import { colors, radius, space, type } from '@/theme/tokens';

function initialDay() {
  const d = new Date();
  const wd = d.getDay();
  if (wd === 6) return addDays(d, 2);
  if (wd === 0) return addDays(d, 1);
  return d;
}

export default function MenuScreen() {
  const child = useActiveChild();
  const [day, setDay] = useState(initialDay);
  const monday = startOfWeek(day);
  const week = [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
  const key = ymd(day);
  const q = useQuery(`menu:${child._id}:${key}`, () => api.menu(child._id, key));
  const todayKey = ymd(new Date());

  const strip = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingBottom: space.md }}>
      <WeekArrow icon="chevron-left" label="Oldingi hafta" onPress={() => setDay(addDays(day, -7))} />
      {week.map((d) => {
        const k = ymd(d);
        const sel = k === key;
        return (
          <Press
            key={k}
            onPress={() => setDay(d)}
            scale={0.94}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.small, backgroundColor: sel ? colors.board : colors.paper }}>
            <T v="micro" c={sel ? colors.chalkDim : colors.mist}>{WEEKDAYS_SHORT[d.getDay()]}</T>
            <T style={[type.heading, { fontVariant: ['tabular-nums'] }]} c={sel ? colors.chalk : colors.ink}>{d.getDate()}</T>
            <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 2, backgroundColor: k === todayKey ? colors.sun : 'transparent' }} />
          </Press>
        );
      })}
      <WeekArrow icon="chevron-right" label="Keyingi hafta" onPress={() => setDay(addDays(day, 7))} />
    </View>
  );

  // Ish kunlari bo'ylab oldinga/orqaga (dam olish kunlari o'tkazib yuboriladi)
  const step = (d: number) => {
    let next = addDays(day, d);
    while (next.getDay() === 0 || next.getDay() === 6) next = addDays(next, d);
    setDay(next);
  };
  const meals = q.data?.meals ?? [];
  const kcal = meals.reduce((a, m) => a + m.dishes.reduce((b, d) => b + (d.kcal ?? 0), 0), 0);

  return (
    <Screen tone="board" title="Menyu" subtitle={capitalize(shortDate(day))} below={strip} refreshing={q.refreshing} onRefresh={q.refresh}>
      <SwipeDays pageKey={key} onPrev={() => step(-1)} onNext={() => step(1)}>
      {q.loading ? <Loading onBoard rows={3} /> : null}
      {q.error && !q.data ? <ErrorState onBoard message={q.error} onRetry={q.retry} /> : null}
      {q.data && !meals.length ? (
        <Empty
          onBoard
          icon="coffee"
          title="Bu kunga menyu yo‘q"
          body={[0, 6].includes(day.getDay()) ? 'Dam olish kunlari oshxona ishlamaydi.' : 'Oshxona bu kun menyusini hali kiritmagan.'}
        />
      ) : null}
      {meals.length ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
            <T style={type.bigNumeral} c={colors.chalk}>{kcal}</T>
            <T v="small" c={colors.chalkDim}>kkal, kun davomida {meals.length} mahal</T>
          </View>
          {child.allergies.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md, alignSelf: 'flex-start', backgroundColor: colors.alertSoft, borderRadius: radius.chip, paddingHorizontal: space.md, paddingVertical: 6 }}>
              <Icon name="shield" size={14} color={colors.alertInk} />
              <T v="smallStrong" c={colors.alertInk}>{child.firstName}: {child.allergies.join(', ')} mumkin emas</T>
            </View>
          ) : null}
          <View style={{ gap: space.xxl, marginTop: space.xl }}>
            {meals.map((m) => <MealBlock key={m.kind} meal={m} allergies={child.allergies} />)}
          </View>
        </>
      ) : null}
      </SwipeDays>
    </Screen>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function WeekArrow({ icon, label, onPress }: { icon: 'chevron-left' | 'chevron-right'; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ width: 26, alignItems: 'center' }}>
      <Icon name={icon} size={18} color={colors.slate} />
    </Press>
  );
}

/**
 * Bir mahal ovqat. Surati bor taomlar — katta suratli plitalar;
 * suratsizlari — ixcham ro'yxat (bo'sh plita joy egallab, axborot bermaydi).
 */
function MealBlock({ meal, allergies }: { meal: Meal; allergies: string[] }) {
  const hits = allergyHits(meal, allergies);
  const mealKcal = meal.dishes.reduce((a, d) => a + (d.kcal ?? 0), 0);
  const isBad = (d: Dish) => !!d.allergens?.some((a) => allergies.includes(a));
  const withPhoto = meal.dishes.filter((d) => d.imageUrl);
  const plain = meal.dishes.filter((d) => !d.imageUrl);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md }}>
        <View>
          <T v="title" c={colors.chalk}>{MEAL_LABEL[meal.kind]}</T>
          <T v="small" c={colors.chalkDim}>{meal.time}{mealKcal ? `, ${mealKcal} kkal` : ''}</T>
        </View>
        <EatenTag eaten={meal.eaten} />
      </View>
      {meal.imageUrl ? (
        <Photo uri={meal.imageUrl} width="100%" height={180} radius={radius.block} label={`${MEAL_LABEL[meal.kind]} surati`} style={{ marginBottom: space.md }} />
      ) : null}
      {withPhoto.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: plain.length ? space.md : 0 }}>
          {withPhoto.map((d) => <PhotoDish key={d.name} dish={d} bad={isBad(d)} />)}
        </View>
      ) : null}
      {plain.length ? (
        <View style={{ backgroundColor: colors.boardRaised, borderRadius: radius.block }}>
          {plain.map((d, i) => <DishRow key={d.name} dish={d} bad={isBad(d)} first={i === 0} />)}
        </View>
      ) : null}
      {hits.length ? (
        <View style={{ marginTop: space.sm }}>
          <AllergyNote dishes={hits.map((d) => d.name)} allergies={allergies} />
        </View>
      ) : null}
    </View>
  );
}

function PhotoDish({ dish: d, bad }: { dish: Dish; bad: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`${d.name}${d.kcal ? `, ${d.kcal} kkal` : ''}${bad ? ', allergen bor' : ''}`}
      style={{ width: '47.8%', aspectRatio: 0.92, borderRadius: radius.block, overflow: 'hidden', backgroundColor: colors.boardRaised, borderWidth: bad ? 2.5 : 0, borderColor: colors.alert }}>
      <Photo uri={d.imageUrl} width="100%" height={400} radius={0} fallback="coffee" label={d.name} />
      {bad ? (
        <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.alert, borderRadius: radius.chip, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Icon name="alert-triangle" size={11} color={colors.sheet} />
          <T v="micro" c={colors.sheet}>Allergen</T>
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: 6, right: 6, bottom: 6, borderRadius: radius.small, paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: 'rgba(238,243,238,0.9)' }}>
        <T v="smallStrong" numberOfLines={2} c={bad ? colors.alertInk : colors.ink}>{d.name}</T>
        <T v="micro" c={colors.slate} numberOfLines={1}>{d.kcal ? `${d.kcal} kkal` : 'Kaloriya ko‘rsatilmagan'}</T>
      </View>
    </View>
  );
}

function DishRow({ dish: d, bad, first }: { dish: Dish; bad: boolean; first: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`${d.name}${d.kcal ? `, ${d.kcal} kkal` : ''}${bad ? ', allergen bor' : ''}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 2, borderTopWidth: first ? 0 : 1, borderTopColor: colors.boardLine }}>
      <T v="bodyStrong" c={bad ? colors.alertBright : colors.chalk} style={{ flex: 1 }} numberOfLines={2}>{d.name}</T>
      {bad ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.alert, borderRadius: radius.chip, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Icon name="alert-triangle" size={11} color={colors.sheet} />
          <T v="micro" c={colors.sheet}>Allergen</T>
        </View>
      ) : null}
      <T v="small" c={colors.chalkDim} style={{ fontVariant: ['tabular-nums'] }}>{d.kcal ? `${d.kcal} kkal` : '—'}</T>
    </View>
  );
}
