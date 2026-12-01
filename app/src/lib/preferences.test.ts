import { beforeEach, describe, expect, it } from 'vitest';
import { FAVORITES_KEY, MAX_FAVORITES, readFavorites, sanitizeFavorites, toggleFavorite, writeFavorites } from './favorites';
import { MAX_PREFERENCES_BYTES, PREFERENCES_SCHEMA, exportPreferences, importPreferences } from './preferences';

describe('favourites', () => {
  beforeEach(() => localStorage.clear());

  it('keeps only valid, distinct entries and never more than the limit', () => {
    const noisy = [
      { kind: 'route', id: '/calculator' }, { kind: 'route', id: '/calculator' }, { kind: 'route', id: 'https://evil.example' },
      { kind: 'drug', id: 'noradrenaline' }, { kind: 'drug', id: '../x' }, { kind: 'drug', id: 'ok', extra: 1 }, 'text', null,
    ];
    expect(sanitizeFavorites(noisy)).toEqual([{ kind: 'route', id: '/calculator' }, { kind: 'drug', id: 'noradrenaline' }]);
    const many = Array.from({ length: 20 }, (_, i) => ({ kind: 'drug', id: `drug-${i}` }));
    expect(sanitizeFavorites(many)).toHaveLength(MAX_FAVORITES);
  });

  it('toggles, refuses to drop silently when full, and survives corrupt storage', () => {
    expect(toggleFavorite({ kind: 'route', id: '/scores' }).list).toEqual([{ kind: 'route', id: '/scores' }]);
    expect(toggleFavorite({ kind: 'route', id: '/scores' }).list).toEqual([]);
    for (let i = 0; i < MAX_FAVORITES; i++) toggleFavorite({ kind: 'drug', id: `d-${i}` });
    const refused = toggleFavorite({ kind: 'drug', id: 'one-more' });
    expect(refused.full).toBe(true);
    expect(refused.list).toHaveLength(MAX_FAVORITES);
    localStorage.setItem(FAVORITES_KEY, '{not json');
    expect(readFavorites()).toEqual([]);
  });
});

describe('preferences file', () => {
  beforeEach(() => localStorage.clear());

  it('moves display preferences and favourites between origins and nothing else', () => {
    localStorage.setItem('emergency.theme', 'dark');
    localStorage.setItem('emergency.micro', 'µg');
    localStorage.setItem('emergency.lang', 'pt');
    localStorage.setItem('emergency.patient-note', 'must never travel');
    writeFavorites([{ kind: 'route', id: '/fast' }, { kind: 'drug', id: 'adrenaline' }]);
    const file = exportPreferences();
    const text = JSON.stringify(file);
    expect(text).not.toContain('patient');
    expect(Object.keys(file).sort()).toEqual(['favorites', 'lang', 'micro', 'schema', 'theme']);

    localStorage.clear();
    const result = importPreferences(text);
    expect(result).toEqual({ ok: true, applied: ['theme', 'micro', 'lang', 'favorites'] });
    expect(localStorage.getItem('emergency.theme')).toBe('dark');
    expect(localStorage.getItem('emergency.micro')).toBe('µg');
    expect(localStorage.getItem('emergency.lang')).toBe('pt');
    expect(readFavorites()).toHaveLength(2);
  });

  it('rejects other schemas and oversized or malformed files and ignores invalid fields', () => {
    expect(importPreferences('nope')).toEqual({ ok: false, reason: 'invalid-file' });
    expect(importPreferences('[]')).toEqual({ ok: false, reason: 'invalid-file' });
    expect(importPreferences(JSON.stringify({ schema: 'other' }))).toEqual({ ok: false, reason: 'unsupported-schema' });
    expect(importPreferences('x'.repeat(MAX_PREFERENCES_BYTES + 1))).toEqual({ ok: false, reason: 'too-large' });
    const result = importPreferences(JSON.stringify({ schema: PREFERENCES_SCHEMA, theme: 'neon', micro: 'x', lang: 'xx', referenceContext: { version: 9 }, favorites: [{ kind: 'route', id: '/nope' }], injected: 'x' }));
    expect(result).toEqual({ ok: true, applied: [] });
    expect(localStorage.length).toBe(0);
  });
});
