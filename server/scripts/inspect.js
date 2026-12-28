// Faqat o'qiydi: bazadagi kolleksiyalar, hujjatlar soni va tuzilishi.
import mongoose from 'mongoose';
import { connectDb } from '../src/db.js';
await connectDb();
const db = mongoose.connection.db;
console.log('DB:', db.databaseName);
const shape = (v, d = 0) => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return v.length ? `[${shape(v[0], d + 1)}] (len ${v.length})` : '[]';
  if (v instanceof Date) return 'Date';
  if (v?._bsontype === 'ObjectId') return 'ObjectId';
  if (typeof v === 'object') return d > 2 ? '{…}' : '{ ' + Object.entries(v).map(([k, x]) => `${k}: ${shape(x, d + 1)}`).join(', ') + ' }';
  return typeof v;
};
for (const c of await db.listCollections().toArray()) {
  const col = db.collection(c.name);
  const n = await col.estimatedDocumentCount();
  console.log(`\n== ${c.name} (${n})`);
  const docs = await col.find().sort({ _id: -1 }).limit(2).toArray();
  for (const d of docs) console.log(shape(d));
  if (docs[0]) console.log('NAMUNA:', JSON.stringify(docs[0]).slice(0, 600));
}
await mongoose.disconnect();
