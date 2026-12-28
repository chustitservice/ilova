import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface Result<T> {
  key: string;
  data?: T;
  error?: string;
}

/** Kichik so'rov hook'i: yuklash, xato, pastga tortib yangilash. Kalit o'zgarsa qayta yuklaydi. */
export function useQuery<T>(key: string, fn: () => Promise<T>) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let alive = true;
    fnRef.current().then(
      (data) => alive && setResult({ key, data }),
      (e: unknown) => alive && setResult((prev) => ({ key, data: prev?.key === key ? prev.data : undefined, error: e instanceof Error ? e.message : 'Noma’lum xato' })),
    ).finally(() => alive && setRefreshing(false));
    return () => {
      alive = false;
    };
  }, [key, nonce]);

  const fresh = result?.key === key ? result : null;

  return {
    data: fresh?.data,
    error: fresh?.error ?? null,
    loading: !fresh,
    refreshing,
    refresh: useCallback(() => {
      setRefreshing(true);
      setNonce((n) => n + 1);
    }, []),
    retry: useCallback(() => {
      setResult(null);
      setNonce((n) => n + 1);
    }, []),
  };
}
