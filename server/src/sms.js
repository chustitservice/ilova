/**
 * SMS yuborish — DevSMS (https://devsms.uz/docs/api).
 * .env: DEVSMS_TOKEN — kabinetdagi "API kalitlari" sahifasidan.
 * Universal OTP ishlatiladi: matn operatorda oldindan tasdiqlangan, shablon kerak emas.
 * Ota-onaga boradigan matn: "MyService tizimi: <maktab> xizmatiga kirish uchun tasdiqlash kodi: 1234"
 */
const BASE = 'https://devsms.uz/api';
const TIMEOUT = 15_000;
const TEMPLATE_LOGIN = 4; // "tizimga kirish"

export const smsConfigured = () => !!process.env.DEVSMS_TOKEN;
const auth = () => ({ Authorization: `Bearer ${process.env.DEVSMS_TOKEN}` });

/** DevSMS qoidasi: 2–50 belgi, faqat harf, raqam, bo'shliq, nuqta va tire. */
export function serviceName(name = '') {
  const s = String(name).replace(/[^\p{L}\p{N} .-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 50).trim();
  return s.length >= 2 ? s : 'Maktab';
}

/**
 * Kirish kodini yuboradi. phone: "+998901234567".
 * SMS aniq ketmagan bo'lsa — throw. Natija noma'lum bo'lsa (ketgan bo'lishi mumkin, pul yechilgan) — { uncertain: true }:
 * kod bekor qilinmaydi va o'zi qayta yuborilmaydi, aks holda ota-onaga ikkita har xil kod borishi mumkin.
 */
export async function sendOtp(phone, code, school) {
  let res;
  try {
    res = await fetch(`${BASE}/sms/send`, {
      method: 'POST',
      headers: { ...auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: phone.replace(/\D/g, ''),
        type: 'universal_otp',
        template_type: TEMPLATE_LOGIN,
        service_name: serviceName(school),
        otp_code: code,
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch (e) {
    if (e.name === 'TimeoutError') return { uncertain: true };
    throw new Error(`DevSMS bilan aloqa yo'q: ${e.message}`);
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok && json.success) return { uncertain: false };
  if (json.charged === true) return { uncertain: true };
  throw new Error(`DevSMS ${res.status}: ${json.error ?? 'noma’lum xato'}`);
}

/** Kalitni tekshirish: { balance, sms_price, ... } */
export async function smsBalance() {
  const res = await fetch(`${BASE}/balance`, { headers: auth(), signal: AbortSignal.timeout(TIMEOUT) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) throw new Error(`DevSMS ${res.status}: ${json.error ?? 'noma’lum xato'}`);
  return json.data;
}
