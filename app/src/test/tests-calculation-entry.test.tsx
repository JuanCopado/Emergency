import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import TestsCalculationPanel, { type TestsCalcProps, type TestsCalcState } from '../clinical-note/TestsCalculationPanel';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { ClinicalNotePayload, ReportItem, ReviewedTestResult, TestCalculationCandidate, TestCandidateMatch } from '../clinical-note/types';

// Synthetic data only. The anion-gap expectation below is written from the calculator's definition
// (Na − (Cl + HCO₃)), not copied from the panel or from the mocked service output.
const copy = THERAPY_COPY.es;
const EXPECTED_ANION_GAP = 140 - (104 + 24);

beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function match(raw: string, value: number | null, unit: string | null = 'mmol/L'): TestCandidateMatch {
  return { raw, value, unit, start: 0, end: raw.length };
}
function candidate(overrides: Partial<TestCalculationCandidate['fields']> = {}): TestCalculationCandidate {
  const single = (raw: string, value: number) => ({ state: 'single' as const, matches: [match(raw, value)] });
  return {
    schema_version: '1.0', calculator: 'anion-gap', report: { bucket: 'laboratory', index: 0 },
    source: { reference: 'SYNTHETIC_LAB_REPORT', time_label: null, provenance: 'clinician_entry', sha256: '0'.repeat(64) },
    fields: { Na: single('Na 140', 140), Cl: single('Cl 104', 104), HCO3: single('HCO3 24', 24), ...overrides },
    context_digest: 'synthetic-context', calculator_revision: 'synthetic-revision', generation_token: 'synthetic-candidate-token',
  };
}
function report(): ReportItem {
  return { kind: 'laboratory', time_label: null, provenance: 'clinician_entry', source_reference: 'SYNTHETIC_LAB_REPORT',
    official_report: 'SYNTHETIC_LAB_TEXT', ai_interpretation: null, findings: null, impression: null, limitations: [],
    privacy_checked: true, burned_in_identifiers_checked: true };
}
function reports(): ClinicalNotePayload['complementary_tests'] {
  return { laboratory: [report()], blood_gas: [], ecg: [], imaging: [], microbiology: [], other: [] };
}
function state(c: TestCalculationCandidate): TestsCalcState {
  return { report: { bucket: 'laboratory', index: 0 }, candidate: c, snapshot: 'synthetic-snapshot' };
}
function props(overrides: Partial<TestsCalcProps> = {}): TestsCalcProps {
  return {
    reports: reports(), selected: { bucket: 'laboratory', index: 0 }, onSelect: vi.fn(),
    state: state(candidate()), stateCurrent: true, busy: false, issues: [], error: null,
    onCalculate: vi.fn(), result: null, resultCurrent: true, ...overrides,
  };
}
const calculateButton = () => screen.getByRole('button', { name: copy.testsCalcRun });

describe('TESTS → anion-gap focal entry', () => {
  it('uses three unique candidates without re-entry; only the explicit confirmation enables the calculation', () => {
    const onCalculate = vi.fn();
    render(<TestsCalculationPanel {...props({ onCalculate })}/>);
    expect(calculateButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeEnabled();
    fireEvent.click(calculateButton());
    // No values are sent: the three unique candidates are used as they are.
    expect(onCalculate).toHaveBeenCalledWith(undefined);
  });

  it('never chooses one of several matches silently; an explicit selection sends all three values', () => {
    const onCalculate = vi.fn();
    const ambiguous = candidate({ Na: { state: 'ambiguous', matches: [match('Na 140', 140), match('Na 14', 14)] } });
    render(<TestsCalculationPanel {...props({ state: state(ambiguous), onCalculate })}/>);
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeDisabled();
    expect(screen.getByText(new RegExp(`${copy.testsCalcMissingField.replace('{field}', '').trim()}`))).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: copy.testsCalcUse })[0]!);
    expect(calculateButton()).toBeEnabled();
    fireEvent.click(calculateButton());
    expect(onCalculate).toHaveBeenCalledWith({ Na: { value: 140, unit: 'mmol/L' }, Cl: { value: 104, unit: 'mmol/L' }, HCO3: { value: 24, unit: 'mmol/L' } });
  });

  it('rejects a comma decimal visibly instead of coercing it, and keeps the calculation disabled', () => {
    const onCalculate = vi.fn();
    render(<TestsCalculationPanel {...props({ onCalculate })}/>);
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    fireEvent.change(screen.getByLabelText(/Sodio \(Na\)/), { target: { value: '1,4' } });
    expect(screen.getByText(copy.prepInvalid)).toBeInTheDocument();
    expect(calculateButton()).toBeDisabled();
    expect(onCalculate).not.toHaveBeenCalled();
  });

  it('does not offer a calculation for a candidate prepared from a note that has since changed', () => {
    render(<TestsCalculationPanel {...props({ stateCurrent: false })}/>);
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeDisabled();
    expect(screen.getByText(copy.testsCalcStale)).toBeInTheDocument();
  });

  it('shows the derived result with its reviewed inputs and revision, and keeps it visible as obsolete after an edit', () => {
    const result: ReviewedTestResult = {
      calculator: 'anion-gap', value: EXPECTED_ANION_GAP, unit: 'mmol/L', inputs: { Na: 140, Cl: 104, HCO3: 24 },
      source: { reference: 'SYNTHETIC_LAB_REPORT', time_label: null, provenance: 'clinician_entry', sha256: '0'.repeat(64) },
      edited_fields: [], context_digest: 'synthetic-context', calculator_revision: 'synthetic-revision',
      reviewed_at: '2026-11-29T00:00:00Z', calculation_token: 'synthetic-token',
    };
    render(<TestsCalculationPanel {...props({ state: null, result, resultCurrent: false })}/>);
    expect(screen.getByTestId('tests-calc-result')).toHaveTextContent(`${copy.testsCalcResultTitle}: 12 mmol/L`);
    expect(screen.getByTestId('tests-calc-result')).toHaveTextContent(copy.testsCalcResultNote);
    expect(screen.getByTestId('tests-calc-result')).toHaveTextContent('synthetic-revision');
    expect(screen.getByText(copy.testsCalcResultStale)).toBeInTheDocument();
  });
});
