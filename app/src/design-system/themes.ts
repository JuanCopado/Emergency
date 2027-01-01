import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Design system · theme registry and selection (presentation only).
 *
 * A theme is a set of token values (./themes/<id>.css). The clinical engine, data, state, routes, texts and controls
 * are the same under every theme; nothing outside the presentation layer reads the active theme.
 *  - `classic`: the original appearance. Unmanaged: no attribute is set and no rule of the design system applies.
 *  - managed themes: <html data-ds="<id>"> activates the token values and the shared recipes.
 * Selection (evaluation): the selector in Settings, or `?ux=<id>` in the URL; kept for the browser session only.
 * To add a theme see ./README.md.
 */
export interface ThemeDef {
  readonly id: string;
  /** false only for `classic` */
  readonly managed: boolean;
  /** Optional cover composition for Home (see ./compositions/HomeCover.tsx) */
  readonly homeCover?: 'pulso';
}

export const THEMES = [
  { id: 'classic', managed: false },
  { id: 'minimal', managed: true },
  { id: 'dense', managed: true },
  { id: 'pulso', managed: true, homeCover: 'pulso' },
] as const satisfies readonly ThemeDef[];

export type ThemeId = (typeof THEMES)[number]['id'];
/** No definitive aesthetic has been chosen: the default stays on the original appearance. */
export const DEFAULT_THEME: ThemeId = 'classic';
export const THEME_STORAGE_KEY = 'emergency.dsTheme';
/** Earlier links of the pilot used `?ux=pilot` for Clinical Minimal. */
const ALIASES: Readonly<Record<string, ThemeId>> = { pilot: 'minimal' };

export function resolveThemeId(value: string | null | undefined): ThemeId | null {
  if (!value) return null;
  const id = ALIASES[value] ?? value;
  return THEMES.some((theme) => theme.id === id) ? (id as ThemeId) : null;
}

const listeners = new Set<() => void>();
/** `?ux=<id>` on the URL the page was opened with is applied before the first paint. */
let memory: ThemeId | null = typeof window === 'undefined' ? null : resolveThemeId(new URLSearchParams(window.location.search).get('ux'));
if (memory) {
  try { window.sessionStorage.setItem(THEME_STORAGE_KEY, memory); } catch { /* kept in memory */ }
}

function readStored(): ThemeId {
  try {
    return resolveThemeId(window.sessionStorage.getItem(THEME_STORAGE_KEY)) ?? memory ?? DEFAULT_THEME;
  } catch {
    return memory ?? DEFAULT_THEME;
  }
}

export function setTheme(id: ThemeId): void {
  memory = id;
  try {
    window.sessionStorage.setItem(THEME_STORAGE_KEY, id);
  } catch { /* storage unavailable: the choice lives in memory for this page */ }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

/** Active theme. Re-renders when the selection changes. */
export function useTheme(): ThemeDef & { id: ThemeId } {
  const id = useSyncExternalStore(subscribe, readStored, () => DEFAULT_THEME);
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

/** Mounted once by the application shell: applies `?ux=<id>` and reflects the active theme on <html data-ds>. */
export function useApplyTheme(): ThemeDef & { id: ThemeId } {
  const { search } = useLocation();
  const theme = useTheme();
  useEffect(() => {
    const requested = resolveThemeId(new URLSearchParams(search).get('ux'));
    if (requested && requested !== readStored()) setTheme(requested);
  }, [search]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme.managed) root.dataset.ds = theme.id;
    else delete root.dataset.ds;
    return () => { delete root.dataset.ds; };
  }, [theme]);
  return theme;
}
