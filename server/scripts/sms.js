/**
 * DevSMS kalitini tekshirish.
 *   npm run sms                 — faqat balans (bepul)
 *   npm run sms -- 901234567    — shu raqamga sinov kodi (1234) yuboradi, pul yechiladi
 */
import { sendOtp, smsBalance, smsConfigured } from '../src/sms.js';

if (!smsConfigured()) {
  console.error('.env faylida DEVSMS_TOKEN yo‘q.');
  process.exit(1);
}
try {
  const b = await smsBalance();
  console.log(`Kalit ishlayapti. Balans: ${b.balance} so‘m, bitta SMS: ${b.sms_price} so‘m.`);
  const digits = (process.argv[2] ?? '').replace(/\D/g, '');
  if (digits) {
    const r = await sendOtp(digits.length === 9 ? `998${digits}` : digits, '1234', process.argv[3]);
    console.log(r.uncertain ? 'Natija noma’lum: DevSMS kabinetidan holatini ko‘ring.' : 'Sinov kodi yuborildi: 1234');
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
