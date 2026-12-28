/**
 * Uy vazifasiga biriktirilgan fayllar — Cloudinary, CRM bilan bir xil tartibda:
 * rasm image/upload, PDF raw/upload, ikkalasi ham "homework_files" papkasida.
 *
 * Fayl telefondan to'g'ridan-to'g'ri Cloudinary'ga ketadi (bu serverdan o'tmaydi). Server faqat
 * bir martalik imzo beradi; API secret ilovaga hech qachon chiqmaydi.
 * .env: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 */
import crypto from 'node:crypto';

const FOLDER = 'homework_files';
/** Ilova yuklagan fayllar shu bilan boshlanadi — faqat shularni o'chiramiz, CRM fayllariga tegmaymiz. */
const PREFIX = `${FOLDER}/app_`;
const ID = { image: /^homework_files\/app_\d+_[a-f0-9]{12}$/, pdf: /^homework_files\/app_\d+_[a-f0-9]{12}\.pdf$/ };
const RESOURCE = { image: 'image', pdf: 'raw' };

const env = () => ({ cloud: process.env.CLOUDINARY_CLOUD_NAME, key: process.env.CLOUDINARY_API_KEY, secret: process.env.CLOUDINARY_API_SECRET });
export const filesConfigured = () => Object.values(env()).every(Boolean);

/** Cloudinary imzosi: parametrlar alifbo tartibida + secret, SHA-1. */
export function sign(params) {
  const text = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(text + env().secret).digest('hex');
}

/** Bitta yuklash uchun ruxsat: { url, fields }. Ilova `fields` ga `file` ni qo'shib POST qiladi. */
export function uploadTicket(type) {
  if (!Object.hasOwn(RESOURCE, type ?? '')) return null;
  const params = {
    public_id: `${PREFIX}${Date.now()}_${crypto.randomBytes(6).toString('hex')}${type === 'pdf' ? '.pdf' : ''}`,
    timestamp: Math.floor(Date.now() / 1000),
    // Telefon surati juda katta: o'qishga yetarli o'lchamga keltiriladi, HEIC ham JPG bo'ladi
    ...(type === 'image' ? { format: 'jpg', transformation: 'c_limit,h_1600,w_1600' } : {}),
  };
  const { cloud, key } = env();
  return { url: `https://api.cloudinary.com/v1_1/${cloud}/${RESOURCE[type]}/upload`, fields: { ...params, api_key: key, signature: sign(params) } };
}

/**
 * Yuklash natijasini tekshiradi. Cloudinary javobidagi imzo faqat fayl haqiqatan yuklangan bo'lsa to'g'ri chiqadi,
 * manzilni esa o'zimiz tuzamiz — ota-onaga begona havola ketmaydi. Noto'g'ri bo'lsa — null.
 */
export function verifiedFile(f) {
  const type = f?.type;
  const publicId = String(f?.publicId ?? '');
  const version = Number(f?.version);
  if (!filesConfigured() || !Object.hasOwn(ID, type ?? '') || !ID[type].test(publicId) || !Number.isInteger(version)) return null;
  const want = Buffer.from(sign({ public_id: publicId, version }));
  const got = Buffer.from(String(f.signature ?? ''));
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  return {
    fileUrl: `https://res.cloudinary.com/${env().cloud}/${RESOURCE[type]}/upload/v${version}/${publicId}${type === 'image' ? '.jpg' : ''}`,
    filePublicId: publicId,
    fileType: type,
  };
}

/** Bazadagi hujjatdan ilovaga: { url, type }. CRM va ilova yozuvlari uchun bir xil. */
export function fileDto(h) {
  if (typeof h?.fileUrl !== 'string' || !h.fileUrl.startsWith('https://')) return undefined;
  return { url: h.fileUrl, type: h.fileType === 'pdf' || /\.pdf$/i.test(h.fileUrl) ? 'pdf' : 'image' };
}

/** Vazifa o'chirilganda uning fayli ham o'chadi. Xato bo'lsa vazifa o'chirilishiga xalaqit bermaydi. */
export async function destroyFile({ filePublicId, fileType } = {}) {
  if (!filePublicId?.startsWith(PREFIX) || !RESOURCE[fileType] || !filesConfigured()) return;
  const { cloud, key } = env();
  const params = { invalidate: true, public_id: filePublicId, timestamp: Math.floor(Date.now() / 1000) };
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${RESOURCE[fileType]}/destroy`, {
      method: 'POST',
      body: new URLSearchParams({ ...params, api_key: key, signature: sign(params) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error('[fayl] o‘chirilmadi:', res.status);
  } catch (e) {
    console.error('[fayl] o‘chirilmadi:', e.message);
  }
}
