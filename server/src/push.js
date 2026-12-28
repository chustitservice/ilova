/**
 * Expo push xizmati orqali xabar yuborish va qurilma tokenlarini saqlash.
 * Tokenlar ilovaning o'z "app_pushtokens" kolleksiyasida — CRM kolleksiyalariga tegilmaydi.
 */
import mongoose from 'mongoose';

const col = (n) => mongoose.connection.db.collection(n);
const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
export const TOKEN_RE = /^Expo(nent)?PushToken\[[^\]]+\]$/;

export async function ensurePushIndexes() {
  await col('app_pushtokens').createIndex({ token: 1 }, { unique: true });
  await col('app_pushtokens').createIndex({ studentIds: 1 });
  // Yuborilgan voqealar 30 kundan keyin o'chadi
  await col('app_pushsent').createIndex({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });
}

export async function saveToken({ token, phone, studentIds, platform }) {
  await col('app_pushtokens').updateOne(
    { token },
    { $set: { phone, studentIds, platform, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
}

export async function removeToken(token, phone) {
  await col('app_pushtokens').deleteOne(phone ? { token, phone } : { token });
}

export async function tokensForStudent(studentId) {
  const rows = await col('app_pushtokens').find({ studentIds: String(studentId) }, { projection: { token: 1 } }).toArray();
  return rows.map((r) => r.token);
}

/**
 * Bir voqea uchun faqat bir marta yuborish. Kalit allaqachon bo'lsa — false.
 * Bir nechta server nusxasi ishlasa ham takror xabar ketmaydi.
 */
export async function claimOnce(key) {
  try {
    await col('app_pushsent').insertOne({ _id: key, createdAt: new Date() });
    return true;
  } catch (e) {
    if (e.code === 11000) return false;
    throw e;
  }
}

/**
 * messages: [{ to, title, body, data }]
 * Qaytaradi: { sent, failed, removed }
 */
export async function sendPush(messages) {
  const result = { sent: 0, failed: 0, removed: 0 };
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100).map((m) => ({ sound: 'default', channelId: 'default', priority: 'high', ...m }));
    let res;
    try {
      res = await fetch(EXPO_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
    } catch (e) {
      console.error('[push] Expo bilan aloqa yo‘q:', e.message);
      result.failed += chunk.length;
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(json.data)) {
      console.error('[push] Expo xatosi', res.status, JSON.stringify(json.errors ?? json).slice(0, 300));
      result.failed += chunk.length;
      continue;
    }
    for (const [k, ticket] of json.data.entries()) {
      if (ticket.status === 'ok') result.sent++;
      else {
        result.failed++;
        // O'chirilgan ilova yoki eskirgan token — boshqa yubormaymiz
        if (ticket.details?.error === 'DeviceNotRegistered') {
          await removeToken(chunk[k].to);
          result.removed++;
        } else {
          console.warn('[push]', ticket.details?.error ?? ticket.message);
        }
      }
    }
  }
  return result;
}
