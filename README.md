# Maktab — ota-onalar uchun mobil ilova

Ota-ona farzandining maktabga kelgan va ketgan vaqtini, kunlik menyuni, baholarni va dars jadvalini ko'radi.

```
maktab/
├── mobile/   React Native (Expo SDK 58, Expo Router) — iOS va Android ilova
└── server/   Node.js + Express + MongoDB — API
```

## Mobil ilova

```powershell
cd mobile
npm install
npx expo start
```

Telefoningizda **Expo Go** ilovasi orqali QR kodni skanerlang yoki `w` tugmasi bilan brauzerda oching.

`EXPO_PUBLIC_API_URL` o'rnatilmagan bo'lsa, ilova **demo rejimda** ishlaydi: ma'lumotlar `src/api/mock.ts` dan olinadi, istalgan raqam va istalgan 4 xonali kod bilan kirish mumkin.

Serverga ulash uchun `mobile/.env` fayli yarating:

```
EXPO_PUBLIC_API_URL=http://192.168.1.10:4000/api
```

### Ekranlar

| Ekran | Fayl | Vazifasi |
|---|---|---|
| Kirish | `src/app/login.tsx` | Telefon raqami va SMS kod orqali kirish |
| Bugun | `src/app/(tabs)/index.tsx` | Farzand hozir maktabdami, kun lentasi, bugungi menyu, so'nggi baholar |
| Davomat | `src/app/(tabs)/davomat.tsx` | Oylik kalendar, kelish va ketish tarixi, kim olib ketgani |
| Menyu | `src/app/(tabs)/menyu.tsx` | Haftalik menyu, kaloriya, allergiya ogohlantirishi, "qancha yedi" |
| Baholar | `src/app/(tabs)/baholar.tsx` | Chorak bo'yicha fanlar, o'rtacha baho, o'qituvchi izohlari |
| Vazifa | `src/app/(tabs)/vazifa.tsx` | Sinfga berilgan uy vazifalari, muddat bo'yicha; "bajarildi" belgisi telefonda saqlanadi |
| Jadval | `src/app/(tabs)/jadval.tsx` | 08:00–17:00 kun tartibi, hozirgi dars |
| Xabarlar | `src/app/xabarlar.tsx` | Kelish/ketish, baho, e'lon, to'lov xabarlari |
| Profil | `src/app/profil.tsx` | Sinf rahbari, olib ketishga ruxsat berilganlar, allergiya |

### O'qituvchi ilovasi

Kirish ekranida **O'qituvchi** tanlanadi (telefon + SMS kod). O'qituvchi `employees` / `people` kolleksiyasidagi telefon bo'yicha topiladi va dars jadvali (`schedules.teacherId` yoki `teacherName`) orqali tasdiqlanadi.

| Ekran | Fayl | Vazifasi |
|---|---|---|
| Jadvalim | `src/app/oqituvchi/index.tsx` | O'z dars jadvali, qaysi sinfda qaysi dars; darsni bosish — baho qo'yish |
| Davomat | `src/app/oqituvchi/davomat.tsx` | O'zining kelish-ketishi, kechikishlari (oylik kalendar) |
| Baho qo'yish | `src/app/oqituvchi/baho.tsx` | Sinf + fan + kun tanlab, har bir o'quvchiga 1–5 baho va izoh |
| Vazifalar | `src/app/oqituvchi/vazifa.tsx` | Bergan vazifalari, o'chirish |
| Yangi vazifa | `src/app/yangi-vazifa.tsx` | Sinf/fan, matn va muddat (standart — keyingi dars kuni) |

Dizayn tokenlari: `src/theme/tokens.ts`. API turlari: `src/api/types.ts`.

## Server (MongoDB)

Server maktabning mavjud CRM bazasiga (`attendance_db`) ulanadi va undagi ma'lumotlarni **faqat o'qiydi**:

| Ilovada | CRM kolleksiyasi |
|---|---|
| Farzandlar, kirish | `students` — telefon `parentPhone` yoki `phone` bilan solishtiriladi |
| Kelish / ketish | `attendances` — Hikvision webhook yozgan `events` (IN/OUT), `hikvisionEmployeeId` orqali |
| Kechikish chegarasi | `settings.lateThreshold` |
| Baholar | `grades` (+ o'qituvchi ismi `users` dan) |
| Dars jadvali | `schedules` |
| To'lov xabarlari | `invoices` |

O'qituvchining **o'z davomati** `attendances` dan o'qiladi (`GET /api/teacher/attendance`). Kechikish `lateThreshold` bilan emas, o'sha kungi birinchi dars boshlanishi bilan o'lchanadi; darsi yo'q kun "kelmadi" hisoblanmaydi.

O'qituvchi ilovada qo'ygan baholar va bergan vazifalar CRM'ga emas, ilovaning `app_grades` va `app_homeworks` kolleksiyalariga yoziladi. Ota-ona baholar ro'yxatida CRM baholari bilan birga ko'rinadi; vazifalar CRM'dagi `homeworks` bilan birga (oxirgi 30 kun). O'qituvchi faqat jadvalida bor sinf va fan bo'yicha baho qo'ya oladi va vazifa bera oladi (`/api/teacher/*`). Yangi baho va vazifa haqida ota-onaga push yuboriladi.

Mongoose modellari ishlatilmaydi, `autoIndex` o'chirilgan. Server CRM kolleksiyalarida hech narsa yaratmaydi va o'zgartirmaydi.
SMS kodlar xotirada saqlanadi. Menyu va "qancha yedi" belgilari CRM'da yo'q, ular alohida `app_menus` va `app_meallogs` kolleksiyalariga yoziladi (`POST /api/ingest/menus`, `/api/ingest/meal-logs`, sarlavhada `x-api-key` bo'lishi shart).

```powershell
cd server
npm install
copy .env.example .env
npm run dev
```

`npm run inspect` buyrug'i bazadagi kolleksiyalar tuzilishini ko'rsatadi (faqat o'qiydi).

`npm run dev` da SMS kod kirish ekranida ko'rsatiladi. `npm start` da kod DevSMS (devsms.uz) orqali yuboriladi: `server/src/sms.js`.

> Shaxsga doir ma'lumotlar to'g'risidagi qonunga ko'ra, O'zbekiston fuqarolarining ma'lumotlari O'zbekiston hududida saqlanishi kerak. Hozirgi Atlas klasteri AWS us-east-1 da joylashgan.

## Push xabarlar

Server CRM bazasini **MongoDB change streams** orqali kuzatadi (`server/src/watcher.js`):

- Hikvision webhook `attendances` ga yangi IN/OUT voqeasini yozsa, ota-onaga "Abdurahmon maktabga keldi, 08:12" degan xabar boradi. Bosilganda Davomat ekrani ochiladi.
- `grades` ga yangi baho qo'shilsa, "Abdurahmon: Matematika — 5" degan xabar boradi. Bosilganda Baholar ekrani ochiladi.
- Har bir voqea faqat bir marta yuboriladi (`app_pushsent`). 30 daqiqadan eski voqealar yuborilmaydi. Server qayta ishga tushsa, to'xtagan joyidan davom etadi (`app_state`).
- Qurilma tokenlari `app_pushtokens` da saqlanadi. Ilova o'chirilgan qurilmalar ro'yxatdan avtomatik olib tashlanadi.

Telefonda ishga tushirish uchun:

1. Expo hisobiga kirib, loyihani EAS'ga ulang. Bu `app.json` ga `extra.eas.projectId` ni yozadi:
   ```powershell
   cd mobile; npx eas-cli@latest init
   ```
2. Android uchun Firebase loyihasi oching va FCM kalitini EAS'ga yuklang (`npx eas-cli@latest credentials`). iOS uchun Apple Developer hisobi kerak.
3. Expo Go Android'da push xabarlarni qo'llamaydi, shuning uchun development build yig'ing:
   ```powershell
   npx eas-cli@latest build --profile development --platform android
   ```
4. Server doimiy ishlab turishi kerak (change stream ochiq turishi uchun). Bir nechta nusxa ishlatilsa, faqat bittasida kuzatuvni qoldiring, qolganlarida `WATCH=off` qiling.

## Ota-ona API'si (mobil ilova ishlatadi)

`POST /api/auth/otp/request`, `POST /api/auth/otp/verify`, `GET /api/me`, `POST /api/push/register | unregister`,
`GET /api/students/:id/today | attendance?month=YYYY-MM | menu?date=YYYY-MM-DD | grades | schedule | notices`

## Keyingi bosqichlar

1. SMS: `server/.env` ga `DEVSMS_TOKEN` qo'ying va `npm run sms` bilan tekshiring.
2. Telegram bot — ilovani o'rnatmagan ota-onalar uchun.
3. To'lovlar (Payme, Click).
4. Ilova ikonkasi va splash rasmi (hozir Expo standart rasmlari turibdi), so'ng `eas build` orqali App Store va Google Play'ga joylash.

## Internetga va Play Market'ga chiqarish

**Server.** Faqat `npm start` bilan ishga tushiring: `npm run dev` kirish kodini javobda ochiq qaytaradi. Kerakli `.env` qatorlari `server/.env.example` oxirida: SMS (DevSMS, tekshirish: `npm run sms`), do'kon tekshiruvchisi, proksi, aloqa. Maxfiylik siyosati: `https://<domen>/maxfiylik`. Testlar: `npm test`.

**Ilova.** Production build `EXPO_PUBLIC_API_URL` (https) bo'lmasa to'xtaydi. Bir marta sozlanadi:

```powershell
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://<domen>/api --environment production --visibility plaintext
npx eas-cli@latest build --platform android --profile production
```

Android push uchun Firebase'dan olingan `google-services.json` ni `mobile/` ichiga qo'ying (`app.config.js` o'zi ulaydi) va FCM V1 kalitini `eas credentials` orqali yuklang. Do'kon ikonkasi: `store/icon-512.png`.
