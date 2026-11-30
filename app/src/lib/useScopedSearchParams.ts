import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

type Next = URLSearchParams | Record<string, string>;
export type ScopedSetter = (next: Next, options?: { replace?: boolean }) => void;

/**
 * Search params of the URL, or, when a screen is embedded inside another one (FAST), a private copy that never
 * touches the host URL. The embedding screen passes the initial values; nothing is written to the address bar.
 */
export function useScopedSearchParams(embedded: boolean, initial: Record<string, string> = {}): [URLSearchParams, ScopedSetter] {
  const [router, setRouter] = useSearchParams();
  const [local, setLocal] = useState(() => new URLSearchParams(initial));
  const setScoped = useCallback<ScopedSetter>((next) => setLocal(new URLSearchParams(next)), []);
  const setHost = useCallback<ScopedSetter>((next, options) => setRouter(next, options), [setRouter]);
  return embedded ? [local, setScoped] : [router, setHost];
}
