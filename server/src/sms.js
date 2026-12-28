/**
 * SMS yuborish — Eskiz.uz (notify.eskiz.uz).
 * .env: ESKIZ_EMAIL, ESKIZ_PASSWORD, ESKIZ_FROM (tasdiqlangan yuboruvchi nomi, standart 4546).
 * Matn shabloni Eskiz kabinetida oldindan tasdiqlangan bo'lishi kerak, aks holda SMS rad etiladi.
 */
const BASE = 'https://notify.eskiz.uz/api';
const TIMEOUT = 10_000;
let token = null;

export const smsConfigured = () => !!(process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD);

/** Eskiz'da tasdiqlatiladigan matn. O'zgartirilsa, shablonni qayta tasdiqlatish kerak. */
export const otpText = (code) => `Maktab ilovasiga kirish kodi: ${code}`;

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    body: new URLSearchParams({ email: process.env.ESKIZ_EMAIL, password: process.env.ESKIZ_PASSWORD }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.data?.token) throw new Error(`Eskiz: kirib bo'lmadi (${res.status})`);
  token = json.data.token;
}

/** phone: "+998901234567". Xato bo'lsa — throw. Kod va to'liq raqam logga yozilmaydi. */
export async function sendSms(phone, text) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!token) await login();
    const res = await fetch(`${BASE}/message/sms/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: new URLSearchParams({ mobile_phone: phone.replace(/\D/g, ''), message: text, from: process.env.ESKIZ_FROM || '4546' }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (res.ok) return;
    // Token 30 kunda eskiradi — bir marta qayta kiramiz
    if (res.status === 401 && attempt === 0) {
      token = null;
      continue;
    }
    throw new Error(`Eskiz: SMS yuborilmadi (${res.status})`);
  }
}
