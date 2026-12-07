import { describe, expect, it } from 'vitest';
import { RECON_FIELDS, type ReconFieldState, type Reconciliation } from '../factReconciliation';
import { addedLines, addendumConflicts } from './addendumReview';

// Work 07/12 (70721ee4): only reconciled-away critical values stated without a label are flagged; nothing is rewritten.
function reconciliation(entries: Partial<Record<keyof Reconciliation, Partial<ReconFieldState>>>): Reconciliation {
  const base = Object.fromEntries(RECON_FIELDS.map(field => [field, {
    field, status: 'absent', value: null, candidate: null, options: [], written: {}, superseded: [], observations: [], calcAllowed: false, needsReview: false, fingerprint: '',
  }])) as unknown as Reconciliation;
  for (const [field, entry] of Object.entries(entries)) Object.assign(base[field as keyof Reconciliation], entry);
  return base;
}
const crcl = reconciliation({ crcl: { status: 'reconciled', value: '45', options: ['28', '45'], written: { 28: '28 mL/min', 45: '45 mL/min' } } });

describe('addendum review against the reconciled history', () => {
  it('flags an unlabelled statement of the value no longer current, with the confirmed value', () => {
    expect(addendumConflicts(['ClCr vigente: 28 mL/min.'], crcl)).toEqual([{ field: 'crcl', line: 'ClCr vigente: 28 mL/min.', stale: '28 mL/min', current: '45 mL/min' }]);
    expect(addendumConflicts(['Aclaramiento de creatinina 28,0 mL/min'], crcl)).toHaveLength(1);
  });
  it('accepts the current value, a labelled historical value, other fields and other numbers', () => {
    expect(addendumConflicts(['ClCr 45 mL/min al alta.'], crcl)).toEqual([]);
    expect(addendumConflicts(['ClCr previo 28 mL/min (no vigente).'], crcl)).toEqual([]);
    expect(addendumConflicts(['ClCr vigente: 28 mL/min. [dato no vigente; valor vigente confirmado: 45 mL/min]'], crcl)).toEqual([]);
    expect(addendumConflicts(['Paciente de 28 años.', 'ClCr 128 mL/min', 'ClCr 2,8 mL/min'], crcl)).toEqual([]);
  });
  it('does nothing while the field is not reconciled by the clinician', () => {
    const open = reconciliation({ crcl: { status: 'conflicted', value: null, options: ['28', '45'] } });
    expect(addendumConflicts(['ClCr vigente: 28 mL/min.'], open)).toEqual([]);
  });
  it('handles decimal values written with a comma', () => {
    const creatinine = reconciliation({ creatinine: { status: 'reconciled', value: '1.2', options: ['1.6', '1.2'], written: { '1.6': '1,6 mg/dL', '1.2': '1,2 mg/dL' } } });
    expect(addendumConflicts(['Creatinina 1,6 mg/dL.'], creatinine)).toHaveLength(1);
    expect(addendumConflicts(['Creatinina 1,2 mg/dL.'], creatinine)).toEqual([]);
  });
  it('lists only the lines the clinician added to the history text', () => {
    expect(addedLines('A\nB (28 no vigente)\nNota\n', 'A\nB (28 no vigente)')).toEqual(['Nota']);
  });
});
