/**
 * Maktab dizayn tizimi — premium versiya.
 *
 * G'oya: "xususiy maktab, xususiy bank darajasida". Chuqur doska yashili asosiy sirt,
 * yetuk oltin faqat bitta ma'noda — "farzandingiz hozir maktabda". Qizil faqat ogohlantirish.
 * Ierarxiya rang bilan emas, o'lcham, bo'shliq va bitta ko'tarilgan sirt bilan quriladi.
 */

export const colors = {
  // Doska (asosiy brend sirti)
  board: '#0F2E28',
  boardDeep: '#0A221D', // doska ichidagi chuqur qatlam (lenta izi, tugmalar)
  boardRaised: '#17403A', // doska ustidagi ko'tarilgan qatlam
  boardLine: '#25504A', // doska ustidagi chiziqlar
  chalk: '#EEF3EE', // doska ustidagi matn
  chalkDim: '#93ADA5', // doska ustidagi ikkinchi darajali matn

  // Qog'oz (ilova foni)
  paper: '#F2F4F0',
  sheet: '#FFFFFF',
  rule: '#E1E6E0',
  ruleStrong: '#CBD3CB',

  // Siyoh
  ink: '#101A18',
  slate: '#55635E',
  mist: '#8A9691',

  // Oltin — "maktabda"
  sun: '#E9B13B',
  sunSoft: '#F8E8C2',
  sunInk: '#6E4F0A',

  leaf: '#2E7D57',
  leafSoft: '#DCEEE3',
  leafInk: '#1B5238',
  alert: '#C8442E',
  alertSoft: '#F7DFD9',
  alertInk: '#7F2617',
  // Doska ustida o'qiladigan yorqinroq variantlar (nuqtalar, holat yozuvlari)
  leafBright: '#6CC398',
  alertBright: '#F08A74',

  // Kun lentasidagi blok turlari
  lesson: '#0F2E28',
  meal: '#E9B13B',
  activity: '#7FA89A',
  rest: '#C9D4CD',
} as const;

export const fonts = {
  display: 'Geologica_600SemiBold',
  displayBold: 'Geologica_700Bold',
  displayMedium: 'Geologica_500Medium',
  displayLight: 'Geologica_300Light',
  body: 'GolosText_400Regular',
  bodyMedium: 'GolosText_500Medium',
  bodySemi: 'GolosText_600SemiBold',
  bodyBold: 'GolosText_700Bold',
} as const;

/** Modulli shkala (1.25), asos 15. Sarlavhalar zich (manfiy tracking), matn ochiq. */
export const type = {
  display: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, letterSpacing: -1.6 },
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -1.1 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.7 },
  heading: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.35 },
  subhead: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 14, letterSpacing: 0.1 },
  numeral: { fontFamily: fonts.displayMedium, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] as const },
  bigNumeral: { fontFamily: fonts.displayLight, fontSize: 40, lineHeight: 44, letterSpacing: -1.4, fontVariant: ['tabular-nums'] as const },
} as const;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

/** Radiuslar ierarxiyasi: katta panel > ro'yxat bloki > kichik element > chip. */
export const radius = { panel: 32, block: 22, small: 14, chip: 999, tight: 8 } as const;

/**
 * Yagona ko'tarilish darajasi — faqat bosh paneldan keyingi eng muhim blok uchun.
 * Hamma kartaga soya bermaymiz.
 */
export const elevation = {
  shadowColor: '#0A221D',
  shadowOpacity: 0.08,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 10 },
  elevation: 3,
} as const;

export const DAY_START = 8 * 60; // 08:00
export const DAY_END = 17 * 60; // 17:00
