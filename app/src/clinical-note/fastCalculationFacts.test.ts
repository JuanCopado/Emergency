import { describe, expect, it } from 'vitest';
import type { CaseCalculation } from '../lib/caseMemory';
import { fastCalculationLine, fastFlowParameters, fastParameterKey } from './fastCalculationFacts';

const item = (over: Partial<CaseCalculation> = {}): CaseCalculation => ({ source: 'formula', id: 'cockcroft-gault', name: 'Cockcroft-Gault CrCl', value: 64.8, unit: 'mL/min', inputs: { Scr: 1.2 }, revision: 'rev1', ...over });

describe('calculations carried from FAST', () => {
  it('become sourced confirmed parameters under their own key, never the TESTS key', () => {
    const parameters = fastFlowParameters([item(), item({ source: 'score', id: 'curb65', name: 'CURB-65', value: 3, unit: null })]);
    expect(Object.keys(parameters ?? {})).toEqual(['fast_cockcroft_gault', 'fast_curb65']);
    expect(parameters?.['fast_cockcroft_gault']).toMatchObject({ state: 'confirmed', value: 64.8, unit: 'mL/min' });
    expect(parameters?.['fast_cockcroft_gault']?.source).toContain('values written by the physician');
    expect(parameters?.['fast_curb65']?.unit).toBe('points');
    expect(fastParameterKey('ckd-epi-2021')).toMatch(/^[a-z][a-z0-9_]{0,79}$/);
    expect(Object.keys(parameters ?? {}).some(key => key.startsWith('tests_'))).toBe(false);
  });
  it('sends nothing for no calculation or a non-finite value', () => {
    expect(fastFlowParameters([])).toBeUndefined();
    expect(fastFlowParameters([item({ value: Number.NaN })])).toBeUndefined();
  });
  it('adds one discharge line per calculation', () => {
    expect(fastCalculationLine(item())).toBe('FAST Cockcroft-Gault CrCl: 64.8 mL/min');
    expect(fastCalculationLine(item({ name: 'CURB-65', value: 3, unit: null }))).toBe('FAST CURB-65: 3 points');
  });
});
