import {wireValues} from './numeric-transport-oracle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import TestsCalculationPanel, { resolveTestValues, TEST_CALCULATORS, type TestsCalcProps } from '../clinical-note/TestsCalculationPanel';
import type { ReviewedTestResult, TestCalculationCandidate, TestCandidateMatch } from '../clinical-note/types';

beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(() => cleanup());

const m = (raw: string, value: number | null, unit: string | null): TestCandidateMatch => ({ raw, value, unit, start: 0, end: raw.length });
function renal(): TestCalculationCandidate {
  return {
    schema_version: '1.0', calculator: 'cockcroft-gault', report: { bucket: 'laboratory', index: 0 },
    source: { reference: 'SYNTHETIC', time_label: null, provenance: 'clinician_entry', sha256: '0'.repeat(64) },
    fields: {
      Scr: { state: 'single', matches: [m('Cr 1.2', 1.2, 'mg/dL')], unit: 'mg/dL', kind: 'number', options: null },
      age: { state: 'missing', matches: [], unit: 'years', kind: 'number', options: null },
      weight_kg: { state: 'missing', matches: [], unit: 'kg', kind: 'number', options: null },
      sex: { state: 'missing', matches: [], unit: null, kind: 'choice', options: ['female', 'male'] },
    },
    context_digest: 'c', calculator_revision: 'r', generation_token: 't',
  };
}
function props(extra: Partial<TestsCalcProps> = {}): TestsCalcProps {
  return {
    reports: { laboratory: [], blood_gas: [], ecg: [], imaging: [], microbiology: [], other: [] }, selected: null, onSelect: vi.fn(),
    state: { report: { bucket: 'laboratory', index: 0 }, candidate: renal(), snapshot: 's' }, stateCurrent: true, busy: false, issues: [], error: null,
    onCalculate: vi.fn(), result: null, resultCurrent: true, ...extra,
  };
}
const wrap = (p: TestsCalcProps) => render(<SettingsProvider><TestsCalculationPanel {...p} /></SettingsProvider>);

describe('TESTS connected calculators', () => {
  it('offers the twenty-one connected formulas with their own names', () => {
    wrap(props({ calculator: 'cockcroft-gault', onCalculatorChange: vi.fn() }));
    const select = screen.getByTestId('tests-calc-calculator') as HTMLSelectElement;
    expect(select.options).toHaveLength(21);
    expect(TEST_CALCULATORS).toHaveLength(21);
    expect(TEST_CALCULATORS).toContain('cao2');
    expect(select.value).toBe('cockcroft-gault');
  });

  it('tells the parent which formula was chosen', () => {
    const onCalculatorChange = vi.fn();
    wrap(props({ calculator: 'cockcroft-gault', onCalculatorChange }));
    fireEvent.change(screen.getByTestId('tests-calc-calculator'), { target: { value: 'ckd-epi-2021' } });
    expect(onCalculatorChange).toHaveBeenCalledWith('ckd-epi-2021');
  });

  it('keeps reviewer-only fields empty, uses the declared unit and never infers age, weight or sex', () => {
    const { resolved, missing, invalid, explicit } = resolveTestValues(renal(), {});
    expect(resolved).toEqual({ Scr: { value: 1.2, unit: 'mg/dL' } });
    expect(missing).toEqual(['age', 'weight_kg', 'sex']);
    expect(invalid).toEqual([]);
    expect(explicit).toBe(false);
  });

  it('sends typed numbers with their declared unit and a choice only from the listed options', () => {
    const typed = resolveTestValues(renal(), { age: '60', weight_kg: '70', sex: 'male' });
    expect(wireValues(typed.resolved)).toEqual({ Scr: { value: 1.2, unit: 'mg/dL' }, age: { value: 60, unit: 'years' }, weight_kg: { value: 70, unit: 'kg' }, sex: { value: 'male', unit: null } });
    expect(typed.missing).toEqual([]);
    expect(resolveTestValues(renal(), { age: '60', weight_kg: '70', sex: 'M' }).missing).toEqual(['sex']);
    for (const outside of ['0.99999999999999999', '180.0000000000000001', '181', '400']) {
      expect(resolveTestValues(renal(), { age: '60', weight_kg: outside, sex: 'male' }).invalid).toEqual(['weight_kg']);
    }
    expect(resolveTestValues(renal(), { age: 'abc' }).invalid).toEqual(['age']);
    // A literal zero typed by the physician is a value for the service to judge, never "missing".
    expect(wireValues(resolveTestValues(renal(), { age: '0' }).resolved.age)).toEqual({ value: 0, unit: 'years' });
  });

  it('does not accept a unit different from the declared one as the unique candidate', () => {
    const c = renal();
    c.fields.Scr = { state: 'single', matches: [m('Cr 106', 106, 'umol/L')], unit: 'mg/dL', kind: 'number', options: null };
    expect(resolveTestValues(c, {}).missing).toContain('Scr');
  });

  it('keeps a non-finite extracted value out of the confirmed calculation', () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const c = renal();
      c.fields.Scr = { state: 'single', matches: [m('Cr invalid', value, 'mg/dL')], unit: 'mg/dL', kind: 'number', options: null };
      expect(resolveTestValues(c, {}).missing).toContain('Scr');
      const view = wrap(props({ state: { report: { bucket: 'laboratory', index: 0 }, candidate: c, snapshot: 's' } }));
      expect(screen.getByTestId('tests-calc-review').textContent).not.toContain(String(value));
      expect(screen.getByRole('button', { name: /calcular/i })).toBeDisabled();
      view.unmount();
    }
  });

  it('renders a choice as a labelled select, a reviewer-only note and the declared unit', () => {
    wrap(props({ calculator: 'cockcroft-gault' }));
    const review = screen.getByTestId('tests-calc-review');
    const sex = within(review).getByLabelText(/Sexo para la fórmula/) as HTMLSelectElement;
    expect([...sex.options].map(o => o.value)).toEqual(['', 'female', 'male']);
    expect(within(review).getAllByText(/Lo introduce el médico/).length).toBe(3);
    expect(within(review).getByText('years')).toBeTruthy();
    expect(within(review).getByText('mg/dL')).toBeTruthy();
  });

  it('shows a non-anion-gap result with its own inputs and units, in the selected language', async () => {
    await i18n.changeLanguage('en');
    const result: ReviewedTestResult = { calculator: 'cockcroft-gault', value: 64.8, unit: 'mL/min', inputs: { Scr: 1.2, age: 60, weight_kg: 70, sex: 'male' },
      source: renal().source, edited_fields: ['age'], context_digest: 'c', calculator_revision: 'r', reviewed_at: 'now', calculation_token: 'x' };
    wrap(props({ result, state: null }));
    const out = screen.getByTestId('tests-calc-result');
    expect(out.textContent).toContain('64.8');
    expect(out.textContent).toContain('Serum creatinine 1.2');
    expect(out.textContent).toContain('Male');
  });
});
