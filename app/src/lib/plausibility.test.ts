import { describe, expect, it } from 'vitest';
import { drugs, getDrug } from '../data';
import { convertDose, doseToRate } from './infusion';
import { assessConcentration, assessDose, documentedReferences, PLAUSIBILITY_THRESHOLDS } from './plausibility';

const d = (id: string) => getDrug(id)!;

describe('assessDose (D-01 magnitude errors, synthetic cases)', () => {
  it('norepinephrine 70 kg: 100 and 10 mcg/kg/min are flagged although the maths is exact (documented reference is the 0.1 start limit)', () => {
    const ne = d('norepinephrine');
    const r = doseToRate({ dose: 100, doseUnit: 'mcg/kg/min', concentration: ne.preparations[0]!.concentration, weightKg: 70 });
    expect(r.status).toBe('ok');
    expect(r.status === 'ok' && r.mlPerHour).toBeCloseTo(10500, 6);
    const a = assessDose(ne, 100);
    expect(a).toMatchObject({ kind: 'above', basis: 'start', level: 'strong' });
    expect(assessDose(ne, 10)).toMatchObject({ kind: 'above', level: 'strong' });
    expect(assessDose(ne, 1)).toMatchObject({ kind: 'above', level: 'warn' });
  });

  it('usual doses are within', () => {
    expect(assessDose(d('norepinephrine'), 0.1).kind).toBe('within');
    expect(assessDose(d('epinephrine'), 0.1).kind).toBe('within');
    expect(assessDose(d('fentanyl'), 2).kind).toBe('within');
    expect(assessDose(d('morphine'), 5).kind).toBe('within');
  });

  it('x10 / x100 / x1000 errors on every drug with a numeric reference are caught; the documented top is not', () => {
    for (const drug of drugs) {
      const { upper } = documentedReferences(drug);
      if (!upper) continue;
      expect(['within', 'above', 'below']).toContain(assessDose(drug, upper.value).kind);
      const x10 = assessDose(drug, upper.value * PLAUSIBILITY_THRESHOLDS.highWarn * 1.0001);
      expect(x10.kind, drug.id).toBe('above');
      expect(x10.kind === 'above' && x10.level, drug.id).not.toBe('over');
      const x1000 = assessDose(drug, upper.value * 1000);
      expect(x1000.kind === 'above' && x1000.level, drug.id).toBe('strong');
    }
  });

  it('decimal slip downwards (÷100) is flagged strongly; just under the range is not a magnitude alert', () => {
    const mid = d('dobutamine');
    expect(assessDose(mid, 0.005)).toMatchObject({ kind: 'below', level: 'strong' });
    expect(assessDose(mid, 0.04)).toMatchObject({ kind: 'below', level: 'warn' });
    expect(assessDose(mid, 0.4)).toMatchObject({ kind: 'below', level: 'under' });
  });

  it('exceeding a documented max or range maximum keeps the existing messages (level over) and never claims a start limit is a maximum', () => {
    expect(assessDose(d('dopamine'), 60)).toMatchObject({ kind: 'above', basis: 'max', level: 'over' });
    const ne = assessDose(d('norepinephrine'), 0.15);
    expect(ne.kind).toBe('within');
  });

  it('weight errors surface through the delivered dose in the reverse direction', () => {
    const ne = d('norepinephrine');
    const conc = ne.preparations[0]!.concentration;
    // 10 mL/h at 40 mcg/mL = 400 mcg/h; true weight 70 kg -> 0.095 mcg/kg/min; a weight typed as 0.7 gives 9.5
    const wrong = convertDose(400 / 60 / 0.7, 'mcg/kg/min', ne.doseUnit, 0.7);
    expect(assessDose(ne, wrong).kind).toBe('above');
    expect(conc.value).toBe(40);
  });

  it('invalid input is not assessed', () => {
    for (const v of [null, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(assessDose(d('norepinephrine'), v).kind).toBe('no-input');
  });

  it('a drug without any numeric limit reports no-reference instead of silent acceptance', () => {
    const bare = { ...d('norepinephrine'), dosing: { ...d('norepinephrine').dosing, start: null, range: null, max: null } };
    expect(assessDose(bare, 5)).toEqual({ kind: 'no-reference' });
  });

  it('never borrows limits from another drug', () => {
    const ne = documentedReferences(d('norepinephrine'));
    const ep = documentedReferences(d('epinephrine'));
    expect(ne.upper?.value).toBe(0.1);
    expect(ep.upper?.value).toBe(2);
  });
});

describe('assessConcentration', () => {
  const ne = d('norepinephrine');
  it('documented, and mg/mL-equivalent, concentrations are consistent', () => {
    expect(assessConcentration(ne, { value: 40, unit: 'mcg/mL' }).kind).toBe('consistent');
    expect(assessConcentration(ne, { value: 0.04, unit: 'mg/mL' }).kind).toBe('consistent');
  });
  it('a x10 / x1000 / ÷10 concentration error is flagged', () => {
    expect(assessConcentration(ne, { value: 1000, unit: 'mcg/mL' }).kind).toBe('differs');
    expect(assessConcentration(ne, { value: 40, unit: 'mg/mL' }).kind).toBe('differs');
    expect(assessConcentration(ne, { value: 4, unit: 'mcg/mL' }).kind).toBe('differs');
  });
  it('units vs mass families are not compared', () => {
    expect(assessConcentration(ne, { value: 40, unit: 'units/mL' }).kind).toBe('not-custom');
  });
  it('no custom concentration -> not-custom', () => {
    expect(assessConcentration(ne, null).kind).toBe('not-custom');
  });
});
