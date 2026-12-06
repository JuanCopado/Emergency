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

  it('a single uncontested weight keeps working (no unnecessary block)', () => {
    expect(reconcile([FIRST]).weight).toMatchObject({ status: 'single', value: '78', calcAllowed: true });
    expect(blockedFields(reconcile([FIRST]))).toEqual([]);
  });

  it('a value typed in the form is also superseded by a later written correction', () => {
    const form: ReconSource = { id: 'form', text: '78', order: 0, docId: 'episode', field: 'weight' };
    expect(reconcile([form, CORRECTION]).weight).toMatchObject({ status: 'correction_pending_review', candidate: '80', calcAllowed: false });
  });

  it('previous, usual, ideal or estimated weights are not current measured weights', () => {
    expect(reconcile([src('a', 'Peso habitual 90 kg.', 1), FIRST]).weight).toMatchObject({ status: 'single', value: '78' });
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
    const state = reconcile([src('a', 'Glucemia 110 mg/dL, creatinina 1,2 mg/dL.', 1)]);
    expect(state.glucose).toMatchObject({ status: 'single', value: '110 mg/dl' });
    expect(state.creatinine).toMatchObject({ status: 'single', value: '1.2 mg/dl' });
  });
});
