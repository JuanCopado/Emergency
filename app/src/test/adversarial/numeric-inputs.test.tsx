/**
 * A01 — adversarial numeric input tests (tests only; production code untouched).
 *
 * Approved decimal policy: in migrated clinical fields the comma is the only accepted
 * decimal separator ("70,5" accepted, "70.5" rejected with a clear error); exponent,
 * '+', hexadecimal and non-finite values are rejected. No screen has been migrated yet
 * in this base (ada519a), so every policy expectation that the current parser does not
 * meet is written as `it.fails` with a KNOWN-DEFECT id and the task that will fix it.
 * An `it.fails` that passes means "defect still present" — it is NOT a passed safety test.
 *
 * Fixtures are reused from existing tests (no new clinical values):
 *  - acute: app/src/test/acute-medications.test.tsx:7-9
 *  - pediatric: paracetamol-pain-fever-home and labels from app/src/test/pediatric-outpatient.test.tsx
 *  - infusion: norepinephrine URL case from app/src/test/ui.test.tsx:23-24
 *  - scores: news2 fixture from app/src/test/clinical-scores.test.tsx:8-9 (SC-06 uses a
 *    structural variant with minimum:null, mirroring temperature_c in clinical_scores_api.py:50)
 */
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AcuteMedications from '../../pages/AcuteMedications';
import Calculator from '../../pages/Calculator';
import ClinicalScores from '../../pages/ClinicalScores';
import PediatricOutpatient from '../../pages/PediatricOutpatient';
import { parseDecimal } from '../../lib/format';
import { numericInput } from '../../pediatrics/catalog';
import { renderAt } from '../render';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const response = (value: unknown, ok = true) => ({ ok, json: async () => value }) as Response;

// ---------------------------------------------------------------- acute (AG-05/06/07/08)
const acuteCatalog = { source_revision: 'revision-a', regimens: [{ id: 'fixture', label: 'Fixture', group: 'fixture', group_label: 'Grupo de prueba',
  drug: 'Fixture', route: 'IV', dose_unit: 'mg', fields: [{ key: 'weight', label: 'Entrada numérica', kind: 'number' }],
  source: { body: 'Advertencia canónica íntegra', preamble: '' }, limitations: [] }] };
const acuteResult = { dose: 7, dose_unit: 'mg', clinical_status: 'CLINICALLY_PENDING', monitoring_and_warnings: 'Advertencia canónica íntegra' };
const acuteOutcome = { blocked: false, alerts: [], result: acuteResult, report: { snapshot: acuteResult, sections: [] } };

async function acuteTry(value: string) {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(response(acuteCatalog)).mockResolvedValue(response(acuteOutcome));
  await renderAt('/acute-medications', [{ path: '/acute-medications', element: <AcuteMedications /> }]);
  await screen.findByRole('option', { name: 'Grupo de prueba' });
  fireEvent.change(screen.getByLabelText('Grupo farmacológico'), { target: { value: 'fixture' } });
  fireEvent.change(screen.getByLabelText('Indicación y opción'), { target: { value: 'fixture' } });
  fireEvent.change(screen.getByLabelText('Entrada numérica'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  return fetcher;
}
const sentInputs = (calls: unknown[][]) => JSON.parse(String((calls[1]?.[1] as RequestInit | undefined)?.body)).inputs;

describe('acute pharmacology numeric input', () => {
  it.each(['', 'NaN', 'Infinity', '1e309', '70kg', '0x10', '70,5,1', '7 0'])('AG-08 rejects %j before any calculation request', async (value) => {
    const fetcher = await acuteTry(value);
    await screen.findByRole('alert');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('region', { name: 'Resultado farmacológico' })).toBeNull();
  });

  it('accepts an integer and sends it unchanged', async () => {
    const fetcher = await acuteTry('70');
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(sentInputs(fetcher.mock.calls)).toEqual({ weight: 70 });
  });

  // Policy: comma accepted and sent as the ordinary JSON number 70.5.
  it.fails('KNOWN-DEFECT A01-AG-07 (fix: U05a) — "70,5" is rejected instead of sent as 70.5', async () => {
    const fetcher = await acuteTry('70,5');
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(sentInputs(fetcher.mock.calls)).toEqual({ weight: 70.5 });
  });

  // Policy: dot, exponent and sign are rejected before any request.
  it.fails.each([
    ['A01-AG-07-DOT', '70.5'],
    ['A01-AG-05', '1e2'],
    ['A01-AG-05', '1E-3'],
    ['A01-AG-06', '+70'],
    ['A01-AG-06', '-70'],
  ])('KNOWN-DEFECT %s (fix: U05a) — %j is accepted and sent', async (_id, value) => {
    const fetcher = await acuteTry(value);
    await screen.findByRole('alert');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------- pediatric (PE-03/04/05)
describe('pediatric numericInput', () => {
  it('rejects non-finite and non-positive weights (inherited behaviour that must be kept)', () => {
    for (const value of ['NaN', 'Infinity', '-Infinity', '0', '-1', '', 'abc']) expect(() => numericInput(value, 'peso')).toThrow();
    expect(numericInput('20', 'peso')).toBe(20);
    expect(numericInput('0', 'edad', true)).toBe(0);
  });

  it.fails.each([
    ['A01-PE-03', '0x10'],
    ['A01-PE-04', '1e1'],
    ['A01-PE-04', '1E1'],
    ['A01-PE-03', '+20'],
    ['A01-PE-05-DOT', '12.5'],
  ])('KNOWN-DEFECT %s (fix: U08a) — numericInput(%j) is accepted', (_id, value) => {
    expect(() => numericInput(value, 'peso')).toThrow();
  });

  it.fails('KNOWN-DEFECT A01-PE-05 (fix: U08a) — "12,5" is rejected instead of 12.5', () => {
    expect(numericInput('12,5', 'peso')).toBe(12.5);
  });

  it.fails('KNOWN-DEFECT A01-PE-03-UI (fix: U08a) — weight "0x10" reaches the backend as 16', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response({ blocked: false, safety: { prescription_status: 'OK', alerts: [] }, result: { dose_mg: 525 } }));
    await renderAt('/pediatrics?regimen=paracetamol-pain-fever-home', [{ path: '/pediatrics', element: <PediatricOutpatient /> }]);
    fireEvent.change(screen.getByLabelText('Peso real (kg)'), { target: { value: '0x10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
    await screen.findByRole('alert');
    expect(fetcher).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------- infusion calculator (PF-03)
describe('infusion calculator weight', () => {
  const mountWeight = (weight: string) => renderAt(`/calculator?drug=norepinephrine&dose=0.05&weight=${encodeURIComponent(weight)}`,
    [{ path: '/calculator', element: <Calculator /> }]);

  it.each(['0', '401', 'abc', '1e2', '0x10', '-70', 'Infinity'])('PF-03 weight %j gives no patient-specific rate', async (weight) => {
    await mountWeight(weight);
    await screen.findByTestId('calc-result');
    expect(screen.queryByTestId('rate-display')).toBeNull();
  });

  it('PF-03 parseDecimal rejects exponent, hexadecimal and non-finite text', () => {
    for (const value of ['1e2', '0x10', 'Infinity', 'NaN', '', '1,2,3']) expect(parseDecimal(value)).toBeNull();
    expect(parseDecimal('70,5')).toBe(70.5);
  });

  it.fails('KNOWN-DEFECT A01-PF-03-DOT (fix: U07) — weight "70.5" is accepted', async () => {
    await mountWeight('70.5');
    await screen.findByTestId('calc-result');
    expect(screen.queryByTestId('rate-display')).toBeNull();
  });
});

// ---------------------------------------------------------------- scores (SC-06)
const scoresCatalog = (minimum: number | null) => ({ revision: 'test-revision', total_scales: 135, total_formulas: 45, evidence: { status: 'yellow' },
  scores: [{ id: 'news2', name: 'NEWS2', use: 'Uso canónico', measures: 'Medida canónica', source_url: 'https://example.org/source', version: '2017',
    fields: [{ key: 'spo2_percent', label: 'SpO₂', type: 'number', unit: '%', minimum, maximum: 100, optional: false }] }] });
const scoresOutput = { score_id: 'news2', revision: 'test-revision', clinical_status: 'CLINICALLY_PENDING', result: { total: 3 } };

async function scoresTry(value: string, minimum: number | null = 0) {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(response(scoresCatalog(minimum))).mockResolvedValue(response(scoresOutput));
  await renderAt('/scores', [{ path: '/scores', element: <ClinicalScores /> }]);
  fireEvent.change(await screen.findByLabelText(/SpO₂ \(%\)/), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
  return fetcher;
}

describe('clinical scores numeric input', () => {
  it('SC-06 negative value rejected when the field minimum is 0', async () => {
    const fetcher = await scoresTry('-1', 0);
    await screen.findByRole('alert');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('SC-06 negative value allowed through to the server when the field has no minimum', async () => {
    const fetcher = await scoresTry('-1', null);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)).values).toEqual({ spo2_percent: -1 });
  });

  it.fails('KNOWN-DEFECT A01-SC-COMMA (fix: U09) — "90,5" is rejected instead of sent as 90.5', async () => {
    const fetcher = await scoresTry('90,5');
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)).values).toEqual({ spo2_percent: 90.5 });
  });

  it.fails.each([
    ['A01-SC-DOT', '90.5'],
    ['A01-SC-EXP', '9e1'],
    ['A01-SC-SIGN', '+90'],
  ])('KNOWN-DEFECT %s (fix: U09) — %j is accepted and sent', async (_id, value) => {
    const fetcher = await scoresTry(value);
    await screen.findByRole('alert');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
