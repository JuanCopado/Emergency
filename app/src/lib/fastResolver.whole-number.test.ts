import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveFast } from './fastResolver';
import { extractByRules, type Rule } from './fastFieldRules';
import { isDetachedRemainder } from './format';
import { separateMeasurements, separateMeasurementsInPlace } from './closedMeasurements';
import { narrativeNumberMessage } from '../clinical-note/narrativeNumberError';
import { ClinicalApiResponseError } from '../clinical-note/api';
import { LANGUAGES } from '../i18n';
import { offeredFastWeight } from '../test/writtenWeight';

describe('FAST reads a written number whole or not at all', () => {
  it.each(['72 , 5 kg', '72, 5 kg', '72. 5 kg', "72'5 kg", '72·5 kg', '1/2 kg', '1 80 kg', '72,5 kg'])('refuses %s', text => {
    const r = resolveFast(text);
    expect(offeredFastWeight(r)).toBeNull();
    expect(r.weightOptions).toEqual([]);
    expect(r.ambiguities).toContain('weight');
  });
  it.each(['noradrenalina 2 , 5 mcg/min', "noradrenalina 2'5 mcg/min", 'noradrenalina 1 000 mcg/min'])('refuses the dose in %s', text => {
    const r = resolveFast(text);
    expect(r.dose).toBeNull();
    expect(r.ambiguities).toContain('dose');
  });
  it('does not take a body-mass index as weight', () => {
    expect(offeredFastWeight(resolveFast('IMC 28 kg/m2'))).toBeNull();
    const both = resolveFast('IMC 28 kg/m2, peso 72 kg');
    expect(offeredFastWeight(both)).toBe(72);
    expect(both.ambiguities).toEqual([]);
  });
  it('keeps plainly written data', () => {
    const r = resolveFast('72 kg, 80 años, noradrenalina 5 mcg/min');
    expect([offeredFastWeight(r), r.ageYears, r.dose]).toEqual([72, 80, { value: 5, unit: 'mcg/min' }]);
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

type Case = [string, number | null | 'refused'];
const cases = JSON.parse(readFileSync('../clinical/tests/fixtures/narrative-measurement-cases.json', 'utf8')) as Record<'weight' | 'age' | 'dose', Case[]>;

describe('a complete measurement does not swallow the number after it (shared with the service)', () => {
  it.each(cases.weight)('weight · %s', (text, expected) => {
    const r = resolveFast(text);
    expect(offeredFastWeight(r)).toBe(expected === 'refused' ? null : expected);
    if (typeof expected === 'number') expect(resolveFast(text, r.weightOptions[0]).weightKg).toBe(expected);
    expect(r.ambiguities.includes('weight')).toBe(expected === 'refused');
  });
  it.each(cases.age)('age · %s', (text, expected) => {
    const r = resolveFast(text);
    expect(r.ageYears).toBe(expected === 'refused' ? null : expected);
    expect(r.ambiguities.includes('age')).toBe(expected === 'refused');
  });
  it.each(cases.age)('score age · %s', (text, expected) => {
    const extracted=extractByRules([{kind:'age',key:'age'}],text);
    expect(extracted.values.age).toBe(expected==='refused'?undefined:String(expected));
    expect(extracted.ambiguities.some(entry=>entry.field==='age')).toBe(expected==='refused');
  });
  it.each(cases.dose)('dose · %s', (text, expected) => {
    const r = resolveFast(text);
    expect(r.dose).toEqual(typeof expected === 'number' ? { value: expected, unit: 'mcg/min' } : null);
    expect(r.ambiguities.includes('dose')).toBe(expected === 'refused');
  });
  it('compares the written weight exactly with its limit', () => {
    expect(resolveFast('180 kg')).toMatchObject({ weightOptions: ['180'], weightOutOfRange: false });
    expect(resolveFast('180.0000000000000001 kg')).toMatchObject({ weightOptions: [], weightOutOfRange: true });
  });
  it.each([
    ['Peso 72 o 80 kg', ['72', '80']], ['Weight 72 or 80 kg', ['72', '80']], ['Peso 72, o quizás 80 kg', ['72', '80']], ['Peso 70 o 75 u 80 kg', ['70', '75', '80']],
  ] as const)('offers every figure that shares one unit, each with its sentence, and uses only the confirmed one: %s', (text, options) => {
    const r = resolveFast(text);
    expect(r).toMatchObject({ weightKg: null, weightOptions: options, weightOutOfRange: false });
    for (const value of options) {
      expect(r.weightQuotes[value]).toBe(text);
      expect(resolveFast(text, value)).toMatchObject({ weightKg: Number(value), ambiguities: [] });
    }
  });
  it.each(['Peso 1000 kg', 'Weight 1000 kg', 'Peso 0.5 kg y 80 kg', 'Peso 72 kg y 200 kg', 'Peso 200 kg, peso 72 kg', 'Peso 72 o 200 kg'])('says that a figure is out of range, also beside another one: %s', text => {
    const r = resolveFast(text);
    expect(r).toMatchObject({ weightKg: null, weightOutOfRange: true });
    expect(r.weightOptions.every(value => Number(value) >= 1 && Number(value) <= 180)).toBe(true);
    expect(r.ambiguities).toContain('weight');
  });
  it('a change of weight out of range is not a weight out of range', () => {
    expect(resolveFast('Ha perdido 0.5 kg. Peso 72 kg')).toMatchObject({ weightOptions: ['72'], weightOutOfRange: false, ambiguities: [] });
  });
  it('reads Chinese text without spaces', () => {
    expect(offeredFastWeight(resolveFast('血压120/80，72公斤'))).toBe(72);
  });
  it('score fields read the weight and the age too', () => {
    const weight: Rule = { kind: 'number', key: 'w', labels: '', units: [], bare: false, pattern: String.raw`(?<![\p{L}\p{N}])(\d+)\s*kg` };
    expect(extractByRules([weight], 'TA 120/80, 72 kg').values.w).toBe('72');
    expect(extractByRules([{ kind: 'age', key: 'a' } as Rule], 'TA 120/80, 80 años').values.a).toBe('80');
  });
  it('keeps length and digits, also over accented text', () => {
    for (const [text] of cases.weight) {
      const folded = separateMeasurementsInPlace(text);
      expect(folded).toHaveLength(text.length);
      expect(folded.replace(/\D/g, '')).toBe(text.replace(/\D/g, ''));
    }
    expect(separateMeasurements('ta 120/80, 72 kg')).toBe('ta 120/80; 72 kg');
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
