import { afterEach, describe, expect, it } from 'vitest';
import db from '../data/drugs.json';
import i18n, { LANGUAGES } from '../i18n';
import { prepLabel } from './prepLabel';

const ui = (s: string) => `«${s}»`;
afterEach(async () => { await i18n.changeLanguage('es'); });
describe('preparation labels', () => {
  it('translates only exact generic labels and keeps the bracketed detail', () => {
    expect(prepLabel('Standard', ui)).toBe('Estándar');
    expect(prepLabel('Standard (200 mL)', ui)).toBe('Estándar (200 mL)');
    expect(prepLabel('1% undiluted', ui)).toBe('1% sin diluir');
    expect(prepLabel('Fluid restriction', ui)).toBe('Restricción de volumen');
    expect(prepLabel('Unknown label', ui)).toBe('Unknown label');
  });
  it('keeps the interface copy in English', async () => {
    await i18n.changeLanguage('en');
    expect(prepLabel('Standard', ui)).toBe('«Estándar»');
    expect(prepLabel('1% undiluted', ui)).toBe('1% undiluted');
  });
  it.each(LANGUAGES.map((l) => l.code).filter((code) => code !== 'en'))('%s has every label of the calculator', async (code) => {
    await i18n.changeLanguage(code);
    for (const label of new Set(db.drugs.flatMap((drug) => drug.preparations.map((p) => p.label)))) {
      const shown = prepLabel(label, () => 'MISSING');
      expect(shown, label).not.toContain('MISSING');
      expect(shown, label).not.toMatch(/undiluted|alternative$|Fluid|Dilute\b/);
      expect(shown.match(/\d+/g), label).toEqual(label.match(/\d+/g));
    }
  });
});
