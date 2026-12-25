import {wireValues} from './numeric-transport-oracle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import TestsCalculationPanel, { type TestsCalcProps, type TestsCalcState } from '../clinical-note/TestsCalculationPanel';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { ClinicalNotePayload, ReportItem, ReviewedTestResult, TestCalculationCandidate, TestCandidateMatch } from '../clinical-note/types';
import { renderAt } from './render';
import { SettingsProvider } from '../state/settings';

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
    render(<SettingsProvider><TestsCalculationPanel {...props({ onCalculate })}/></SettingsProvider>);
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
    render(<SettingsProvider><TestsCalculationPanel {...props({ state: state(ambiguous), onCalculate })}/></SettingsProvider>);
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeDisabled();
    expect(screen.getByText(new RegExp(`${copy.testsCalcMissingField.replace('{field}', '').trim()}`))).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: copy.testsCalcUse })[0]!);
    // Choosing a value is an edit: the earlier confirmation is revoked and must be given again.
    expect(calculateButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeEnabled();
    fireEvent.click(calculateButton());
    expect(wireValues(onCalculate.mock.calls.at(-1)?.[0])).toEqual({ Na: { value: 140, unit: 'mmol/L' }, Cl: { value: 104, unit: 'mmol/L' }, HCO3: { value: 24, unit: 'mmol/L' } });
  });

  it('rejects a comma decimal visibly instead of coercing it, and keeps the calculation disabled', () => {
    const onCalculate = vi.fn();
    render(<SettingsProvider><TestsCalculationPanel {...props({ onCalculate })}/></SettingsProvider>);
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    fireEvent.change(screen.getByLabelText(/Sodio \(Na\)/), { target: { value: '1,4' } });
    expect(screen.getByText(copy.prepInvalid)).toBeInTheDocument();
    expect(calculateButton()).toBeDisabled();
    expect(onCalculate).not.toHaveBeenCalled();
  });

  it('does not offer a calculation for a candidate prepared from a note that has since changed', () => {
    render(<SettingsProvider><TestsCalculationPanel {...props({ stateCurrent: false })}/></SettingsProvider>);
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
    render(<SettingsProvider><TestsCalculationPanel {...props({ state: null, result, resultCurrent: false })}/></SettingsProvider>);
    expect(screen.getByTestId('tests-calc-result')).toHaveTextContent(`${copy.testsCalcResultTitle}: 12 mmol/L`);
    expect(screen.getByTestId('tests-calc-result')).toHaveTextContent(copy.testsCalcResultNote);
    expect(screen.getByTestId('tests-calc-result')).toHaveTextContent('synthetic-revision');
    expect(screen.getByText(copy.testsCalcResultStale)).toBeInTheDocument();
  });

  it('treats an explicit zero as a value and an emptied entry as missing, never as zero', () => {
    const onCalculate = vi.fn();
    const zero = candidate({ Na: { state: 'single', matches: [match('Na 0', 0)] } });
    render(<SettingsProvider><TestsCalculationPanel {...props({ state: state(zero), onCalculate })}/></SettingsProvider>);
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeEnabled();
    fireEvent.click(calculateButton());
    expect(onCalculate).toHaveBeenLastCalledWith(undefined);
    fireEvent.change(screen.getByLabelText(/Sodio \(Na\)/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('checkbox', { name: copy.testsCalcConfirm }));
    expect(calculateButton()).toBeDisabled();
    expect(screen.getByText(new RegExp(copy.testsCalcMissingField.replace('{field}', '').trim()))).toBeInTheDocument();
    expect(onCalculate).toHaveBeenCalledTimes(1);
  });
});

// ---- Page-level: the real TESTS path inside the note, with the report accepted through the MCDT card ----

const pt = THERAPY_COPY.pt;
function derivedResult(): ReviewedTestResult {
  return { calculator: 'anion-gap', value: EXPECTED_ANION_GAP, unit: 'mmol/L', inputs: { Na: 140, Cl: 104, HCO3: 24 },
    source: { reference: 'SYNTHETIC_LAB_REPORT', time_label: null, provenance: 'clinician_entry', sha256: '0'.repeat(64) },
    edited_fields: [], context_digest: 'synthetic-context', calculator_revision: 'synthetic-revision',
    reviewed_at: '2026-11-29T00:00:00Z', calculation_token: 'synthetic-token' };
}
/** The service's contract for this calculation: one derived item appended under `other`, and the exact review revocation. */
function withDerived(note: ClinicalNotePayload): ClinicalNotePayload {
  return {
    ...note,
    complementary_tests: { ...note.complementary_tests, other: [...note.complementary_tests.other, {
      kind: 'calculated_result', time_label: null, provenance: 'clinician_entry', source_reference: 'SYNTHETIC_LAB_REPORT',
      official_report: null, ai_interpretation: null, findings: 'DERIVED: anion gap from reviewed Na, Cl and HCO3 of the same report; not a new measurement.',
      impression: null, limitations: [], privacy_checked: true, burned_in_identifiers_checked: true }] },
    clinician_validation: { ...note.clinician_validation, reviewed: false, reviewed_at: null,
      changes_made: 'Reviewed derived calculation added; prior therapeutic context requires review again.' },
  };
}
async function addAcceptedLabReport() {
  fireEvent.click(screen.getByTestId('note-tab-mcdt'));
  fireEvent.click(screen.getByRole('button', { name: '+ Analítica' }));
  fireEvent.change(screen.getByLabelText('Nome do exame'), { target: { value: 'SYNTHETIC_LAB' } });
  fireEvent.change(screen.getByLabelText('Relatório oficial / dados extraídos'), { target: { value: 'SYNTHETIC Na 140 Cl 104 HCO3 24' } });
  fireEvent.click(screen.getByRole('button', { name: 'Criar cartão para revisão' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Aceitar' }));
}
const openPage = () => renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'pt');

describe('TESTS → anion-gap in the note page', () => {
  beforeEach(() => { vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [] }); });

  it('prepares from the accepted report, calculates with three unique candidates without re-entry, and shows the derived result on the page', async () => {
    vi.spyOn(api, 'prepareTestCalculation').mockResolvedValue({ blocked: false, issues: [], candidate: candidate() });
    vi.spyOn(api, 'calculateReviewedTest').mockImplementation(async note => ({ blocked: false, issues: [], result: derivedResult(), note: withDerived(note) }));
    await openPage();
    await addAcceptedLabReport();
    fireEvent.click(await screen.findByRole('button', { name: pt.testsCalcOriginal }));
    await screen.findByTestId('tests-calc-review');
    expect(vi.mocked(api.prepareTestCalculation).mock.calls[0]![1]).toEqual({ bucket: 'laboratory', index: 0 });
    fireEvent.click(screen.getByRole('checkbox', { name: pt.testsCalcConfirm }));
    fireEvent.click(screen.getByRole('button', { name: pt.testsCalcRun }));
    const result = await screen.findByTestId('tests-calc-result');
    expect(result).toHaveTextContent(`${pt.testsCalcResultTitle}: ${EXPECTED_ANION_GAP} mmol/L`);
    // No value was re-entered: the unique candidates are used as they are.
    expect(vi.mocked(api.calculateReviewedTest).mock.calls[0]![2]).toEqual({ confirmed: true });
  });

  it('discards a calculation that returns after the note changed, and refuses to calculate a stale candidate', async () => {
    vi.spyOn(api, 'prepareTestCalculation').mockResolvedValue({ blocked: false, issues: [], candidate: candidate() });
    let release!: () => void;
    const delayed = new Promise<void>(done => { release = done; });
    vi.spyOn(api, 'calculateReviewedTest').mockImplementation(async note => { await delayed; return { blocked: false, issues: [], result: derivedResult(), note: withDerived(note) }; });
    await openPage();
    await addAcceptedLabReport();
    fireEvent.click(await screen.findByRole('button', { name: pt.testsCalcOriginal }));
    await screen.findByTestId('tests-calc-review');
    fireEvent.click(screen.getByRole('checkbox', { name: pt.testsCalcConfirm }));
    fireEvent.click(screen.getByRole('button', { name: pt.testsCalcRun }));
    fireEvent.click(screen.getByTestId('note-tab-history'));
    fireEvent.change(screen.getByLabelText('Motivo de consulta'), { target: { value: 'SYNTHETIC_CHANGED_DURING_CALCULATION' } });
    await act(async () => { release(); await delayed; });
    fireEvent.click(screen.getByTestId('note-tab-mcdt'));
    expect(screen.queryByTestId('tests-calc-result')).not.toBeInTheDocument();
    expect(screen.getByText(pt.testsCalcStale)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: pt.testsCalcRun })).toBeDisabled();
  });
});
