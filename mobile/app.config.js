/* global __dirname */
/**
 * app.json ustiga qo'shimcha. Ishlab chiqishda hech narsa o'zgarmaydi.
 * Production build (eas.json -> APP_ENV=production):
 *  - server manzili faqat EXPO_PUBLIC_API_URL dan va faqat HTTPS (app.json dagi ichki IP do'konga chiqib ketmasin);
 *  - shifrlanmagan HTTP o'chiriladi.
 * google-services.json shu papkaga qo'yilsa, Android push uchun o'zi ulanadi.
 */
const fs = require('node:fs');
const path = require('node:path');

module.exports = ({ config }) => {
  const google = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const hasGoogle = fs.existsSync(path.resolve(__dirname, google));
  if (hasGoogle) config.android = { ...config.android, googleServicesFile: google };

  if (process.env.APP_ENV !== 'production') return config;

  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (!apiUrl.startsWith('https://')) {
    throw new Error('Production build uchun EXPO_PUBLIC_API_URL kerak va u https:// bilan boshlanishi shart. Hozir: ' + (apiUrl || '(bo‘sh)'));
  }
  if (process.env.EXPO_PUBLIC_DEMO === '1') throw new Error('Production build demo rejimda yig‘ilmaydi: EXPO_PUBLIC_DEMO ni o‘chiring.');
  if (!hasGoogle) console.warn('google-services.json topilmadi: Android push xabarlar ishlamaydi.');

  config.extra = { ...config.extra, apiUrl };
  config.plugins = config.plugins.map((p) =>
    Array.isArray(p) && p[0] === 'expo-build-properties'
      ? [p[0], { ...p[1], android: { ...p[1].android, usesCleartextTraffic: false } }]
      : p,
  );
  return config;
};
