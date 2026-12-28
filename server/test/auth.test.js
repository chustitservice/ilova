/** npm test — bazaga va Eskiz'ga ulanmaydi, ikkalasi ham soxta. */
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import express from 'express';

Object.assign(process.env, { JWT_SECRET: 'test', REVIEW_PHONE: '+998000000001', REVIEW_CODE: '4321', ESKIZ_EMAIL: 'a@b.c', ESKIZ_PASSWORD: 'x' });
const normalizePhone = (p = '') => { const d = String(p).replace(/\D/g, ''); return d.length >= 9 ? '+' + (d.length === 9 ? '998' + d : d) : ''; };
let dbReads = 0;
mock.module('../src/repo.js', {
  namedExports: {
    normalizePhone,
    splitName: (n) => ({ firstName: n, lastName: '' }),
    studentsByPhone: async (p) => { dbReads++; return p.startsWith('+99811') ? [{ _id: 's1', parentName: 'Ota' }] : []; },
    toStudentDto: (s) => s,
  },
});
mock.module('../src/teacherRepo.js', { namedExports: { teacherByPhone: async () => null, toTeacherDto: (t) => t } });

const realFetch = globalThis.fetch;
let sms = [];
let logins = 0;
let sendStatus = [];
globalThis.fetch = async (url, init) => {
  if (!String(url).includes('eskiz')) return realFetch(url, init);
  if (String(url).endsWith('/auth/login')) { logins++; return Response.json({ data: { token: 't' + logins } }); }
  const status = sendStatus.shift() ?? 200;
  if (status === 200) sms.push(Object.fromEntries(init.body));
  return Response.json({}, { status });
};

const { authRouter } = await import('../src/routes/auth.js');
const { isStaleDoc } = await import('../src/watcher.js');
const server = express().use(express.json()).use(authRouter).listen(0);
server.unref();
const post = async (path, body) => {
  const r = await realFetch(`http://127.0.0.1:${server.address().port}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
beforeEach(() => { sms = []; sendStatus = []; });

test('kod SMS bilan ketadi, javobda qaytmaydi va kirish ishlaydi', async () => {
  const r = await post('/otp/request', { phone: '110000001' });
  assert.deepEqual(r, { status: 200, body: { ok: true } });
  assert.equal(sms[0].mobile_phone, '998110000001');
  const ok = await post('/otp/verify', { phone: '110000001', code: sms[0].message.match(/\d{4}$/)[0] });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
});

test('bir daqiqa ichida ikkinchi kod yuborilmaydi', async () => {
  assert.equal((await post('/otp/request', { phone: '110000002' })).status, 200);
  assert.equal((await post('/otp/request', { phone: '110000002' })).status, 429);
  assert.equal(sms.length, 1);
});

test('Eskiz tokeni eskirsa qayta kiradi, xizmat ishlamasa 502', async () => {
  sendStatus = [401, 200];
  assert.equal((await post('/otp/request', { phone: '110000003' })).status, 200);
  assert.equal(logins, 2);
  sendStatus = [500];
  assert.equal((await post('/otp/request', { phone: '110000004' })).status, 502);
});

test('SMS sozlanmagan bo‘lsa 503, kod oshkor bo‘lmaydi', async () => {
  const email = process.env.ESKIZ_EMAIL;
  delete process.env.ESKIZ_EMAIL;
  const r = await post('/otp/request', { phone: '110000005' });
  process.env.ESKIZ_EMAIL = email;
  assert.equal(r.status, 503);
  assert.equal(r.body.devCode, undefined);
});

test('do‘kon tekshiruvchisi: baza va SMS ishlatilmaydi, token berilmaydi', async () => {
  const before = dbReads;
  assert.equal((await post('/otp/request', { phone: '000000001' })).status, 200);
  assert.equal((await post('/otp/verify', { phone: '000000001', code: '1111' })).status, 400);
  assert.deepEqual((await post('/otp/verify', { phone: '000000001', code: '4321' })).body, { demo: true });
  assert.equal(dbReads, before);
  assert.equal(sms.length, 0);
});

test('5 ta xato urinishdan keyin to‘g‘ri kod ham o‘tmaydi', async () => {
  await post('/otp/request', { phone: '110000006' });
  const code = sms[0].message.match(/\d{4}$/)[0];
  const wrong = code === '1234' ? '5678' : '1234';
  for (let i = 0; i < 5; i++) assert.equal((await post('/otp/verify', { phone: '110000006', code: wrong })).status, 400);
  assert.equal((await post('/otp/verify', { phone: '110000006', code })).status, 429);
});

test('24 soatdan eski baho/vazifa uchun push yuborilmaydi', () => {
  const now = Date.now();
  assert.equal(isStaleDoc({ createdAt: new Date(now - 25 * 3600e3) }, now), true);
  assert.equal(isStaleDoc({ createdAt: new Date(now - 3600e3) }, now), false);
  assert.equal(isStaleDoc({ _id: { getTimestamp: () => new Date(now - 48 * 3600e3) } }, now), true);
});
