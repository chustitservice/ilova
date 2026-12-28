/** npm test — bazaga va DevSMS'ga ulanmaydi, ikkalasi ham soxta. */
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import express from 'express';

Object.assign(process.env, { JWT_SECRET: 'test', REVIEW_PHONE: '+998000000001', REVIEW_CODE: '4321', DEVSMS_TOKEN: 'kalit' });
const normalizePhone = (p = '') => { const d = String(p).replace(/\D/g, ''); return d.length >= 9 ? '+' + (d.length === 9 ? '998' + d : d) : ''; };
let dbReads = 0;
mock.module('../src/repo.js', {
  namedExports: {
    normalizePhone,
    settings: async () => ({ schoolName: '“Sinov” maktabi №1' }),
    splitName: (n) => ({ firstName: n, lastName: '' }),
    studentsByPhone: async (p) => { dbReads++; return p.startsWith('+99811') ? [{ _id: 's1', parentName: 'Ota' }] : []; },
    toStudentDto: (s) => s,
  },
});
mock.module('../src/teacherRepo.js', { namedExports: { teacherByPhone: async () => null, toTeacherDto: (t) => t } });

const realFetch = globalThis.fetch;
let sms = [];
let headers;
/** Keyingi javoblar: [status, tana] yoki throw qilinadigan xato. Bo'sh bo'lsa — muvaffaqiyat. */
let replies = [];
/** DevSMS holat so'roviga ketma-ket javoblar. Bo'sh bo'lsa — "delivered". */
let statuses = [];
let statusCalls = [];
globalThis.fetch = async (url, init) => {
  if (!String(url).includes('devsms')) return realFetch(url, init);
  if (String(url).includes('/sms/status')) {
    statusCalls.push(String(url));
    const s = statuses.shift() ?? 'delivered';
    if (s instanceof Error) throw s;
    return Response.json({ success: true, data: { status: s } });
  }
  assert.equal(String(url), 'https://devsms.uz/api/sms/send');
  headers = init.headers;
  sms.push(JSON.parse(init.body));
  const r = replies.shift() ?? [200, { success: true, data: { sms_id: 1 } }];
  if (r instanceof Error) throw r;
  return Response.json(r[1], { status: r[0] });
};

const { authRouter } = await import('../src/routes/auth.js');
const { poll } = await import('../src/sms.js');
poll.every = 1;
const { isStaleDoc } = await import('../src/watcher.js');
const server = express().use(express.json()).use(authRouter).listen(0);
server.unref();
const post = async (path, body) => {
  const r = await realFetch(`http://127.0.0.1:${server.address().port}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
beforeEach(() => { sms = []; replies = []; statuses = []; statusCalls = []; });

test('kod SMS bilan ketadi, javobda qaytmaydi va kirish ishlaydi', async () => {
  const r = await post('/otp/request', { phone: '110000001' });
  assert.deepEqual(r, { status: 200, body: { ok: true } });
  assert.equal(headers.Authorization, 'Bearer kalit');
  const { otp_code: code, ...rest } = sms[0];
  assert.deepEqual(rest, { phone: '998110000001', type: 'universal_otp', template_type: 4, service_name: 'Sinov maktabi 1' });
  assert.match(code, /^\d{4}$/);
  const ok = await post('/otp/verify', { phone: '110000001', code });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
});

test('bir daqiqa ichida ikkinchi kod yuborilmaydi', async () => {
  assert.equal((await post('/otp/request', { phone: '110000002' })).status, 200);
  assert.equal((await post('/otp/request', { phone: '110000002' })).status, 429);
  assert.equal(sms.length, 1);
});

test('DevSMS aniq rad etsa 502 va kod bekor bo‘ladi', async () => {
  replies = [[400, { success: false, error: 'Balansda yetarli mablag‘ yo‘q' }]];
  assert.equal((await post('/otp/request', { phone: '110000003' })).status, 502);
  assert.equal((await post('/otp/verify', { phone: '110000003', code: sms[0].otp_code })).status, 400);
  replies = [new TypeError('fetch failed')];
  assert.equal((await post('/otp/request', { phone: '110000004' })).status, 502);
});

test('natija noma’lum bo‘lsa (pul yechilgan yoki timeout) kod kuchda qoladi, qayta yuborilmaydi', async () => {
  replies = [[400, { success: false, charged: true, sms_id: 125 }], new DOMException('vaqt', 'TimeoutError')];
  for (const phone of ['110000007', '110000008']) {
    sms = [];
    assert.equal((await post('/otp/request', { phone })).status, 200);
    assert.equal(sms.length, 1);
    assert.equal((await post('/otp/verify', { phone, code: sms[0].otp_code })).status, 200);
  }
});

test('operator yetkazmasa ilovaga aytiladi', async () => {
  statuses = ['sent', 'failed'];
  const r = await post('/otp/request', { phone: '110000009' });
  assert.equal(r.status, 422);
  assert.match(r.body.message, /yetib bormadi/);
  assert.deepEqual(statusCalls, Array(2).fill('https://devsms.uz/api/sms/status?sms_id=1'));
});

test('holat noma’lum bo‘lsa kirishga to‘sqinlik qilinmaydi', async () => {
  statuses = [new TypeError('fetch failed'), 'sent', 'sent', 'sent'];
  assert.equal((await post('/otp/request', { phone: '110000010' })).status, 200);
  assert.equal(statusCalls.length, 4);
  assert.equal((await post('/otp/verify', { phone: '110000010', code: sms[0].otp_code })).status, 200);
});

test('SMS sozlanmagan bo‘lsa 503, kod oshkor bo‘lmaydi', async () => {
  const token = process.env.DEVSMS_TOKEN;
  delete process.env.DEVSMS_TOKEN;
  const r = await post('/otp/request', { phone: '110000005' });
  process.env.DEVSMS_TOKEN = token;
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
  const code = sms[0].otp_code;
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
