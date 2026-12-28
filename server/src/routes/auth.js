/**
 * Ota-ona kirishi: telefon raqami + SMS kod.
 * Ota-ona alohida jadvalda saqlanmaydi — raqam o'quvchi kartasidagi parentPhone (yoki phone)
 * bilan solishtiriladi. Kodlar xotirada saqlanadi, bazaga yozilmaydi.
 */
import crypto from 'node:crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';

import { allow } from '../rateLimit.js';
import { sendOtp, smsConfigured, smsRejected } from '../sms.js';
import { normalizePhone, settings, splitName, studentsByPhone, toStudentDto } from '../repo.js';
import { teacherByPhone, toTeacherDto } from '../teacherRepo.js';

export const authRouter = Router();

const otps = new Map(); // "role:phone" -> { code, expiresAt, attempts }
const roleOf = (v) => (v === 'teacher' ? 'teacher' : 'parent');
/**
 * Kod javobda FAQAT "npm run dev" (--dev-otp) bilan ishga tushganda qaytadi.
 * "npm start" va NODE_ENV=production da hech qachon — aks holda raqamni bilgan har kim kira olardi.
 */
const DEV_OTP = process.argv.includes('--dev-otp') && process.env.NODE_ENV !== 'production';

/**
 * Do'kon (Google Play) tekshiruvchisi uchun kirish: REVIEW_PHONE + REVIEW_CODE.
 * Bazaga tegmaydi va token bermaydi — ilova namunaviy ma'lumot ko'rsatadi.
 */
const REVIEW_PHONE = normalizePhone(process.env.REVIEW_PHONE);
const REVIEW_CODE = /^\d{4}$/.test(process.env.REVIEW_CODE ?? '') ? process.env.REVIEW_CODE : '';
const isReview = (phone) => !!(REVIEW_PHONE && REVIEW_CODE && phone === REVIEW_PHONE);

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

function parentFrom(phone, students) {
  const named = students.find((s) => s.parentName && s.parentName !== '-');
  // CRM'da "Familiya Ism" — ilovada "Ism Familiya"
  const n = named ? splitName(named.parentName) : null;
  return {
    _id: phone,
    fullName: n ? [n.firstName, n.lastName].filter(Boolean).join(' ') : 'Hurmatli ota-ona',
    phone,
    relation: 'vasiy',
    children: students.map((s) => String(s._id)),
  };
}

authRouter.post('/otp/request', async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!phone) return res.status(400).json({ message: 'Telefon raqami noto‘g‘ri.' });
  const role = roleOf(req.body.role);
  // Raqamlarni saralab tekshirishga qarshi. Mobil internetda ko'p odam bitta IP ostida bo'ladi, shuning uchun keng.
  const ip = (process.env.CLIENT_IP_HEADER && req.get(process.env.CLIENT_IP_HEADER)) || req.ip;
  if (!allow(`ip:${ip}`, 60, 60 * MIN)) return res.status(429).json({ message: 'So‘rovlar ko‘p bo‘ldi. Birozdan keyin urinib ko‘ring.' });
  if (isReview(phone)) {
    otps.set(`${role}:${phone}`, { code: REVIEW_CODE, expiresAt: Date.now() + 5 * MIN, attempts: 0 });
    return res.json({ ok: true });
  }
  if (role === 'teacher') {
    if (!(await teacherByPhone(phone))) {
      return res.status(404).json({ message: 'Bu raqam maktab bazasida o‘qituvchi sifatida topilmadi. Ma’muriyatga murojaat qiling.' });
    }
  } else if (!(await studentsByPhone(phone)).length) {
    return res.status(404).json({ message: 'Bu raqam maktab bazasida o‘quvchiga bog‘lanmagan. Ma’muriyatga murojaat qiling.' });
  }
  if (!DEV_OTP) {
    if (!smsConfigured()) {
      console.error('[SMS] DEVSMS_TOKEN sozlanmagan — kod yuborib bo‘lmaydi.');
      return res.status(503).json({ message: 'SMS xizmati hozircha ishlamayapti. Ma’muriyatga murojaat qiling.' });
    }
    if (!allow(`otp1:${phone}`, 1, MIN)) return res.status(429).json({ message: 'Kod hozirgina yuborildi. Yangisini bir daqiqadan keyin so‘rang.' });
    if (!allow(`otpd:${phone}`, 10, DAY)) return res.status(429).json({ message: 'Bugun kod ko‘p so‘raldi. Ertaga urinib ko‘ring yoki ma’muriyatga murojaat qiling.' });
  }
  const code = String(crypto.randomInt(1000, 10000));
  otps.set(`${role}:${phone}`, { code, expiresAt: Date.now() + 5 * MIN, attempts: 0 });
  if (DEV_OTP) return res.json({ ok: true, devCode: code });
  try {
    const { schoolName } = await settings();
    const { uncertain, id } = await sendOtp(phone, code, schoolName);
    if (uncertain) console.warn('[SMS] natija noma’lum, SMS yetib borgan bo‘lishi mumkin');
    if (await smsRejected(id)) {
      console.error(`[SMS] operator yetkazmadi, sms_id=${id}`);
      return res.status(422).json({ message: 'SMS bu raqamga yetib bormadi. Raqamni tekshiring yoki boshqa raqam bilan kirish uchun ma’muriyatga murojaat qiling.' });
    }
  } catch (e) {
    otps.delete(`${role}:${phone}`);
    console.error('[SMS]', e.message);
    return res.status(502).json({ message: 'SMS yuborilmadi. Bir daqiqadan keyin qayta urinib ko‘ring.' });
  }
  res.json({ ok: true });
});

authRouter.post('/otp/verify', async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const code = String(req.body.code ?? '');
  const role = roleOf(req.body.role);
  const otpKey = `${role}:${phone}`;
  const otp = otps.get(otpKey);
  if (!otp || otp.expiresAt < Date.now()) return res.status(400).json({ message: 'Kod muddati o‘tgan. Yangi kod oling.' });
  if (otp.attempts >= 5) return res.status(429).json({ message: 'Urinishlar ko‘p bo‘ldi. Yangi kod oling.' });
  if (otp.code !== code) {
    otp.attempts += 1;
    return res.status(400).json({ message: 'Kod noto‘g‘ri.' });
  }
  otps.delete(otpKey);
  if (isReview(phone)) return res.json({ demo: true });

  if (role === 'teacher') {
    const teacher = await teacherByPhone(phone);
    if (!teacher) return res.status(404).json({ message: 'O‘qituvchi topilmadi.' });
    const token = jwt.sign({ sub: phone, role: 'teacher' }, process.env.JWT_SECRET, { expiresIn: '90d' });
    return res.json({ token, teacher: toTeacherDto(teacher) });
  }

  const students = await studentsByPhone(phone);
  const token = jwt.sign({ sub: phone }, process.env.JWT_SECRET, { expiresIn: '90d' });
  res.json({ token, parent: parentFrom(phone, students), students: students.map(toStudentDto) });
});

/** Ota-ona tokenini tekshiradi va farzandlarini yuklaydi. */
export async function requireParent(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let phone;
  try {
    const payload = jwt.verify(token ?? '', process.env.JWT_SECRET);
    // O'qituvchi tokeni bilan ota-ona ma'lumotini ochib bo'lmaydi
    if (payload.role === 'teacher') return res.status(403).json({ message: 'Bu bo‘lim faqat ota-onalar uchun.' });
    phone = payload.sub;
  } catch {
    return res.status(401).json({ message: 'Qayta kiring.' });
  }
  const students = await studentsByPhone(phone);
  if (!students.length) return res.status(401).json({ message: 'Qayta kiring.' });
  req.students = students;
  req.parent = parentFrom(phone, students);
  next();
}

/** Maktab tizimi (admin panel) uchun API kalit. */
export function requireApiKey(req, res, next) {
  const key = req.headers['x-api-key'];
  const expected = process.env.INGEST_API_KEY ?? '';
  const ok = typeof key === 'string' && key.length === expected.length && expected.length > 0 &&
    crypto.timingSafeEqual(Buffer.from(key), Buffer.from(expected));
  if (!ok) return res.status(401).json({ message: 'API kalit noto‘g‘ri.' });
  next();
}
