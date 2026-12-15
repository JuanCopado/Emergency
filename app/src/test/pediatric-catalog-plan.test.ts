import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { completeResult, curatedPlanGroups, planGroups, planLines, confirmedBatch, planReviewable, type Answers, type PlanResult } from '../pediatrics/batchPlan';
import { pediatricCatalog, type Fields } from '../pediatrics/catalog';
import fixtures from '../../../clinical/qa/V1.44_PEDIATRIC_BROWSER_CASES.json';
import archived from '../../../clinical/qa/V1.44_PEDIATRIC_COMPLETE_BROWSER_RESULTS.json';

describe('shared review coverage for the existing catalogue', () => {
  it('indexes all 89 canonical IDs once without replacing the 11 curated groups', () => {
    expect(curatedPlanGroups).toHaveLength(11);
    const ids = planGroups.flatMap(group => [...group.ids]);
    expect(ids).toHaveLength(89);
    expect(new Set(ids)).toEqual(new Set(pediatricCatalog.regimens.map(regimen => regimen.id)));
  });
  for (const regimen of pediatricCatalog.regimens) it(`builds the existing synthetic request: ${regimen.id}`, () => {
    const fixture = (fixtures.cases as unknown as Fields[]).find(row => row.regimen_id === regimen.id && row.expect_rejection === false && row.scenario === 'nominal');
    expect(fixture).toBeDefined();
    const patient = fixture!.patient as Fields;
    const values: Answers = { allergies_status: 'none', active_medications_status: 'none' };
    for (const [key, value] of Object.entries(patient)) if (!Array.isArray(value) && value != null)
      values[key] = typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value);
    const local: Answers = {};
    for (const key of ['selected_dose_per_kg', 'selected_duration_days', 'selected_volume_ml'])
      if (fixture![key] != null) local[key] = String(fixture![key]);
    const product = fixture!.product as Fields | undefined;
    if (typeof product?.concentration_mg_per_ml === 'number') {
      local.product_selection = String(product.concentration_mg_per_ml);
      local.concentration = String(product.concentration_mg_per_ml);
      local.external_verified = product.external_concentration_verified ? 'yes' : '';
    }
    const group = planGroups.find(item => item.ids.includes(regimen.id))!;
    const painOnly = group.key === 'pain';
    const lines = planLines(group.key, painOnly ? '' : regimen.id, painOnly ? [regimen.id] : [], { [regimen.id]: local });
    expect(lines).toHaveLength(1);
    expect(() => confirmedBatch(lines, values, false, value => value)).toThrow();
    if (regimen.id === 'ciprofloxacin-aoe-ge1y-intact-tm' && patient.age_months === 12) {
      expect(() => confirmedBatch(lines, values, true, value => value)).toThrow(/>1 año/);
      return; // Existing source discrepancy remains an abstention, not a changed age boundary.
    }
    const request = confirmedBatch(lines, values, true, value => value)[0]!;
    expect(request.body.regimen_id).toBe(regimen.id);
    expect((request.body.patient as Fields).age_months).toBe(patient.age_months);
    expect((request.body.patient as Fields).actual_weight_kg).toBe(patient.actual_weight_kg);
    for (const [key, value] of Object.entries(patient))
      expect((request.body.patient as Fields)[key]).toEqual(value);
    for (const key of ['selected_dose_per_kg', 'selected_duration_days', 'selected_volume_ml'])
      if (fixture![key] != null) expect(request.body[key]).toBe(fixture![key]);
  });
  it('validates each additional response shape and rejects missing or foreign payloads', () => {
    for (const regimen of pediatricCatalog.regimens) {
      expect(completeResult(undefined, regimen)).toBe(false);
      expect(completeResult({ regimen_id: regimen.id, status: 'calculated' }, regimen)).toBe(false);
    }
    const device = pediatricCatalog.regimens.find(regimen => regimen.dose_model === 'device')!;
    const band = (device.bands as Fields[])[0]!;
    expect(completeResult({ regimen_id: device.id, status: 'calculated', device: band }, device)).toBe(true);
    expect(completeResult({ regimen_id: device.id, status: 'calculated', device: { ...band, sprays_per_nostril_per_dose: 999 } }, device)).toBe(false);
    const schedule = pediatricCatalog.regimens.find(regimen => regimen.dose_model === 'schedule_by_day')!;
    expect(completeResult({ regimen_id: schedule.id, status: 'calculated', schedule: [{ dose_mg: 100, total_phase_doses: 1 }] }, schedule)).toBe(true);
    expect(completeResult({ regimen_id: schedule.id, status: 'calculated', schedule: [{ dose_mg: -1, total_phase_doses: 1 }] }, schedule)).toBe(false);
  });
  it('keeps the original browser evidence pinned to its historical revision', () => {
    expect(archived.source_revision).toBe('c6fce6dccf65f669968d22aac4364911aa3b955e47718798b2165d1592b38620');
    const ids = (archived.cases as unknown as Fields[]).filter(row => row.scenario === 'nominal' &&
      row.http_status === 200 && row.blocked === false).map(row => row.regimen_id);
    expect(new Set(ids)).toEqual(new Set(pediatricCatalog.regimens.map(r => r.id)));
  });
  it('verifies all current response shapes against the actual Python engine on this source revision', () => {
    const probe = resolve(cwd(), '../clinical/qa/pediatric_nominal_responses.py');
    const current = JSON.parse(execFileSync('python', ['-B', probe], {
      encoding: 'utf8', maxBuffer: 2_000_000,
    })) as {source_revision:string; cases:Fields[]};
    expect(current.source_revision).toBe(pediatricCatalog.source_revision);
    expect(current.cases).toHaveLength(pediatricCatalog.regimens.length);
    for (const regimen of pediatricCatalog.regimens) {
      const record = current.cases.find(row => row.regimen_id === regimen.id && row.blocked === false);
      expect(record, regimen.id).toBeDefined();
      expect(completeResult(record!.result as Fields, regimen), regimen.id).toBe(true);
      const input = record!.input as Fields;
      const row = { regimen, body: input, readyForReview: true, productVerified: true,
        response: { blocked: false, result: record!.result, safety: { prescription_status: 'OK', alerts: [] } } } as PlanResult;
      expect(planReviewable([row]), `${regimen.id} needs a checked product for a liquid calculation`)
        .toBe(regimen.stepdown_total_includes_iv !== true && (regimen.liquid_capable !== true || Boolean(input.product)));
      if (regimen.liquid_capable === true) {
        const missing = { ...row, body: {} };
        expect(planReviewable([missing]), `${regimen.id} still needs a checked concentration`).toBe(false);
      }
    }
  }, 30000);
});
