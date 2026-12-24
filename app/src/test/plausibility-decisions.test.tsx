import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { drugs, getDrug } from '../data';
import en from '../i18n/locales/en.json';
import Calculator from '../pages/Calculator';
import { assessBolus, assessConcentration, assessDose, assessTitrationRange, assessUnitFamily, documentedReferences, PLAUSIBILITY_THRESHOLDS } from '../lib/plausibility';
import { renderAt } from './render';

afterEach(cleanup);
const at = [{ path: '/calculator', element: <Calculator /> }];
const type = (id: string, value: string) => fireEvent.change(screen.getByTestId(id), { target: { value } });
const d = (id: string) => getDrug(id)!;

describe('DEC-01: approved multipliers (data-entry heuristics only)', () => {
  it('the approved parameters are exactly 10x / 100x / 0.1x / 0.01x and a 10x concentration comparison', () => {
    expect(PLAUSIBILITY_THRESHOLDS).toEqual({ highWarn: 10, highStrong: 100, lowWarn: 0.1, lowStrong: 0.01, concentrationWarn: 10 });
  });
  it('no false negatives: x10, x100 and x1000 above the highest documented reference are flagged on every drug, at the boundary too', () => {
    for (const drug of drugs) {
      const { upper } = documentedReferences(drug);
      if (!upper) continue;
      for (const [factor, level] of [[10, 'warn'], [100, 'strong'], [1000, 'strong'], [50, 'warn']] as const) {
        const result = assessDose(drug, upper.value * factor);
        expect(result.kind, `${drug.id} x${factor}`).toBe('above');
        expect(result.kind === 'above' && result.level, `${drug.id} x${factor}`).toBe(level);
      }
      expect(assessDose(drug, upper.value * 9.9).kind === 'above' && (assessDose(drug, upper.value * 9.9) as { level: string }).level).not.toBe('warn');
    }
  });
  it('no false negatives downwards: 0.1x and 0.01x of the lowest documented reference are flagged on every drug', () => {
    for (const drug of drugs) {
      const { lower } = documentedReferences(drug);
      if (lower === null) continue;
      expect(assessDose(drug, lower * 0.1), `${drug.id} 0.1`).toMatchObject({ kind: 'below', level: 'warn' });
      expect(assessDose(drug, lower * 0.01), `${drug.id} 0.01`).toMatchObject({ kind: 'below', level: 'strong' });
      expect(assessDose(drug, lower * 0.001), `${drug.id} 0.001`).toMatchObject({ kind: 'below', level: 'strong' });
    }
  });
  it('custom concentration: x10, x1000 and 1/10 against the nearest documented preparation, in any amount unit of the same family', () => {
    const ne = d('norepinephrine');
    expect(assessConcentration(ne, { value: 1000, unit: 'mcg/mL' }).kind).toBe('differs');
    expect(assessConcentration(ne, { value: 40, unit: 'mg/mL' }).kind).toBe('differs');
    expect(assessConcentration(ne, { value: 4, unit: 'mcg/mL' }).kind).toBe('differs');
    expect(assessConcentration(ne, { value: 0.04, unit: 'mg/mL' }).kind).toBe('consistent');
    const vaso = d('vasopressin');
    expect(assessConcentration(vaso, { value: 1000, unit: 'units/mL' }).kind).toBe('differs');
  });
});

describe('residual findings of the independent audit', () => {
  it('titration table: both ends are assessed against the same documented references', () => {
    const ne = d('norepinephrine');
    const r = assessTitrationRange(ne, 0.05, 50);
    expect(r.from.kind).toBe('within');
    expect(r.to).toMatchObject({ kind: 'above', level: 'strong' });
    expect(assessTitrationRange(ne, 0.0005, 0.1).from).toMatchObject({ kind: 'below', level: 'strong' });
  });
  it('loading dose: compared only with the loading range documented for that drug; infusion limits are never borrowed', () => {
    const mil = d('milrinone');
    expect(assessBolus(mil, 50, 'mcg/kg').kind).toBe('within');
    expect(assessBolus(mil, 500, 'mcg/kg')).toMatchObject({ kind: 'above', level: 'warn' });
    expect(assessBolus(mil, 5000, 'mcg/kg')).toMatchObject({ kind: 'above', level: 'strong' });
    expect(assessBolus(mil, 5, 'mcg/kg')).toMatchObject({ kind: 'below', level: 'warn' });
    expect(assessBolus(mil, 50, 'mg/kg')).toMatchObject({ kind: 'unit-mismatch', documentedUnit: 'mcg/kg' });
    // norepinephrine documents no loading dose: nothing to compare with, even though it has infusion references
    expect(assessBolus(d('norepinephrine'), 10, 'mcg/kg')).toEqual({ kind: 'no-reference' });
    expect(assessBolus(mil, null, 'mcg/kg').kind).toBe('no-input');
  });
  it('unit families: a selected unit that does not fit, or a concentration of another family, is reported and never converted', () => {
    const ne = d('norepinephrine');
    expect(assessUnitFamily(ne, 'mcg/kg/min', 'mcg/kg/min', { value: 40, unit: 'mcg/mL' }).kind).toBe('ok');
    expect(assessUnitFamily(ne, 'mg/min', 'mcg/kg/min', { value: 40, unit: 'mcg/mL' })).toMatchObject({ kind: 'fallback' });
    expect(assessUnitFamily(ne, 'mcg/kg/min', 'mcg/kg/min', { value: 40, unit: 'units/mL' })).toMatchObject({ kind: 'concentration-family' });
    expect(assessUnitFamily(d('vasopressin'), 'units/min', 'units/min', { value: 1, unit: 'mg/mL' })).toMatchObject({ kind: 'concentration-family' });
  });
});

describe('screen behaviour', () => {
  it('a strong alert replaces the generic above-range warning instead of stacking on it, and the maximum text is quoted from the catalog', async () => {
    await renderAt('/calculator?drug=epinephrine', at, 'en');
    type('calc-weight', '70');
    type('calc-dose', '2.5');
    expect(await screen.findByText(/Above the reference range/)).toBeInTheDocument();
    expect(screen.queryByTestId('plausibility-high')).toBeNull();
    type('calc-dose', '25');
    expect(await screen.findByTestId('plausibility-high')).toHaveAttribute('data-level', 'warn');
    expect(screen.queryByText(/Above the reference range/)).toBeNull();
  });
  it('norepinephrine: no absolute maximum is invented; the documented text is quoted and the start limit is not called a maximum', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'en');
    type('calc-weight', '70');
    type('calc-dose', '10');
    expect(await screen.findByTestId('plausibility-high')).toHaveTextContent(/not a maximum/);
    expect(screen.getByTestId('plausibility-nomax')).toHaveTextContent(/No absolute maximum is documented/);
    expect(screen.getByTestId('plausibility-nomax')).toHaveTextContent(/SSC 2021/);
  });
  it('norepinephrine: the quoted maximum is in the active language, never in English unasked', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'es');
    type('calc-weight', '70');
    type('calc-dose', '10');
    const note = await screen.findByTestId('plausibility-nomax');
    expect(note.querySelector('[data-testid="clinical-text"]')).toHaveAttribute('data-state', 'draft');
    expect(note).not.toHaveTextContent(/labelled maximum/i);
    expect(note.querySelector('[lang="en"]')).toBeNull();
  });
  it('titration extremes are flagged on screen', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'en');
    type('calc-weight', '70');
    const to = screen.getAllByRole('textbox').find((el) => (el as HTMLInputElement).value === '0.5') ?? null;
    expect(to).not.toBeNull();
    fireEvent.change(to as HTMLElement, { target: { value: '50' } });
    expect((await screen.findByTestId('titration-plausibility-to')).getAttribute('data-level')).toBe('strong');
  });
  it('loading dose check: a x10 dose warns; a dose inside the range gets the non-authorising neutral note, not a green light', async () => {
    await renderAt('/calculator?drug=milrinone', at, 'en');
    type('calc-weight', '70');
    type('bolus-check', '500');
    expect((await screen.findByTestId('bolus-plausibility')).getAttribute('data-level')).toBe('warn');
    type('bolus-check', '50');
    const ok = screen.getByTestId('bolus-plausibility');
    expect(ok.getAttribute('data-level')).toBe('info');
    expect(ok).toHaveTextContent(/does not confirm/);
    expect(ok).toHaveTextContent(/not an authorisation/);
  });
  it('a usual dose shows the neutral note (never silence read as approval) and no alert or thresholds line', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'en');
    type('calc-weight', '70');
    type('calc-dose', '0.1');
    const ok = await screen.findByTestId('plausibility-ok');
    expect(ok.getAttribute('data-level')).toBe('info');
    expect(ok).toHaveTextContent(/does not confirm that the dose is appropriate/);
    expect(screen.queryByTestId('plausibility-thresholds')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('no message can be read as an authorisation to administer', () => {
  const flat = (obj: Record<string, unknown>, prefix = ''): [string, string][] =>
    Object.entries(obj).flatMap(([k, v]) => (typeof v === 'string' ? [[`${prefix}${k}`, v] as [string, string]] : flat(v as Record<string, unknown>, `${prefix}${k}.`)));
  const plaus = flat((en.calc as { plaus: Record<string, unknown> }).plaus);
  it('English messages never say safe / approved / authorised without negating it, and the reassurance note is explicitly negative', () => {
    for (const [key, text] of plaus) {
      expect(/\b(is|are|it is)\s+(safe|approved|authori[sz]ed|acceptable|fine)\b/i.test(text), key).toBe(false);
      if (/authori[sz]ation/i.test(text)) expect(/\b(?:not|nor|no)\b[^.]*authori[sz]ation/i.test(text), key).toBe(true);
    }
    const ok = plaus.find(([k]) => k === 'ok')?.[1] ?? '';
    expect(ok).toMatch(/does not confirm/);
    expect(ok).toMatch(/not an authorisation/);
  });
});
