import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Visual pilot (UX-PAR-20261213-01): presentation only. The pilot restyles the routes listed here through the
 * `data-ux="pilot"` attribute on the application shell; every other route keeps the current appearance untouched.
 * `?ux=classic` shows the previous appearance for comparison during this browser session; `?ux=pilot` restores it.
 * No clinical state, route, control or text depends on this flag.
 */
export const UX_PILOT_ROUTES: readonly string[] = ['/', '/clinical-note'];
const KEY = 'emergency.uxPilot';

function readChoice(search: string): 'classic' | 'pilot' {
  const requested = new URLSearchParams(search).get('ux');
  try {
    if (requested === 'classic' || requested === 'pilot') window.sessionStorage.setItem(KEY, requested);
    return window.sessionStorage.getItem(KEY) === 'classic' ? 'classic' : 'pilot';
  } catch {
    return requested === 'classic' ? 'classic' : 'pilot';
  }
}

/** True when the current route belongs to the visual pilot and the comparison switch is not set to classic. */
export function useUxPilot(): boolean {
  const { pathname, search } = useLocation();
  const [choice, setChoice] = useState(() => readChoice(search));
  useEffect(() => { setChoice(readChoice(search)); }, [search]);
  return choice === 'pilot' && UX_PILOT_ROUTES.includes(pathname);
}
