import { useCallback, useEffect, useState } from 'react';

/** Load data on mount and when deps change. `reload()` fetches again. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  const reload = useCallback(() => {
    setError(null);
    run().then(setData, (e: Error) => setError(e.message));
  }, [run]);
  useEffect(reload, [reload]);
  return { data, error, reload, setData };
}

/**
 * Like useLoad, but keeps the data fresh: it fetches again when the tab comes back into view
 * and every `everyMs` while it's visible, so changes made on other phones show up without a reload.
 */
export function useLiveLoad<T>(load: () => Promise<T>, deps: unknown[], everyMs = 60_000) {
  const state = useLoad(load, deps);
  const { reload } = state;
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') reload();
    };
    const timer = setInterval(refresh, everyMs);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [reload, everyMs]);
  return state;
}
