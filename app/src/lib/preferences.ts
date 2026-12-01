/**
 * Preferences file: lets the clinician carry device preferences to another installer version. Each installed
 * version has its own browser origin, so storage does not follow it; this file does, by the user's own action.
 * It contains only display preferences, the reference context metadata and the favourites list: no patient data,
 * no episode, no text. Import validates every field and ignores anything unknown.
 */
import { contextSchema, contextStorageKey } from '../context/reference-context';
import { LANG_STORAGE_KEY, isLang } from '../i18n';
import { FAVORITES_KEY, sanitizeFavorites, writeFavorites } from './favorites';
import { readStorage, writeStorage } from './storage';

export const PREFERENCES_SCHEMA = 'emergency.preferences.v1';
const THEME_KEY = 'emergency.theme';
const MICRO_KEY = 'emergency.micro';

export type PreferencesFile = {
  schema: typeof PREFERENCES_SCHEMA;
  theme?: 'system' | 'light' | 'dark';
  micro?: 'mcg' | 'µg';
  lang?: string;
  referenceContext?: unknown;
  favorites?: unknown[];
};

function parse(raw: string | null): unknown { if (raw === null) return undefined; try { return JSON.parse(raw); } catch { return undefined; } }

export function exportPreferences(): PreferencesFile {
  const out: PreferencesFile = { schema: PREFERENCES_SCHEMA };
  const theme = readStorage(THEME_KEY);
  if (theme === 'system' || theme === 'light' || theme === 'dark') out.theme = theme;
  const micro = readStorage(MICRO_KEY);
  if (micro === 'mcg' || micro === 'µg') out.micro = micro;
  const lang = readStorage(LANG_STORAGE_KEY);
  if (lang !== null && isLang(lang)) out.lang = lang;
  const context = contextSchema.safeParse(parse(readStorage(contextStorageKey)));
  if (context.success) out.referenceContext = context.data;
  const favorites = sanitizeFavorites(parse(readStorage(FAVORITES_KEY)));
  if (favorites.length > 0) out.favorites = favorites;
  return out;
}

export type ImportResult = { ok: true; applied: string[] } | { ok: false; reason: 'invalid-file' | 'unsupported-schema' | 'too-large' };

/** Maximum file size accepted (the real file is under 2 KB). */
export const MAX_PREFERENCES_BYTES = 16 * 1024;

export function importPreferences(text: string): ImportResult {
  if (text.length > MAX_PREFERENCES_BYTES) return { ok: false, reason: 'too-large' };
  const data = parse(text);
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { ok: false, reason: 'invalid-file' };
  const file = data as Record<string, unknown>;
  if (file.schema !== PREFERENCES_SCHEMA) return { ok: false, reason: 'unsupported-schema' };
  const applied: string[] = [];
  if (file.theme === 'system' || file.theme === 'light' || file.theme === 'dark') { writeStorage(THEME_KEY, file.theme); applied.push('theme'); }
  if (file.micro === 'mcg' || file.micro === 'µg') { writeStorage(MICRO_KEY, file.micro); applied.push('micro'); }
  if (typeof file.lang === 'string' && isLang(file.lang)) { writeStorage(LANG_STORAGE_KEY, file.lang); applied.push('lang'); }
  const context = contextSchema.safeParse(file.referenceContext);
  if (context.success) { writeStorage(contextStorageKey, JSON.stringify(context.data)); applied.push('referenceContext'); }
  const favorites = sanitizeFavorites(file.favorites);
  if (favorites.length > 0) { writeFavorites(favorites); applied.push('favorites'); }
  return { ok: true, applied };
}
