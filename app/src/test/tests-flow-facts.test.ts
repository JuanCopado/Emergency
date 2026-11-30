import { describe, expect, it } from 'vitest';
import { testsFlowParameters, testsParameterKey } from '../clinical-note/testsFlowFacts';
import type { ReviewedTestResult } from '../clinical-note/types';

const result = (overrides: Partial<ReviewedTestResult> = {}): ReviewedTestResult => ({
  calculator: 'cockcroft-gault', value: 22.4, unit: 'mL/min', inputs: {}, source: { reference: null, time_label: null, provenance: 'manual', sha256: 'x' }, edited_fields: [],
  context_digest: 'd', calculator_revision: 'rev-1', reviewed_at: '2026-11-29T10:00:00Z', calculation_token: 't', ...overrides,
});

describe('reviewed TESTS result as a flow parameter', () => {
  it('turns a current result into a confirmed, sourced parameter with a valid key', () => {
    const parameters = testsFlowParameters(result(), true);
    expect(Object.keys(parameters ?? {})).toEqual(['tests_cockcroft_gault']);
    expect(parameters?.tests_cockcroft_gault).toMatchObject({ state: 'confirmed', value: 22.4, unit: 'mL/min' });
    expect(parameters?.tests_cockcroft_gault?.source).toContain('rev-1');
    expect(testsParameterKey('ckd-epi-2021')).toMatch(/^[a-z][a-z0-9_]{0,79}$/);
  });

  it('sends nothing for a missing, stale or non-finite result', () => {
    expect(testsFlowParameters(null, true)).toBeUndefined();
    expect(testsFlowParameters(result(), false)).toBeUndefined();
    expect(testsFlowParameters(result({ value: Number.NaN }), true)).toBeUndefined();
  });
});
