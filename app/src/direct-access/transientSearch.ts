import { coveredLang, type CoveredLang } from './copy';

/**
 * Transient, in-memory store for the direct-access search (PR227 · C22). The free-text query and an explicit language
 * choice never go into the URL, browser history state, localStorage or sessionStorage: history entries only carry an
 * opaque random token. The store lives in this page's memory, so a reload, a new tab or closing the app forgets it.
 */
export type Choice = { locale: string; lang: CoveredLang };
export type TransientSearch = { query: string; choice: Choice | null };

const MAX_ENTRIES = 20;
const MAX_QUERY = 200;
const store = new Map<string, TransientSearch>();

/** Opaque random token (Web Crypto, available in insecure contexts too); it carries no search content. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `da-${Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function readToken(state: unknown): string | null {
  const value = (state as { directAccessToken?: unknown } | null)?.directAccessToken;
  return typeof value === 'string' && store.has(value) ? value : null;
}

export function recall(token: string | null): TransientSearch | null {
  return token ? store.get(token) ?? null : null;
}

export function remember(token: string, search: TransientSearch): void {
  const lang = search.choice ? coveredLang(search.choice.lang) : null;
  store.delete(token);
  store.set(token, { query: search.query.slice(0, MAX_QUERY), choice: search.choice && lang ? { locale: search.choice.locale, lang } : null });
  while (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
}

/** Test helper: simulates a reload (memory cleared). */
export function forgetAll(): void { store.clear(); }
