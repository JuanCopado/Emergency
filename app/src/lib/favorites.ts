/**
 * Favourites and quick access: a short list of tools and drug sheets the clinician pins on this device.
 * It stores only an identifier (never patient data, text or results), is validated on every read and
 * can be moved between installer versions through the preferences file (see preferences.ts).
 */
import { useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from './storage';

export const FAVORITES_KEY = 'emergency.favorites.v1';
export const MAX_FAVORITES = 8;
/** Tools that exist as fixed routes. Anything else is rejected, so a tampered value cannot point elsewhere. */
export const FAVORITE_ROUTES = ['/fast', '/clinical-note', '/calculator', '/scores', '/drugs', '/acute-medications', '/blood-gas', '/procedures', '/guides', '/pediatrics', '/corticosteroids', '/insulin-uci'] as const;
export type Favorite = { kind: 'route'; id: (typeof FAVORITE_ROUTES)[number] } | { kind: 'drug'; id: string };

const DRUG_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export function isFavorite(value: unknown): value is Favorite {
  if (typeof value !== 'object' || value === null) return false;
  const { kind, id, ...rest } = value as Record<string, unknown>;
  if (Object.keys(rest).length > 0 || typeof id !== 'string') return false;
  if (kind === 'route') return (FAVORITE_ROUTES as readonly string[]).includes(id);
  return kind === 'drug' && DRUG_ID.test(id);
}

/** Keeps valid, distinct entries in order, up to the limit. */
export function sanitizeFavorites(value: unknown): Favorite[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: Favorite[] = [];
  for (const item of value) {
    if (!isFavorite(item)) continue;
    const key = `${item.kind}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: item.kind, id: item.id } as Favorite);
    if (out.length === MAX_FAVORITES) break;
  }
  return out;
}

export function readFavorites(): Favorite[] {
  const raw = readStorage(FAVORITES_KEY);
  if (raw === null) return [];
  try { return sanitizeFavorites(JSON.parse(raw)); } catch { return []; }
}

const listeners = new Set<() => void>();
let snapshot: { raw: string | null; list: Favorite[] } = { raw: null, list: [] };

function currentSnapshot(): Favorite[] {
  const raw = readStorage(FAVORITES_KEY);
  if (raw !== snapshot.raw) snapshot = { raw, list: readFavorites() };
  return snapshot.list;
}

export function writeFavorites(list: Favorite[]): Favorite[] {
  const clean = sanitizeFavorites(list);
  writeStorage(FAVORITES_KEY, JSON.stringify(clean));
  listeners.forEach(listener => listener());
  return clean;
}

export function sameFavorite(a: Favorite, b: Favorite): boolean { return a.kind === b.kind && a.id === b.id; }

/** Adds or removes a favourite. A full list does not drop anything silently: the add is refused (`full`). */
export function toggleFavorite(favorite: Favorite): { list: Favorite[]; full: boolean } {
  const list = readFavorites();
  if (list.some(item => sameFavorite(item, favorite))) return { list: writeFavorites(list.filter(item => !sameFavorite(item, favorite))), full: false };
  if (list.length >= MAX_FAVORITES) return { list, full: true };
  return { list: writeFavorites([...list, favorite]), full: false };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === FAVORITES_KEY) listener(); };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage); };
}

export function useFavorites(): Favorite[] {
  return useSyncExternalStore(subscribe, currentSnapshot, () => []);
}
