import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reconcile, type ReconSource } from './factReconciliation';
import { numericCells } from './numericReconciliation';
import { offeredWeight } from '../test/writtenWeight';

type Case = [string, number | null | 'refused'];
const cases = JSON.parse(readFileSync('../clinical/tests/fixtures/narrative-measurement-cases.json', 'utf8')) as Record<'weight' | 'age', Case[]>;
const read = (text: string) => reconcile([{ id: 'synthetic', docId: 'episode', order: 1, text } as ReconSource]);

// Same table as FAST and the service. Owner decision 22/12/2026: «TA 120/80, 72 kg» is read; a split weight never reaches a calculation.
describe('clinical history · a complete measurement does not swallow the weight after it', () => {
  it.each(cases.weight)('weight · %s', (text, expected) => {
    const { weight } = read(text);
    expect(offeredWeight(weight)).toBe(expected === 'refused' ? null : expected);
    if (expected === null) expect(weight.status).toBe('absent');
    if (expected === 'refused') expect(weight.needsReview).toBe(true);
  });
  it('offers «Peso 72,5 kg» as written, and uses it only once confirmed', () => {
    const source = [{ id: 'synthetic', docId: 'episode', order: 1, text: 'Peso 72,5 kg' } as ReconSource];
    const { weight } = reconcile(source);
    expect(weight).toMatchObject({ value: null, calcAllowed: false, unconfirmed: true, candidate: '72.5' });
    expect(weight.observations[0]).toMatchObject({ literal: 'Peso 72,5 kg', written: '72,5 kg' });
    const receipt = (value: string) => [{ field: 'weight' as const, value, fingerprint: weight.fingerprint, numericSourceFingerprint: weight.numericSourceFingerprint }];
    expect(reconcile(source, receipt('72.5')).weight).toMatchObject({ value: '72.5', calcAllowed: true });
    expect(reconcile(source, receipt('72')).weight.calcAllowed).toBe(false);
    expect(reconcile([{ ...source[0]!, text: 'Peso 73,5 kg' }], receipt('72.5')).weight.calcAllowed).toBe(false);
  });
  it.each(cases.age)('age · never a different figure · %s', (text, expected) => {
    const { age } = read(`Paciente: ${text}`);
    if (age.calcAllowed) expect(Number(age.value)).toBe(expected);
  });
  it.each(['Peso 78/80 kg', 'Peso 78-80 kg', 'Peso 78 vs 80 kg'])('keeps both values of an alternative as a conflict: %s', text => {
    expect(read(text).weight).toMatchObject({ status: 'conflicted', options: ['78', '80'], calcAllowed: false });
  });
  it.each(['72-5 kg', 'Peso 72/5 kg', 'Peso 72 - 5 kg', 'Peso 80-78 kg', 'Peso 7-25 kg'])('offers neither half of a badly written weight: %s', text => {
    expect(read(text).weight).toMatchObject({ status: 'conflicted', value: null, candidate: null, options: [], calcAllowed: false, needsReview: true });
  });
  it('the years that something has lasted are not the age', () => {
    expect(read('Paciente con dolor desde hace 2 años').age.status).toBe('absent');
    expect(read('Paciente con diabetes de 10 años de evolución').age.status).toBe('absent');
    expect(read('Paciente de 60 años con dolor desde hace 2 años').age).toMatchObject({ candidate: '60', options: ['60'] });
  });
  it('offers no interpretation for the tail of a split weight, and still offers it for a whole one', () => {
    const cells = (text: string) => read(text).weight.observations.flatMap(numericCells).map(cell => cell.raw);
    expect(cells('Peso 72, 5.125 kg')).toEqual([]);
    expect(cells('TA 120/80 70.125 kg')).toEqual(['70.125']);
  });
});
