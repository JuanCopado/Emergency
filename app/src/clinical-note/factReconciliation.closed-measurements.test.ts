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
  it.each(cases.age)('age · never a different figure · %s', (text, expected) => {
    const { age } = read(`Paciente: ${text}`);
    if (age.calcAllowed) expect(Number(age.value)).toBe(expected);
  });
  it.each(['Peso 78/80 kg', 'Peso 78-80 kg', 'Peso 78 vs 80 kg'])('keeps both values of an alternative as a conflict: %s', text => {
    expect(read(text).weight).toMatchObject({ status: 'conflicted', options: ['78', '80'], calcAllowed: false });
  });
  it('offers no interpretation for the tail of a split weight, and still offers it for a whole one', () => {
    const cells = (text: string) => read(text).weight.observations.flatMap(numericCells).map(cell => cell.raw);
    expect(cells('Peso 72, 5.125 kg')).toEqual([]);
    expect(cells('TA 120/80 70.125 kg')).toEqual(['70.125']);
  });
});
