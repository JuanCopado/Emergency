import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from './engine';
import { classesOf, sameListedClass } from './drugClasses';

const ID_A = 'Nombre: PACIENTE UNO\nNHC: 111\nVarón de 70 años\nPotasio 5,1 mmol/L';
const ID_B = 'Nombre: PACIENTE DOS\nNHC: 222\nMujer de 30 años\nPotasio 4,0 mmol/L';
const base = (...docs: ReturnType<typeof makeDoc>[]) => docs.reduce((state, doc) => upsertDoc(state, doc), emptyState());
const typed = makeDoc({ id: 'ref', name: 'ref', kind: 'text', text: ID_A });
const ocr = (id: string, text: string) => ({ ...makeDoc({ id, name: id, kind: 'pdf', text }), ocr: true });

describe('OCR documents: identity is confirmed per document, never in bulk', () => {
  it('is quarantined for confirmation until the physician confirms that very document', () => {
    const state = base(typed, ocr('scan', ID_A));
    expect(integrate(state).quarantined.map(entry => entry.docId)).toEqual(['scan']);
    expect(integrate({ ...state, confirmedDocIds: ['scan'] }).blocking).toBe(false);
    expect(integrate({ ...state, confirmedDocIds: ['other'] }).blocking).toBe(true);
  });
  it('a confirmation does not lift an identity that is incompatible with the episode patient', () => {
    const state = { ...base(typed, ocr('scan', ID_B)), referenceDocId: 'ref', confirmedDocIds: ['scan'] };
    const note = integrate(state);
    expect(note.blocking).toBe(true);
    expect(note.quarantined[0]?.reasons).toEqual(expect.arrayContaining(['ocr']));
    expect(note.quarantined[0]?.level).toBe('incompatible');
  });
  it('an OCR document of another patient never reaches the note without an episode patient either', () => {
    const state = { ...base(typed, ocr('scan', ID_B)), confirmedDocIds: ['scan'] };
    expect(integrate(state).blocking).toBe(true);
  });
  it('a document of another patient that was not read by OCR is released only by its own explicit confirmation', () => {
    const state = { ...base(typed, makeDoc({ id: 'b', name: 'b', kind: 'text', text: ID_B })), referenceDocId: 'ref' };
    expect(integrate(state).blocking).toBe(true);
    expect(integrate({ ...state, confirmedDocIds: ['b'] }).blocking).toBe(false);
  });
  it('has no legacy global «same patient» switch', () => {
    expect('samePatientConfirmed' in emptyState()).toBe(false);
  });
});

describe('single drug class table (ATC J01C, family only)', () => {
  it('lists penicillins, excludes cephalosporins and never expands a drug to a class', () => {
    expect(classesOf('amoxicilina')).toContain('penicillins');
    expect(classesOf('cefuroxima')).toEqual([]);
    expect(sameListedClass('penicilinas', 'flucloxacilina')).toBe(true);
    expect(sameListedClass('penicilinas', 'cefuroxima')).toBe(false);
  });
});
