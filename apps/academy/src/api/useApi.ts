import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './client.ts';

type Inputs = { deps: readonly unknown[]; nonce: number };

const sameDeps = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((d, i) => Object.is(d, b[i]));

/**
 * What to reset when the hook's inputs change. New deps (another lesson, say) also drop the
 * data, so the previous result never shows, or gets acted on, under the new inputs. reload()
 * keeps the data on screen while it refreshes. Exported for unit tests.
 */
export function inputChange(prev: Inputs, next: Inputs): 'deps' | 'reload' | 'none' {
  if (!sameDeps(prev.deps, next.deps)) return 'deps';
  return prev.nonce === next.nonce ? 'none' : 'reload';
}

export function useApi<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  // Reset to "loading" during render when the inputs change (React-approved alternative
  // to calling setState inside the effect).
  const [prevInputs, setPrevInputs] = useState<Inputs>({ deps, nonce });
  const change = inputChange(prevInputs, { deps, nonce });
  if (change !== 'none') {
    setPrevInputs({ deps, nonce });
    setLoading(true);
    setError(undefined);
    if (change === 'deps') setData(undefined);
  }

  useEffect(() => {
    let cancelled = false;
    load()
      .then((value) => {
        if (!cancelled) setData(value);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', String(e)));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass explicit deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}
