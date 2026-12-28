/** Fayl biriktirish: Cloudinary'ga ulanmaydi. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'maktab', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 'abcd' });
const { destroyFile, fileDto, sign, uploadTicket, verifiedFile } = await import('../src/files.js');

test('imzo Cloudinary hujjatidagi namunaga mos', () => {
  assert.equal(sign({ timestamp: 1315060510 }), 'a21ad0f63beb4de2e5575204b79ab90bffb02c10');
  assert.equal(sign({ timestamp: 1315060510, public_id: 'sample_image', eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop' }), 'bfd09f95f331f558cbd1320e67aa8d488770583e');
});

test('ruxsatda secret yo‘q; rasm va PDF CRM bilan bir xil turda ketadi', () => {
  const img = uploadTicket('image');
  const pdf = uploadTicket('pdf');
  assert.equal(img.url, 'https://api.cloudinary.com/v1_1/maktab/image/upload');
  assert.equal(pdf.url, 'https://api.cloudinary.com/v1_1/maktab/raw/upload');
  assert.match(pdf.fields.public_id, /^homework_files\/app_.*\.pdf$/);
  assert.ok(!JSON.stringify([img, pdf]).includes('abcd'));
  assert.equal(uploadTicket('exe'), null);
  assert.equal(uploadTicket('constructor'), null);
  assert.equal(uploadTicket(), null);
});

test('faqat haqiqatan yuklangan fayl qabul qilinadi', () => {
  const publicId = uploadTicket('pdf').fields.public_id;
  const ok = { type: 'pdf', publicId, version: 17, signature: sign({ public_id: publicId, version: 17 }) };
  assert.equal(verifiedFile(ok).fileUrl, `https://res.cloudinary.com/maktab/raw/upload/v17/${publicId}`);
  assert.equal(verifiedFile({ ...ok, version: 18 }), null);
  assert.equal(verifiedFile({ ...ok, signature: 'x' }), null);
  assert.equal(verifiedFile({ ...ok, type: 'image' }), null);
  const other = 'homework_files/crm_fayl';
  assert.equal(verifiedFile({ type: 'image', publicId: other, version: 1, signature: sign({ public_id: other, version: 1 }) }), null);
});

test('CRM va ilova fayllari bir xil ko‘rinishda chiqadi', () => {
  assert.deepEqual(fileDto({ fileUrl: 'https://res.cloudinary.com/a/raw/upload/x.pdf', fileType: 'pdf' }), { url: 'https://res.cloudinary.com/a/raw/upload/x.pdf', type: 'pdf' });
  assert.equal(fileDto({ fileUrl: 'https://res.cloudinary.com/a/image/upload/x.jpg', fileType: 'image' }).type, 'image');
  assert.equal(fileDto({}), undefined);
  assert.equal(fileDto({ fileUrl: 'javascript:alert(1)' }), undefined);
});

test('o‘chirish faqat ilova yuklagan faylga tegadi', async () => {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u, i) => { calls.push([u, String(i.body)]); return new Response('{}'); };
  await destroyFile({ filePublicId: 'homework_files/crm_fayl', fileType: 'image' });
  await destroyFile({});
  assert.equal(calls.length, 0);
  await destroyFile({ filePublicId: 'homework_files/app_1_abc', fileType: 'image' });
  assert.equal(calls[0][0], 'https://api.cloudinary.com/v1_1/maktab/image/destroy');
  globalThis.fetch = real;
});
