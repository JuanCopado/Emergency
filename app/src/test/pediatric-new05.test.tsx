import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calculatePediatric, findRegimen } from '../pediatrics/catalog';
import { calculatePlan, planReviewable, sameCalculations } from '../pediatrics/batchPlan';
import PediatricOutpatient from '../pages/PediatricOutpatient';
import { renderAt } from './render';

const id = 'paracetamol-pain-fever-home';
const body = { regimen_id: id, product: { concentration_mg_per_ml: 24, concentration_verified: true } };
const request = { body, regimen: findRegimen(id)!, readyForReview: true, productVerified: true };
const response = (extra: Record<string, unknown>, regimen_id = id) => ({
  blocked: false, safety: { prescription_status: 'OK', alerts: [] },
  result: { regimen_id, status: 'calculated', dose_mg: 12, ...extra },
});
const ok = (payload: unknown) => ({ ok: true, json: async () => payload }) as Response;
const invalid = [{}, [], true, '1', -1, JSON.parse('1e400'), NaN];
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('NEW-05 synthetic HTTP 200 responses', () => {
  const rejectBoth = async (extra: Record<string, unknown>) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok(response(extra)));
    const [row] = await calculatePlan([request], new AbortController().signal);
    await expect.soft(calculatePediatric(body)).rejects.toThrow();
    if (!row) throw new Error("Missing row");
    expect(row.response).toBeUndefined();
    expect(row.error).toBeTruthy();
    expect(planReviewable([row])).toBe(false);
  };
  invalid.forEach((bad, i) => {
    it('rejects invalid scalar ' + i, () => rejectBoth({ dose_mg: bad }));
    it('rejects invalid nested scalar ' + i, () => rejectBoth({ schedule: [
      { dose_mg: 1 }, { volume_per_dose: { exact_ml: bad } },
    ] }));
  });
  for (const [key, value] of Object.entries({
    drops_per_dose: { exact_drops: 1, rounded_whole_drops: 0.5 },
    matched_band: { duration_days: [1, '2'] }, dose_ml_range: [2], doses_per_day_range: [1, null],
    device: { puffs: false }, sachet_schedule: [{ day: 1, sachets: -1 }],
    total_rehydration_ml: '4', administration_hours: [], rounding_error_percent: '4',
    volume_per_dose: { concentration_mg_per_ml: {} }, unknown: { overflow: Infinity },
  })) it('rejects malformed ' + key, () => rejectBoth({ [key]: value }));

  for (const [key, value] of Object.entries({
    regimen_id: undefined, status: undefined, unknown_qty: -5, dosing_weight_kg: null, total_doses: null,
    duration_days: [3, 2], dose_ml_range: [3, 1], doses_per_day_range: [4, 2],
    drops_per_dose: { exact_drops: 1.5, rounded_whole_drops: 1 },
  })) it('rejects inconsistent ' + key, () => rejectBoth({ [key]: value }));

  it('requires an identical report result regardless of object key order', async () => {
    const payload = response({});
    const report = (snapshot: unknown) => ok({ ...payload, export_report: { snapshot, sections: [] } });
    const reordered = { dose_mg: 12, status: 'calculated', regimen_id: id };
    const fetcher = vi.spyOn(globalThis, 'fetch');
    for (const snapshot of [{}, { result: response({ dose_mg: 999 }).result },
      { result: reordered, inputs: { product: { concentration_mg_per_ml: '1' } } }]) {
      fetcher.mockResolvedValue(report(snapshot));
      await expect(calculatePediatric(body)).rejects.toThrow();
      expect((await calculatePlan([request], new AbortController().signal))[0]?.error).toBeTruthy();
    }
    fetcher.mockResolvedValue(report({ result: reordered, numeric_provenance: { 'patient.age_months': { raw: '12' } } }));
    expect((await calculatePediatric(body)).result).toEqual(payload.result);
  });

  it('rejects malformed snapshot quantities before retaining any result', async () => {
    const report = { snapshot: { result: { dose_mg: true } }, sections: [] };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok({ ...response({}), export_report: report }));
    await expect(calculatePediatric(body)).rejects.toThrow();
    const [row] = await calculatePlan([request], new AbortController().signal);
    if (!row) throw new Error("Missing row");
    expect(row.response).toBeUndefined();
  });

  it('never promotes a STOP to a result or retains its report', async () => {
    const stop = { severity: 'STOP', message: 'synthetic', action: 'stop' };
    const safety = { prescription_status: 'BLOCKED', alerts: [stop] };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok({ ...response({}), safety, export_report: {} }));
    expect(await calculatePediatric(body)).toEqual({ blocked: true, safety });
    const rows = await calculatePlan([request], new AbortController().signal);
    expect(rows[0]?.response).toEqual({ blocked: true, safety });
    expect(planReviewable(rows)).toBe(false);
  });

  it('applies the existing batch model rule for zero and null to both paths', async () => {
    for (const dose_mg of [null, 0]) {
      const data = response({ dose_mg });
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok(data));
      await expect(calculatePediatric(body)).rejects.toThrow();
      const rows = await calculatePlan([request], new AbortController().signal);
      expect(rows[0]?.error).toBeTruthy();
      expect(planReviewable(rows)).toBe(false);
    }
  });

  it('preserves null, zero, catalog ranges, signed rounding errors and metadata', async () => {
    const data = response({ duration_days: [1, 2], dose_ml_range: [0, 1], doses_per_day_range: null,
      applications_per_day: null, rounded_0_1_ml: 0, drops_per_dose: { exact_drops: 1.2,
        rounded_whole_drops: 1, rounding_error_percent: -1, factor_source: 'text' } });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok(data));
    expect(await calculatePediatric(body)).toEqual(data);
    expect((await calculatePlan([request], new AbortController().signal))[0]?.response).toEqual(data);
  });

  it('rejects restored invalid results even when JSON would encode nonfinite as null', () => {
    const row = { ...request, response: response({ volume_per_dose: { concentration_mg_per_ml: 24, exact_ml: 1 }, duration_days: null }) };
    const stale = { ...row, response: { ...row.response, result: { ...row.response.result, duration_days: Infinity } } };
    expect(planReviewable([row])).toBe(true);
    expect(planReviewable([stale])).toBe(false);
    expect(sameCalculations([stale], [row])).toBe(false);
  });
});

const change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
it('withdraws the individual result and export after a malformed recalculation, then recovers', async () => {
  const payload = response({ dosing_weight_kg: 35 });
  const good = ok({ ...payload, export_report: { snapshot: { result: payload.result }, sections: [['Test', ['synthetic']]] } });
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(good)
    .mockResolvedValueOnce(ok(response({ volume_per_dose: { exact_ml: false } }))).mockResolvedValue(good);
  await renderAt('/pediatrics?regimen=' + id, [{ path: '/pediatrics', element: <PediatricOutpatient /> }], 'es');
  change('Peso real (kg)', '35');
  const calculate = () => fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  calculate();
  await screen.findByText('Exportar o imprimir');
  calculate();
  await screen.findByTestId('pediatric-error');
  expect(screen.queryByRole('region', { name: 'Resultado pediátrico' })).toBeNull();
  expect(screen.queryByText('Exportar o imprimir')).toBeNull();
  calculate();
  await screen.findByText('Exportar o imprimir');
  expect(screen.queryByTestId('pediatric-error')).toBeNull();
});

it('withdraws family approval and denies print on malformed revalidation', async () => {
  const volume = { exact_ml: 0.125, concentration_mg_per_ml: 50 };
  const result = (rounded: unknown) => ok(response({ volume_per_dose: { ...volume, rounded_0_1_ml: rounded } }, 'amoxicillin-aom'));
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(result(0.1)).mockResolvedValueOnce(result('0.1')).mockResolvedValue(result(0.1));
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  await renderAt('/pediatrics?plan=otitis', [{ path: '/pediatrics', element: <PediatricOutpatient /> }], 'es');
  change('Edad en meses', '60');
  change('Peso real (kg)', '15');
  change('Alergias', 'none');
  change('Medicación actual', 'none');
  change('Patología o indicación', 'middle');
  fireEvent.click(screen.getByRole('radio', { name: /^amoxicilina$/i }));
  for (const name of [/^paracetamol$/i, /^ibuprofeno$/i]) fireEvent.click(screen.getByRole('checkbox', { name }));
  const group = screen.getByRole('group', { name: /^amoxicilina$/i });
  fireEvent.change(within(group).getByLabelText(/Presentación exacta/), { target: { value: '50' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /He valorado la idoneidad ambulatoria/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Calcular seleccionados' }));
  await screen.findByRole('table');
  fireEvent.click(screen.getByRole('button', { name: /Validar plan completo/ }));
  fireEvent.click(screen.getByRole('button', { name: /Imprimir o guardar/ }));
  await screen.findByText(/El resultado o las alertas cambiaron/);
  expect(print).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: /Imprimir o guardar/ })).toBeNull();
  expect(document.querySelector('.family-sheet')).toBeNull();
  expect(screen.queryByRole('button', { name: /Validar plan completo/ })).toBeNull();
  expect(screen.getByText('L\u00ednea sin resultado')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Calcular seleccionados' }));
  expect(await screen.findByRole('button', { name: /Validar plan completo/ })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /Imprimir o guardar/ })).toBeNull();
});
