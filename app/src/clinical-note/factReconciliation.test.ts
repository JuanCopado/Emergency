import { describe, expect, it } from 'vitest';
import { blockedFields, observationsOf, reconcile, type ReconSource } from './factReconciliation';

const src = (id: string, text: string, order: number, docId = id): ReconSource => ({ id, text, order, docId });
const FIRST = src('n1', 'Peso 78 kg.', 1);
const CORRECTION = src('n2', 'Correção: peso real medido 80 kg (não 78 kg).', 2);

describe('HC-PLAN-01 · reconciliation of the corrected weight', () => {
  it('reads both values from the correction with their roles', () => {
    expect(observationsOf(CORRECTION).map(entry => [entry.value, entry.role])).toEqual([['80', 'correction_new'], ['78', 'correction_old']]);
  });

  it('marks 78 kg as superseded, keeps both in the history and blocks any calculation until review', () => {
    const state = reconcile([FIRST, CORRECTION]).weight;
    expect(state.status).toBe('correction_pending_review');
    expect(state.value).toBeNull();
    expect(state.calcAllowed).toBe(false);
    expect(state.candidate).toBe('80');
    expect(state.superseded.map(entry => entry.value)).toEqual(['78', '78']);
    expect(state.observations.map(entry => entry.literal)).toEqual(['Peso 78 kg.', CORRECTION.text, CORRECTION.text]);
  });

  it('uses only 80 kg after a receipt bound to the exact fingerprint; never 78', () => {
    const pending = reconcile([FIRST, CORRECTION]).weight;
    const confirmed = reconcile([FIRST, CORRECTION], [{ field: 'weight', value: '80', fingerprint: pending.fingerprint }]).weight;
    expect(confirmed).toMatchObject({ status: 'reconciled', value: '80', calcAllowed: true, needsReview: false });
    // A receipt for the superseded value is not accepted.
    expect(reconcile([FIRST, CORRECTION], [{ field: 'weight', value: '78', fingerprint: pending.fingerprint }]).weight.calcAllowed).toBe(false);
  });

  it('invalidates the review when the weight changes again', () => {
    const pending = reconcile([FIRST, CORRECTION]).weight;
    const receipts = [{ field: 'weight' as const, value: '80', fingerprint: pending.fingerprint }];
    const changed = reconcile([FIRST, CORRECTION, src('n3', 'Peso 82 kg.', 3)], receipts).weight;
    expect(changed.status).toBe('conflicted');
    expect(changed.calcAllowed).toBe(false);
    expect(changed.options).toEqual(['80', '82']);
    const recorrected = reconcile([FIRST, CORRECTION, src('n3', 'Corrección: peso 81 kg (no 80 kg).', 3)], receipts).weight;
    expect(recorrected).toMatchObject({ status: 'correction_pending_review', candidate: '81', calcAllowed: false });
  });

  it('two incompatible weights without a clarification are conflicted, with no calculation', () => {
    const state = reconcile([FIRST, src('n2', 'Peso 80 kg.', 2)]).weight;
    expect(state).toMatchObject({ status: 'conflicted', value: null, calcAllowed: false, options: ['78', '80'] });
  });

  it('a single uncontested weight is offered: used once confirmed, without blocking anything else', () => {
    expect(reconcile([FIRST]).weight).toMatchObject({ status: 'single', candidate: '78', value: null, calcAllowed: false, needsReview: false, unconfirmed: true });
    expect(blockedFields(reconcile([FIRST]))).toEqual([]);
  });

  it('a value typed in the form is also superseded by a later written correction', () => {
    const form: ReconSource = { id: 'form', text: '78', order: 0, docId: 'episode', field: 'weight' };
    expect(reconcile([form, CORRECTION]).weight).toMatchObject({ status: 'correction_pending_review', candidate: '80', calcAllowed: false });
  });

  it('previous, usual, ideal or estimated weights are not current measured weights', () => {
    expect(reconcile([src('a', 'Peso habitual 90 kg.', 1), FIRST]).weight).toMatchObject({ status: 'single', candidate: '78', value: null });
  });
});

describe('equivalent protection for other critical fields', () => {
  it('a corrected creatinine clearance or blood pressure requires review', () => {
    const state = reconcile([src('a', 'ClCr 45 mL/min.', 1), src('b', 'Corrección: ClCr 28 mL/min (no 45).', 2)]);
    expect(state.crcl).toMatchObject({ status: 'correction_pending_review', candidate: '28', calcAllowed: false });
    const bp = reconcile([src('a', 'PA 150/90 mmHg.', 1), src('b', 'Corrección: PA 190/110 mmHg.', 2)]);
    expect(bp.bp).toMatchObject({ status: 'correction_pending_review', candidate: '190/110' });
  });

  it('a correction about allergies or anticoagulation is flagged for review', () => {
    const state = reconcile([src('a', 'Sin alergias conocidas.', 1), src('b', 'Corrección: alérgico a penicilina.', 2), src('c', 'Corrección: toma apixabán 5 mg/12 h.', 3)]);
    expect(blockedFields(state)).toEqual(['allergy', 'anticoagulation']);
  });

  it('values of different parameters in one sentence are not mixed', () => {
    const state = reconcile([src('a', 'Glucemia 110 mg/dL, creatinina 1.2 mg/dL.', 1)]);
    expect(state.glucose).toMatchObject({ status: 'single', value: '110 mg/dl' });
    expect(state.creatinine).toMatchObject({ status: 'single', value: '1.2 mg/dl' });
  });
});

describe('HC-PR221-CLN-01 · Gemini ADV-06 · values sharing one unit', () => {
  const values = (text: string) => observationsOf(src('s', text, 1)).map(entry => [entry.field, entry.value, entry.unit, entry.written]);

  it('reads both clearances of «28 vs 45 mL/min» with their unit and literal; conflicted, no calculation', () => {
    const text = 'TEP confirmado; ClCr contradictorio (28 vs 45 mL/min).';
    // Gemini 07/12 (W01C4-GEM-03): the value written before the shared unit is shown with that unit, never as a bare «28».
    expect(values(text)).toEqual([['crcl', '28', 'mL/min', '28 mL/min'], ['crcl', '45', 'mL/min', '45 mL/min']]);
    for (const [line, field, value, shown] of [['Glucemia 110 vs. 310 mg/dL.', 'glucose', '110 mg/dl', '110 mg/dL'], ['Creatinina 0.9 vs 1.6 mg/dL.', 'creatinine', '0.9 mg/dl', '0.9 mg/dL'],
      ['Peso 78 vs 80 kg.', 'weight', '78', '78 kg'], ['ClCr de 28 a 45 mL/min.', 'crcl', '28', '28 mL/min']] as const) {
      expect(reconcile([src('a', line, 1)])[field].written[value], line).toBe(shown);
    }
    const state = reconcile([src('a', text, 1)]).crcl;
    expect(state).toMatchObject({ status: 'conflicted', value: null, options: ['28', '45'], calcAllowed: false, needsReview: true });
    expect(state.observations.every(entry => entry.literal === text && entry.docId === 'a')).toBe(true);
  });

  it('«Peso 78 vs 80 kg», PT «ou», EN «or», ranges and three values are all conflicted', () => {
    for (const [text, options] of [['Peso 78 vs 80 kg.', ['78', '80']], ['Peso 78 ou 80 kg.', ['78', '80']], ['Weight 78 or 80 kg.', ['78', '80']],
      ['Peso 78-80 kg.', ['78', '80']], ['Peso 78 vs 80 vs 82 kg.', ['78', '80', '82']], ['ClCr de 28 a 45 mL/min.', ['28', '45']]] as const) {
      const state = reconcile([src('a', text, 1)]);
      const field = text.startsWith('ClCr') ? state.crcl : state.weight;
      expect(field, text).toMatchObject({ status: 'conflicted', value: null, options, calcAllowed: false });
    }
    expect(blockedFields(reconcile([src('a', 'Peso 78 vs 80 kg; ClCr 28 vs 45 mL/min.', 1)]))).toEqual(['weight', 'crcl']);
  });

  it('glucose and creatinine keep their unit in each value', () => {
    expect(reconcile([src('a', 'Glucemia 110 vs 310 mg/dL.', 1)]).glucose).toMatchObject({ status: 'conflicted', options: ['110 mg/dl', '310 mg/dl'], calcAllowed: false });
    expect(reconcile([src('a', 'Creatinina 0.9 vs 1.6 mg/dL.', 1)]).creatinine).toMatchObject({ status: 'conflicted', options: ['0.9 mg/dl', '1.6 mg/dl'] });
  });

  it('decimal commas, slash, «frente a» / «face a» and PT/EN names are conflicted too (contraexamples announced by Gemini)', () => {
    for (const [text, field, options] of [['ClCr 28.5 vs 45.2 mL/min.', 'crcl', ['28.5', '45.2']], ['Peso 78.5 vs 80.2 kg.', 'weight', ['78.5', '80.2']],
      ['Peso 78/80 kg.', 'weight', ['78', '80']], ['Peso 78 / 80 kg.', 'weight', ['78', '80']], ['Glucemia 110/310 mg/dL.', 'glucose', ['110 mg/dl', '310 mg/dl']],
      ['Peso 78 frente a 80 kg.', 'weight', ['78', '80']], ['Peso 78 face a 80 kg.', 'weight', ['78', '80']], ['CrCl 28 vs 45 mL/min.', 'crcl', ['28', '45']],
      ['Depuração de creatinina 28 ou 45 mL/min.', 'crcl', ['28', '45']]] as const) {
      expect(reconcile([src('a', text, 1)])[field], text).toMatchObject({ status: 'conflicted', value: null, options, calcAllowed: false });
    }
    expect(reconcile([src('a', 'TA 120/80 mmHg; peso 80 kg.', 1)])).toMatchObject({ weight: { status: 'single', candidate: '80', value: null }, bp: { status: 'single', value: '120/80' } });
  });

  it('the dot of «vs.» ends no clause and chained values share one name: ClCr, glucose and creatinine stay conflicted (Work 07/12 on 4545eae3)', () => {
    for (const [text, field, options] of [['ClCr 28 vs. 45 mL/min.', 'crcl', ['28', '45']], ['Glucemia 110 vs. 310 mg/dL.', 'glucose', ['110 mg/dl', '310 mg/dl']],
      ['Creatinina 0.9 vs. 1.6 mg/dL.', 'creatinine', ['0.9 mg/dl', '1.6 mg/dl']], ['Peso 78 vs. 80 kg.', 'weight', ['78', '80']],
      ['TEP. ClCr 28 vs. 45 mL/min. Peso 80 kg.', 'crcl', ['28', '45']]] as const) {
      expect(reconcile([src('a', text, 1)])[field], text).toMatchObject({ status: 'conflicted', value: null, options, calcAllowed: false });
    }
    expect(blockedFields(reconcile([src('a', 'TEP. ClCr 28 vs. 45 mL/min. Peso 80 kg.', 1)]))).toEqual(['crcl']);
    // Values sharing one unit share the name written before the first of them, however far the last one is.
    for (const [text, field, options] of [['ClCr calculado por Cockcroft-Gault de 28 vs 45 mL/min.', 'crcl', ['28', '45']],
      ['Glucemia capilar medida en urgencias de 110 vs 310 mg/dL.', 'glucose', ['110 mg/dl', '310 mg/dl']],
      ['ClCr 28 versus 45 versus 50 versus 55 versus 60 mL/min.', 'crcl', ['28', '45', '50', '55', '60']]] as const) {
      expect(reconcile([src('a', text, 1)])[field], text).toMatchObject({ status: 'conflicted', value: null, options, calcAllowed: false });
    }
    expect(reconcile([src('a', 'Creatinina 1.2 y 110 mg/dL.', 1)]).glucose.status).toBe('absent');
    expect(reconcile([src('a', 'Corrección: ClCr 28 vs. 45 mL/min.', 1)]).crcl).toMatchObject({ value: null, calcAllowed: false });
    // A real sentence end still separates parameters: no false conflict, no borrowed context.
    expect(reconcile([src('a', 'Glucemia 110 mg/dL. Creatinina 1.6 mg/dL.', 1)])).toMatchObject({ glucose: { status: 'single', value: '110 mg/dl' }, creatinine: { status: 'single', value: '1.6 mg/dl' } });
    expect(reconcile([src('a', 'ClCr 28. 45 mL/min.', 1)]).crcl.status).toBe('absent');
  });

  it('«vs.» in PT and EN, units on every value and a whole clause per parameter (Work 07/12, ES/PT/EN)', () => {
    for (const [text, field, options] of [['Glicemia 110 vs. 310 mg/dL.', 'glucose', ['110 mg/dl', '310 mg/dl']], ['Depuração de creatinina 28 vs. 45 mL/min.', 'crcl', ['28', '45']],
      ['Glucose 110 vs. 310 mg/dL.', 'glucose', ['110 mg/dl', '310 mg/dl']], ['Creatinine 0.9 vs. 1.6 mg/dL.', 'creatinine', ['0.9 mg/dl', '1.6 mg/dl']],
      ['CrCl 28 vs. 45 mL/min.', 'crcl', ['28', '45']], ['Weight 78 vs. 80 kg.', 'weight', ['78', '80']], ['ClCr 28 mL/min vs. 45 mL/min.', 'crcl', ['28', '45']],
      ['Peso 78 kg vs. 80 kg.', 'weight', ['78', '80']]] as const) {
      expect(reconcile([src('a', text, 1)])[field], text).toMatchObject({ status: 'conflicted', value: null, options, calcAllowed: false });
    }
    const all = reconcile([src('a', 'TEP; ClCr 28 vs. 45 mL/min; glucemia 110 vs. 310 mg/dL; creatinina 0.9 vs. 1.6 mg/dL; peso 78 vs. 80 kg.', 1)]);
    expect(blockedFields(all)).toEqual(['weight', 'glucose', 'crcl', 'creatinine']);
    // Negative controls: a capitalised «Vs.» after a real sentence end, or a «vs.» between people, joins no values.
    expect(reconcile([src('a', 'ClCr 28 vs. 45 mL/min; peso 80 kg.', 1)]).weight).toMatchObject({ status: 'single', candidate: '80', value: null, calcAllowed: false });
    expect(reconcile([src('a', 'Paciente vs. familiar: peso 80 kg.', 1)]).weight).toMatchObject({ status: 'single', candidate: '80', value: null, calcAllowed: false });
    expect(reconcile([src('a', 'Glucemia 110 mg/dL. Vs. ClCr 45 mL/min.', 1)])).toMatchObject({ glucose: { status: 'single', value: '110 mg/dl' }, crcl: { status: 'single', value: '45' } });
  });

  it('a date before the name or after the shared unit dates the whole group: no lone value is chosen', () => {
    for (const [text, field] of [['Hace un año ClCr 28 vs. 45 mL/min.', 'crcl'], ['ClCr 28 vs 45 mL/min hace un año.', 'crcl'], ['ClCr 28 vs. 45 mL/min (previo).', 'crcl'],
      ['Glucemia previa 110 vs 310 mg/dL.', 'glucose'], ['Creatinina basal 0.9 vs 1.6 mg/dL.', 'creatinine'], ['Creatinina 0.9 vs 1.6 mg/dL basal.', 'creatinine'],
      ['Baseline creatinine 0.9 vs 1.6 mg/dL.', 'creatinine'], ['ClCr 28 vs 45 mL/min 2 years ago.', 'crcl']] as const) {
      expect(reconcile([src('a', text, 1)])[field], text).toMatchObject({ status: 'absent', value: null, calcAllowed: false });
    }
    // A date written on one value only keeps the other, as before: «previo 28 vs actual 45» is the current 45.
    expect(reconcile([src('a', 'ClCr previo 28 vs actual 45 mL/min.', 1)]).crcl).toMatchObject({ status: 'single', value: '45' });
    expect(reconcile([src('a', 'Creatinina 0.9 hace un mes vs 1.6 mg/dL.', 1)]).creatinine).toMatchObject({ status: 'single', value: '1.6 mg/dl' });
  });

  it('negative controls: one value, other parameters, blood pressure and dual units stay single', () => {
    expect(reconcile([src('a', 'Peso 80 kg.', 1)]).weight).toMatchObject({ status: 'single', candidate: '80', value: null, calcAllowed: false });
    expect(reconcile([src('a', 'Varón de 82 años y 48 kg.', 1)]).weight).toMatchObject({ status: 'single', candidate: '48', value: null, calcAllowed: false });
    expect(reconcile([src('a', 'TA 120/85 y 80 kg.', 1)]).weight).toMatchObject({ status: 'single', candidate: '80', value: null, calcAllowed: false });
    expect(reconcile([src('a', 'Peso 80 kg y talla 170 cm.', 1)]).weight).toMatchObject({ status: 'single', candidate: '80', value: null, calcAllowed: false });
    expect(reconcile([src('a', 'Glucemia 435 mg/dL (24.1 mmol/L).', 1)]).glucose).toMatchObject({ status: 'single', value: '435 mg/dl' });
  });

  it('ClCr is never fed by an indexed eGFR, with or without a shared unit', () => {
    for (const text of ['eGFR 42 vs ClCr 28 mL/min.', 'eGFR 42 mL/min/1.73 m2 vs ClCr 28 mL/min.', 'ClCr 28 mL/min vs eGFR 42 mL/min/1.73 m2.']) {
      expect(reconcile([src('a', text, 1)]).crcl, text).toMatchObject({ status: 'single', value: '28', options: ['28'] });
    }
  });

  it('a historical value sharing the unit is not a current fact (temporality kept per value)', () => {
    expect(reconcile([src('a', 'Creatinina basal 0.9 vs 1.6 mg/dL actual.', 1)]).creatinine).toMatchObject({ status: 'single', value: '1.6 mg/dl' });
    expect(reconcile([src('a', 'Peso habitual 78 vs 80 kg.', 1)]).weight.status).toBe('absent');
  });

  it('chained corrections: an earlier corrected weight stays superseded and a new shared-unit pair is conflicted', () => {
    const state = reconcile([FIRST, CORRECTION, src('n3', 'Corrección: peso 82 vs 84 kg.', 3)]).weight;
    expect(state).toMatchObject({ status: 'conflicted', value: null, options: ['82', '84'], calcAllowed: false });
    expect(state.superseded.map(entry => entry.value)).toEqual(['78', '80', '78']);
  });
});
