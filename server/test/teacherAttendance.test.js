/** O'qituvchi davomati qoidalari — bazaga ulanmaydi. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { teacherDayStatus } from '../src/teacherRepo.js';

const D = '2026-12-16';
const at = (t, d = D) => new Date(`${d}T${t}:00`);
const rec = (...events) => ({
  firstCheckIn: events[0][1],
  events: events.map(([type, time]) => ({ type, time, timestamp: at(time) })),
});
const ctx = { now: at('12:00', '2026-12-18'), firstLesson: '09:20', schoolDay: true, since: '2026-09-01' };
const status = (r, over, date = D) => teacherDayStatus(date, r, { ...ctx, ...over }).status;

test('kechikish birinchi darsga qarab hisoblanadi', () => {
  assert.equal(status(rec(['IN', '08:50'])), 'present');
  assert.equal(status(rec(['IN', '09:20'])), 'present');
  assert.equal(status(rec(['IN', '09:21'])), 'late');
  assert.equal(status(rec(['IN', '08:50']), { firstLesson: '08:30' }), 'late');
});

test('darssiz kun: kelgan bo‘lsa vaqti bor, kelmagan bo‘lsa "kelmadi" emas', () => {
  assert.equal(status(rec(['IN', '11:00']), { firstLesson: undefined }), 'present');
  assert.equal(status(undefined, { firstLesson: undefined }), 'holiday');
});

test('yozuv yo‘q: kelmadi, qurilma ishlamagan yoki hali ishga kirmagan', () => {
  assert.equal(status(undefined), 'absent');
  assert.equal(status(undefined, { schoolDay: false }), 'nodata');
  assert.equal(status(undefined, { since: '2026-12-17' }), 'nodata');
  assert.equal(status(undefined, { since: undefined }), 'nodata');
});

test('bugun va kelajak kelmadi deb belgilanmaydi', () => {
  const today = '2026-12-18';
  assert.equal(status(undefined, {}, today), 'future');
  assert.equal(status(undefined, { schoolDay: false }, today), 'nodata');
  assert.equal(status(undefined, { schoolDay: false, now: at('07:00', today) }, today), 'future');
  assert.equal(status(undefined, {}, '2026-12-21'), 'future');
});

test('chiqib qaytgan o‘qituvchi ketgan hisoblanmaydi', () => {
  const back = teacherDayStatus(D, rec(['IN', '08:00'], ['OUT', '11:00'], ['IN', '11:30']), ctx);
  assert.equal(back.inAt, at('08:00').toISOString());
  assert.equal(back.outAt, undefined);
  const left = teacherDayStatus(D, rec(['IN', '08:00'], ['OUT', '15:10']), ctx);
  assert.equal(left.outAt, at('15:10').toISOString());
});
