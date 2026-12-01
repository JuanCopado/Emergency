import { describe, expect, it } from 'vitest';
import { CASES } from './__fixtures__/corpus';
import { evaluateCase, type CaseResult } from './evaluate';

const results: CaseResult[] = CASES.map(evaluateCase);
const sum = (pick: (result: CaseResult) => number, subset: CaseResult[] = results) => subset.reduce((total, result) => total + pick(result), 0);

/**
 * Evaluation on SYNTHETIC documents with author-written gold. It guards against regressions and measures the
 * contract (literal extraction, exact figures, traceability); it does NOT estimate performance on real records.
 */
describe('extraction quality on the synthetic corpus', () => {
  it('finds every gold fragment (no omissions) and classifies it into the right section', () => {
    expect(results.flatMap(result => result.omissions)).toEqual([]);
    expect(results.flatMap(result => result.misclassified)).toEqual([]);
    expect(sum(result => result.correctSection)).toBe(sum(result => result.gold));
  });

  it('never produces text or figures that are not in the source (no hallucination)', () => {
    expect(sum(result => result.notInSource)).toBe(0);
    expect(sum(result => result.factsNotInText)).toBe(0);
    expect(sum(result => result.factsTotal)).toBeGreaterThan(40);
  });

  it('reproduces every gold figure with its exact value and unit', () => {
    expect(results.flatMap(result => result.factsWrong)).toEqual([]);
  });

  it('traces every item to its exact fragment of the original document', () => {
    expect(sum(result => result.traceable)).toBe(sum(result => result.traceTotal));
  });

  it('raises the expected discrepancy flags and none of the forbidden ones', () => {
    expect(results.flatMap(result => result.flagsMissing.map(code => `${result.id}: falta ${code}`))).toEqual([]);
    expect(results.flatMap(result => result.flagsForbidden.map(code => `${result.id}: sobra ${code}`))).toEqual([]);
  });

  it('held-out cases (written after tuning) meet the same bar', () => {
    const held = results.filter(result => CASES.find(testCase => testCase.id === result.id)?.heldOut);
    expect(held.length).toBeGreaterThanOrEqual(3);
    expect(sum(result => result.correctSection, held)).toBe(sum(result => result.gold, held));
    expect(sum(result => result.factsExact, held)).toBe(sum(result => result.factsGold, held));
  });

  it('declares an unpunctuated dictation and a scan as not structured instead of inventing structure', () => {
    const dictation = results.find(result => result.id.startsWith('K'))!;
    expect(dictation.note.items.every(item => item.section === 'unassigned')).toBe(true);
    const scan = results.find(result => result.id.startsWith('L'))!;
    expect(scan.note.items).toHaveLength(0);
  });
});
