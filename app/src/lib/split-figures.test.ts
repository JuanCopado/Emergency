import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reconcile } from '../clinical-note/factReconciliation';
import { identityOf } from '../clinical-note/integration/identity';
import { markUnreadable, separateMeasurements } from './closedMeasurements';
import { extractAnswer } from './fastAnswers';
import { resolveFast } from './fastResolver';

/** The shared refusals and readings are in clinical/tests/fixtures/narrative-measurement-cases.json; here, what only the app reads. */
describe('a figure written in pieces is refused whole', () => {
  it('keeps exponents and indices that belong to a unit, a count or a molecule', () => {
    for (const text of ['SC 1.8 m²', 'SpO₂ 96%', 'HCO₃⁻ 24', 'Leucocitos 12 ×10⁹/L', 'plaquetas 150 x10³/µL', '5 mcg·min⁻¹', 'NH₃', 'cm³']) expect(markUnreadable(text)).toBe(text);
    expect(markUnreadable('7½')).toBe('7\ufffd');
    expect(markUnreadable('5²')).toBe('5\ufffd');
    expect(markUnreadable('1\u200b0')).toBe('1\ufffd0');
  });
  it('changes neither the length of the text nor its other characters', () => {
    for (const text of ['Peso 72 coma 5 kg', 'FC 90;72 kg', 'isoprenalina 5 × 10 mcg/min', '7½ años', '5\u2060mcg']) {
      const read = separateMeasurements(text);
      expect(read).toHaveLength(text.length);
      [...read].forEach((mark, at) => { if (!/[\ufffd;. ]/.test(mark)) expect(mark).toBe(text[at]); });
    }
  });
  it.each<[string, { value: number; unit: string } | null]>([
    ['noradrenalina 4 mg en 250 mL a 0.1 mcg/kg/min', { value: 0.1, unit: 'mcg/kg/min' }],
    ['noradrenalina a 0.1 mcg/kg/min', { value: 0.1, unit: 'mcg/kg/min' }],
    ['nicardipino 50 mg a 5 mg/h', null], ['nicardipino de 5 a 15 mg/h', null], ['nicardipino a 5 mg/h', { value: 5, unit: 'mg/h' }],
    ['nicardipino de 500 mcg/h a 5 mg/h', null], ['vasopresina a 0.03 U/min', { value: 0.03, unit: 'units/min' }], ['vasopresina 0.01 a 0.03 U/min', null],
    ['noradrenalina 0½ mcg/kg/min', null], ['noradrenalina 0 coma 1 mcg/kg/min', null], ['noradrenalina 0;1 mcg/kg/min', null], ['noradrenalina 0.1 → 0.2 mcg/kg/min', null],
  ])('FAST dose · %s', (text, dose) => {
    const read = resolveFast(text);
    expect(read.dose).toEqual(dose);
    expect(read.ambiguities.includes('dose')).toBe(dose === null);
  });
  it.each(['17½', '40 coma 5', '40;5', '40±5', '4\u200b0'])('no age of the note is taken from «%s años»', written => {
    expect(identityOf(`Varón de ${written} años`).age ?? null).toBeNull();
    expect(resolveFast(`Varón de ${written} años`)).toMatchObject({ ageYears: null, ambiguities: ['age'] });
  });
  it('the history shows the refused weight as it was written, never the internal mark', () => {
    for (const [text, shown] of [['Peso 72½ kg.', '72½ kg'], ['Peso 72 coma 5 kg.', '72 coma 5 kg'], ['Peso 72;5 kg.', '72;5 kg'], ['Peso 72 con 5 kg.', '72 con 5 kg'], ['Peso 72 virgule 5 kg.', '72 virgule 5 kg']] as const) {
      const weight = reconcile([{ id: 'a', docId: 'd', order: 1, text }]).weight;
      expect(weight).toMatchObject({ status: 'conflicted', value: null, candidate: null, needsReview: true, calcAllowed: false });
      expect(JSON.stringify(weight)).not.toContain('\ufffd');
      expect(weight.observations[0]!.written).toBe(shown);
    }
  });
  it.each(['Peso ,5 kg.', 'Peso 7O,5 kg.', 'Peso 72 kg o 80.'])('the history offers no weight in «%s»', text => {
    expect(reconcile([{ id: 'a', docId: 'd', order: 1, text }]).weight).toMatchObject({ status: 'conflicted', value: null, candidate: null, calcAllowed: false });
  });
  it.each(['noradrenalina 0.05 gammas a 0.5 mcg/kg/min', 'noradrenalina 0.05 microg/kg/min a 0.5 mcg/kg/min', 'noradrenalina 0.1 mcg/kg/min o 0.2', 'noradrenalina 0 komma 1 mcg/kg/min'])('FAST refuses the range or split dose «%s»', text => {
    expect(resolveFast(text)).toMatchObject({ dose: null, ambiguities: ['dose'] });
  });
  it('a rate written for another drug is never the one of isoprenaline', () => {
    const table = JSON.parse(readFileSync('../clinical/tests/fixtures/other-drug-rate-cases.json', 'utf8')) as Record<'drugs' | 'rates' | 'phrases' | 'after', string[]>;
    const texts = table.drugs.flatMap(drug => [...table.phrases.flatMap(phrase => table.rates.map(rate => phrase.replace('{d}', drug).replace('{n}', rate))), ...table.after.map(phrase => phrase.replace('{d}', drug))]);
    expect(texts.filter(text => { const read = resolveFast(text); return read.dose?.unit === 'mcg/min' && !/noradrenalina/.test(text) && !read.ambiguities.includes('dose'); })).toEqual([]);
  }, 60_000);
  it('a score reads its counts as before and refuses a split figure', () => {
    expect(extractAnswer({ kind: 'score', id: 'sofa' }, 'SOFA: plaquetas 150 x10^9/L, Glasgow 14').values).toEqual({ platelets_10e3_uL: '150', gcs: '14' });
    const rate = extractAnswer({ kind: 'score', id: 'curb65' }, 'CURB-65 72 años, confusión, urea 8 mmol/L, FR 32½, TA 85/60');
    expect(rate.values.respiratory_rate).toBeUndefined();
    expect(rate.values.age).toBe('72');
  });
});
