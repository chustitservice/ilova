/**
 * GET /maxfiylik — maxfiylik siyosati (Google Play talab qiladi).
 * Matn ilova haqiqatda nima qilishini aytadi: yangi ma'lumot yig'ilsa yoki xizmat qo'shilsa, shu yerni ham yangilang.
 */
import { settings } from './repo.js';

const UPDATED = '2026-yil 28-dekabr';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function privacyPage(_req, res) {
  const { schoolName } = await settings();
  const name = esc(schoolName);
  const contact = process.env.PRIVACY_CONTACT ? esc(process.env.PRIVACY_CONTACT) : 'maktab ma’muriyati';
  res.type('html').send(`<!DOCTYPE html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Maxfiylik siyosati — ${name}</title>
<style>
:root{color-scheme:light}
body{margin:0;background:#F2F4F0;color:#101A18;font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{background:#0F2E28;color:#EEF3EE;padding:48px 20px 40px;border-radius:0 0 32px 32px}
header>div,main{max-width:680px;margin:0 auto}
header p{margin:8px 0 0;color:#93ADA5}
h1{font-size:clamp(28px,6vw,38px);line-height:1.15;letter-spacing:-.02em;margin:0;text-wrap:balance}
main{padding:12px 20px 64px}
h2{font-size:21px;line-height:1.3;margin:36px 0 8px}
p{margin:0 0 12px}ul{margin:0 0 12px;padding-left:22px}li{margin:6px 0}
</style></head><body>
<header><div><h1>Maxfiylik siyosati</h1><p>“Maktab” ilovasi, ${name}. Yangilangan: ${UPDATED}</p></div></header>
<main>
<h2>Ilova kim uchun</h2>
<p>Ilova ${name} o‘quvchilarining ota-onalari va o‘qituvchilari uchun. Unga faqat telefon raqami maktab bazasida bor kattalar kira oladi. Ilova bolalarning o‘zi foydalanishi uchun mo‘ljallanmagan.</p>
<h2>Qanday ma’lumotlar ishlatiladi</h2>
<ul>
<li><b>Telefon raqamingiz</b> — SMS kod orqali kirish va farzandingizni aniqlash uchun.</li>
<li><b>Farzandingiz ma’lumotlari</b> — ismi, sinfi, surati, davomati, baholari, dars jadvali, uy vazifalari, ovqatlanishi va allergiyasi. Ular maktab bazasidan olinadi va sizga ko‘rsatiladi.</li>
<li><b>Olib ketishga ruxsat berilganlar</b> — ismi, telefon raqami va surati, agar maktab ularni kiritgan bo‘lsa.</li>
<li><b>Xabarnoma identifikatori va qurilma turi</b> — telefoningizga xabar yuborish uchun, faqat siz ruxsat bersangiz.</li>
<li><b>Siz kiritgan belgilar</b> — masalan, bajarilgan uy vazifasi. O‘qituvchilar uchun: qo‘yilgan baho, izoh va berilgan vazifa.</li>
<li><b>O‘qituvchining davomati</b> — maktabga kelish va ketish vaqti. Ilovada uni faqat o‘qituvchining o‘zi ko‘radi.</li>
</ul>
<p>Ilova joylashuvingiz va kontaktlaringizdan foydalanmaydi. O‘qituvchi uy vazifasiga rasm yoki PDF biriktirsa, ilova faqat o‘sha paytda va faqat o‘zi tanlagan fayl yoki olgan suratdan foydalanadi. Unda reklama va reklama kuzatuvi yo‘q.</p>
<h2>Yuz orqali qayd etish</h2>
<p>Kelish va ketish vaqtini maktab kirishidagi alohida tizim qayd etadi. Ilova yuz tasvirini tahlil qilmaydi va biometrik ma’lumot yig‘maydi, faqat qayd etilgan vaqtni ko‘rsatadi.</p>
<h2>Ma’lumotlar kimga uzatiladi</h2>
<p>Ma’lumotlar sotilmaydi va reklama uchun berilmaydi. Ilova ishlashi uchun quyidagi xizmatlardan foydalaniladi:</p>
<ul>
<li>MongoDB Atlas — ma’lumotlar bazasi;</li>
<li>Cloudinary — suratlar va uy vazifasiga biriktirilgan fayllarni saqlash;</li>
<li>DevSMS (devsms.uz) — kirish kodini SMS orqali yuborish (telefon raqami va kod);</li>
<li>Expo va Google Firebase — xabarnomalarni yetkazish (xabar matnida farzand ismi, kelish yoki ketish vaqti, baho yoki vazifa bo‘lishi mumkin).</li>
</ul>
<h2>Saqlash va himoya</h2>
<ul>
<li>Ilova va server orasidagi aloqa HTTPS orqali shifrlanadi.</li>
<li>Har bir ota-ona faqat o‘z farzandining ma’lumotini ko‘radi.</li>
<li>Xabarnoma identifikatori hisobdan chiqqaningizda o‘chiriladi. Yuborilgan xabarlar qaydi 30 kundan keyin o‘chadi.</li>
<li>O‘quvchi ma’lumotlarini maktab o‘z hujjat yuritish tartibiga muvofiq saqlaydi.</li>
</ul>
<h2>Ma’lumotni tuzatish yoki o‘chirish</h2>
<p>Ilovada alohida hisob ochilmaydi: kirish maktab bazasidagi raqamingizga bog‘langan. Ma’lumotni ko‘rish, tuzatish yoki o‘chirishni so‘rash uchun murojaat qiling: <b>${contact}</b>. Raqamingiz bazadan olib tashlansa, ilovaga kirish ham yopiladi.</p>
<h2>O‘zgarishlar</h2>
<p>Siyosat o‘zgarsa, yangi matn shu sahifada e’lon qilinadi va yuqoridagi sana yangilanadi.</p>
</main></body></html>`);
}
