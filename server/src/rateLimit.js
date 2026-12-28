/** Xotiradagi oddiy cheklov: `key` uchun `windowMs` ichida ko'pi bilan `max` marta. Bitta server nusxasi uchun. */
const hits = new Map(); // key -> { times: number[], windowMs }

export function allow(key, max, windowMs, now = Date.now()) {
  const times = (hits.get(key)?.times ?? []).filter((t) => now - t < windowMs);
  const ok = times.length < max;
  if (ok) times.push(now);
  hits.set(key, { times, windowMs });
  return ok;
}

// Eskirgan yozuvlar xotirada to'planib qolmasin
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (!v.times.some((t) => now - t < v.windowMs)) hits.delete(k);
}, 10 * 60_000).unref();
