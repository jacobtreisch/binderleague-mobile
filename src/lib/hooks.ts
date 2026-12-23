import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Loads a path when the screen is focused; `reload` fetches again. Optional polling. */
export function useApi<T>(path: string | null, pollMs?: number) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (!path) return;
    try {
      const d = await api<T>(path);
      if (alive.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      alive.current = true;
      reload();
      if (!pollMs) return () => {};
      const t = setInterval(reload, pollMs);
      return () => clearInterval(t);
    }, [reload, pollMs]),
  );

  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  return { data, setData, error, loading, reload };
}
