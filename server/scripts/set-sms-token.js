/**
 * Nusxalangan DevSMS tokenini .env va .env.render ga yozadi va balansni tekshiradi. Token ekranga chiqmaydi.
 *   npm run sms:token   — keyin DevSMS kabinetida nusxalash belgisini bosing (2 daqiqa kutadi)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { smsBalance } from '../src/sms.js';

const dir = process.env.ENV_DIR || path.join(import.meta.dirname, '..');
const TOKEN = /^(\d+\|)?[A-Za-z0-9]{32,}$/;
const WAIT = Number(process.env.WAIT_MS) || 120_000;

function clipboard() {
  try {
    return execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .trim()
      .replace(/^Bearer\s+/i, '');
  } catch {
    return ''; // bufer vaqtincha band
  }
}

async function waitForToken() {
  console.log('Kutyapman: DevSMS kabinetida token yonidagi nusxalash belgisini bosing...');
  const end = Date.now() + WAIT;
  do {
    const text = clipboard();
    if (TOKEN.test(text)) return text;
    await new Promise((ok) => setTimeout(ok, 700));
  } while (Date.now() < end);
  throw new Error('Token nusxalanmadi. Buyruqni qayta ishga tushirib, nusxalash belgisini bosing.');
}

async function main() {
  const token = await waitForToken();
  // Avval tekshiramiz: noto'g'ri token fayllarga yozilmasin
  process.env.DEVSMS_TOKEN = token;
  const b = await smsBalance();
  for (const name of ['.env', '.env.render']) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const line = `DEVSMS_TOKEN=${token}`;
    fs.writeFileSync(file, /^DEVSMS_TOKEN=.*$/m.test(text) ? text.replace(/^DEVSMS_TOKEN=.*$/m, () => line) : `${text.trimEnd()}\n${line}\n`);
    console.log(`${name}: token qo‘yildi`);
  }
  console.log(`Kalit ishlayapti. Balans: ${b.balance} so‘m, bitta SMS: ${b.sms_price} so‘m.`);
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
