import { useEffect, useState } from 'react';

/** Har daqiqada yangilanadigan joriy vaqt — kun lentasidagi "hozir" chizig'i uchun. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
