import { describe, expect, it } from 'vitest';
import { resolveFast } from './fastResolver';
import { extractByRules, type Rule } from './fastFieldRules';
import { isDetachedRemainder } from './format';
import { narrativeNumberMessage } from '../clinical-note/narrativeNumberError';
import { ClinicalApiResponseError } from '../clinical-note/api';
import { LANGUAGES } from '../i18n';

describe('FAST reads a written number whole or not at all', () => {
  it.each(['72 , 5 kg', '72, 5 kg', '72. 5 kg', "72'5 kg", '72·5 kg', '1/2 kg', '1 80 kg', '72,5 kg'])('refuses %s', text => {
    const r = resolveFast(text);
    expect(r.weightKg).toBeNull();
    expect(r.ambiguities).toContain('weight');
  });
  it.each(['noradrenalina 2 , 5 mcg/min', "noradrenalina 2'5 mcg/min", 'noradrenalina 1 000 mcg/min'])('refuses the dose in %s', text => {
    const r = resolveFast(text);
    expect(r.dose).toBeNull();
    expect(r.ambiguities).toContain('dose');
  });
  it('does not take a body-mass index as weight', () => {
    expect(resolveFast('IMC 28 kg/m2').weightKg).toBeNull();
    const both = resolveFast('IMC 28 kg/m2, peso 72 kg');
    expect(both.weightKg).toBe(72);
    expect(both.ambiguities).toEqual([]);
  });
  it('keeps plainly written data', () => {
    const r = resolveFast('72 kg, 80 años, noradrenalina 5 mcg/min');
    expect([r.weightKg, r.ageYears, r.dose]).toEqual([72, 80, { value: 5, unit: 'mcg/min' }]);
  });
  it('score rules refuse the tail but accept a list comma before a labelled number', () => {
    const labelled: Rule = { kind: 'number', key: 'x', labels: '', units: [], bare: false, pattern: String.raw`troponina\s*(\d+)` };
    expect(extractByRules([labelled], 'creatinina 1.2, troponina 3').values.x).toBe('3');
    const leading: Rule = { kind: 'number', key: 'x', labels: '', units: [], bare: false, pattern: String.raw`(\d+)\s*kg` };
    expect(extractByRules([leading], '72 , 5 kg').values.x).toBeUndefined();
  });
  it('recognises a detached tail', () => {
    expect(isDetachedRemainder('72 , 5', 5)).toBe(true);
    expect(isDetachedRemainder('años, 5', 6)).toBe(false);
  });
});

it.each(LANGUAGES)('$code explains both refusals in the interface language', ({ code }) => {
  const message = (error: string | null) => narrativeNumberMessage(new ClinicalApiResponseError(422, 'invalid clinical request', error), code);
  expect(message('NARRATIVE_WEIGHT_RANGE')).toContain('1–180 kg');
  expect(message('NARRATIVE_NUMBER_UNRESOLVED')!.length).toBeGreaterThan(40);
  expect(message('NARRATIVE_NUMBER_UNRESOLVED')).not.toContain('undefined');
  expect(message(null)).toBeNull();
  expect(narrativeNumberMessage(new Error('x'), code)).toBeNull();
});
