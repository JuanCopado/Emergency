import { describe, expect, it } from 'vitest';

const files = import.meta.glob('../clinical-note/*.locales.json', { eager: true, import: 'default' }) as Record<string, Record<string, Record<string, unknown>>>;
const placeholders = (value: string) => [...value.matchAll(/\{\{\s*(\w+)\s*\}\}|%[sd]/g)].map(match => match[0].replace(/\s/g, '')).sort();

describe('clinical note locales stay coherent in the four languages', () => {
  it('finds the locale files', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(6);
  });
  for (const [path, locales] of Object.entries(files)) {
    const name = path.split('/').pop();
    it(`${name}: same keys, no empty text and the same placeholders in es, en, pt and zh`, () => {
      // integrationCopy.locales.json covers all 14 interface languages (ten are machine drafts); integrationCopy.test.ts checks them in full.
      const expected = name === 'integrationCopy.locales.json' ? ['ar', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'pt', 'ru', 'tr', 'zh'] : ['en', 'es', 'pt', 'zh'];
      expect(Object.keys(locales).sort()).toEqual(expected);
      const reference = locales.es as Record<string, unknown>;
      for (const language of ['en', 'pt', 'zh']) {
        const other = locales[language] as Record<string, unknown>;
        expect(Object.keys(other).sort(), `${name} ${language}`).toEqual(Object.keys(reference).sort());
      }
      for (const [language, copy] of Object.entries(locales)) {
        for (const [key, value] of Object.entries(copy)) {
          if (typeof value !== 'string') continue;
          expect(value.trim().length, `${name} ${language}.${key}`).toBeGreaterThan(0);
          const expected = reference[key];
          if (typeof expected === 'string') expect(placeholders(value), `${name} ${language}.${key}`).toEqual(placeholders(expected));
        }
      }
    });
  }
});
