import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './client.ts';

export function useApi<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  // Reset to "loading" during render when the inputs change (React-approved alternative
  // to calling setState inside the effect).
  const inputs = [...deps, nonce];
  const [prevInputs, setPrevInputs] = useState(inputs);
  if (inputs.length !== prevInputs.length || inputs.some((d, i) => !Object.is(d, prevInputs[i]))) {
    setPrevInputs(inputs);
    setLoading(true);
    setError(undefined);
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
