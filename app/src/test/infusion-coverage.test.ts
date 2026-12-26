import { beforeAll, describe, expect, it } from 'vitest';
import db from '../data/drugs.json';
import translations from '../i18n/infusionReferences.json';
import { LANGUAGES } from '../i18n';
import noticeCopy from '../clinical-guides/guideLanguageCopy.json';
import { doseSignature, infusionDraftLanguages, infusionText, loadInfusionDraft } from '../i18n/infusionTexts';

const drafts = import.meta.glob<{ review: string; date: string; texts: Record<string, string> }>('../i18n/infusionTexts/*.json', { eager: true, import: 'default' });
const textsOf = (d: (typeof db.drugs)[number]): string[] => {
  const m = db.modules[d.moduleId as keyof typeof db.modules];
  const y = d.dosing;
  return [...m.rules, m.evidence.primarySource, m.evidence.note, ...d.cautions, ...d.contraindications, d.contraindicationsNote, d.position, y.start?.text, y.max?.text, y.range?.text, y.titration?.text, y.loading?.text, y.loading?.volumeNote, y.weaning, y.organAdjustment, ...(y.alternativeDosing ?? []), ...d.preparations.flatMap((p) => [p.note, p.diluent]), ...[...d.workedExamples, ...d.bolusExamples].map((e) => e.text)]
    .filter((text): text is string => typeof text === 'string' && text !== '');
};
const all = [...new Set(db.drugs.flatMap(textsOf))];
const languages = LANGUAGES.map((l) => l.code).filter((code) => code !== 'en');

for (const d of db.drugs) it('has ES and PT source matches for ' + d.id, () => {
  for (const text of textsOf(d)) {
    const pair = translations[text as keyof typeof translations];
    expect(pair, text).toHaveLength(2);
    for (const translated of pair) expect(translated.trim(), text).not.toBe('');
  }
});

describe('calculator texts in every active language', () => {
  beforeAll(async () => { await Promise.all(languages.map(loadInfusionDraft)); });

  it('every active language of the registry has a draft, and no other', () => {
    expect(infusionDraftLanguages()).toEqual([...languages].sort());
  });

  it('every active language has its own coverage notices, so none falls back to the English ones', () => {
    expect(Object.keys(noticeCopy)).toEqual(expect.arrayContaining(LANGUAGES.map((l) => l.code)));
  });

  it.each(languages)('%s: every text has a draft with the same numbers, units and order', (code) => {
    const problems = all.filter((text) => infusionText(text, code).state !== 'draft')
      .map((text) => ({ text, state: infusionText(text, code).state, source: doseSignature(text, 'en') }));
    expect(problems).toEqual([]);
  });

  it.each(languages)('%s: keeps module references and is not the English text', (code) => {
    for (const text of all) {
      const result = infusionText(text, code);
      if (result.state !== 'draft') throw new Error(text);
      if (/[a-z]{4}/.test(text.replace(/micrograms?|units?|bolus/g, ''))) expect(result.text, text).not.toBe(text);
      if (!['es', 'pt'].includes(code)) expect(result.text.match(/`[^`]+`/g), text).toEqual(text.match(/`[^`]+`/g));
    }
  });

  it('draft files are labelled as unreviewed and hold no text that the calculator no longer uses', () => {
    expect(Object.keys(drafts)).toHaveLength(languages.length - 2);
    for (const [path, file] of Object.entries(drafts)) {
      expect(file.review, path).toBe('machine_draft_unreviewed');
      expect(file.date, path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Object.keys(file.texts).sort(), path).toEqual([...all].sort());
    }
    expect(Object.keys(translations).sort()).toEqual([...all].sort());
  });

  it('thousands carry no separator in any language, English included: not 1.600, 1,600 nor 1 600 for 1600', () => {
    // A point or a comma can be read as a decimal; a space can break the figure across two lines.
    const every = [...all, ...Object.values(drafts).flatMap((file) => Object.values(file.texts)), ...Object.values(translations).flat()];
    expect(every.length).toBeGreaterThan(all.length * 13);
    for (const text of every) expect(text.replace(/doi:\S+/g, '')).not.toMatch(/(?<![\d.,])[1-9]\d{0,2}(?:[.,\u00a0\u202f\u2009 ]\d{3})+(?!\d)/);
  });
});

describe('dose signature', () => {
  const source = 'Maximum 80 ng/kg/min in the first 3 hours then 40 ng/kg/min.';
  const same = (text: string, translation: string) => doseSignature(text, 'en') === doseSignature(translation, 'draft');
  it('accepts decimal commas, spaced thousands and translated unit words', () => {
    expect(same('4,200 micrograms/h = 4.2 mg/h', '4 200 µg/h = 4,2 mg/h')).toBe(true);
    expect(same('0.03 units/min every 10-15 minutes', '0,03 Einheiten/min alle 10–15 min')).toBe(true);
    expect(same('0.03 units/min', '0.03 単位/min')).toBe(true);
    expect(same('Glucose 5%', 'Glukoz %5')).toBe(true);
    expect(same('RASS -2 to +1', 'RASS −2 a +1')).toBe(true);
  });
  it.each([
    ['another value', 'Máximo 80 ng/kg/min las primeras 3 h y después 60 ng/kg/min.'],
    ['values swapped', 'Máximo 40 ng/kg/min las primeras 3 h y después 80 ng/kg/min.'],
    ['another unit', 'Máximo 80 µg/kg/min las primeras 3 h y después 40 ng/kg/min.'],
    ['a missing value', 'Máximo 80 ng/kg/min y después 40 ng/kg/min.'],
    ['minutes for hours', 'Máximo 80 ng/kg/min los primeros 3 min y después 40 ng/kg/min.'],
    ['a shifted decimal', 'Máximo 8,0 ng/kg/min las primeras 3 h y después 40 ng/kg/min.'],
  ])('rejects %s', (_, translation) => { expect(same(source, translation)).toBe(false); });
  it('rejects a lost minus sign and a thousand read as a decimal', () => {
    expect(same('RASS 0 to -3', 'RASS 0 a 3')).toBe(false);
    expect(same('1,600 micrograms/mL', '1,600 µg/mL')).toBe(false);
  });
  it.each([
    ['a reversed comparison', 'CrCl < 30 mL/min', 'CrCl > 30 mL/min'],
    ['a reversed arrow', '50 -> 0.43', '50 ← 0,43'],
    ['a dose added in native digits', 'Monitor for 3 days', 'Monitor for 3 days (٥٠ mg)'],
    ['a number without its leading zero', '5 mg', '.5 mg'],
    ['an added number without its leading zero', '5 mg', '5 mg (.5 mg)'],
    ['a dose hidden after doi:', 'Monitor', 'Monitor doi: 50 mg'],
    ['mcg turned into another word', '40 micrograms/mL', '40 días'],
  ])('rejects %s', (_, text, translation) => { expect(same(text, translation)).toBe(false); });
  it('reads mcg and double spaces as the same unit', () => {
    expect(same('40 micrograms/mL', '40  mcg/mL')).toBe(true);
    expect(same('50 -> 0.43', '50 → 0,43')).toBe(true);
  });
});
