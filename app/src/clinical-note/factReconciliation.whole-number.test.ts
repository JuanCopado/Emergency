import { describe, expect, it } from 'vitest';
import cases from '../../../clinical/tests/fixtures/narrative-measurement-cases.json';
import { observationsOf, reconcile, type ReconField, type ReconSource } from './factReconciliation';
import { emptyState, makeDoc, setOverride, upsertDoc } from './integration/engine';
import { identityOf } from './integration/identity';
import { buildClinicalHistory } from './history/clinicalHistory';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';
import { numericCells } from './numericReconciliation';
import { offeredWeight } from '../test/writtenWeight';

// Synthetic text only. The history must read a whole written number or none, like FAST and the server.
const source = (text: string, order = 1): ReconSource => ({ id: `s${order}`, text, docId: 'd', order, offset: 0 });
const state = (text: string, field: ReconField) => reconcile([source(text)])[field];
const outcome = (text: string, field: ReconField) => {
  const entry = state(text, field);
  if (field === 'weight' || field === 'age') return offeredWeight(entry) ?? (entry.status === 'absent' ? null : 'refused');
  return entry.calcAllowed ? Number(entry.value) : entry.status === 'absent' ? null : 'refused';
};

describe('history weight follows the case table shared with FAST and the server', () => {
  it.each(cases.weight as [string, number | string | null][])('%j', (text, expected) => {
    expect(outcome(text, 'weight')).toBe(expected);
  });
});

describe('a refused number is shown whole and offers no partial reading', () => {
  it.each([
    ['Peso 72 , 5 kg', '72 , 5 kg'], ['Peso 72, 5 kg', '72, 5 kg'], ['Peso 72 . 5 kg', '72 . 5 kg'], ["Peso 72'5 kg", "72'5 kg"],
    ['TA 120/80, 72, 5 kg', '72, 5 kg'], ['Peso - 5 kg', '- 5 kg'], ['Peso 72 , 1.250 kg', '72 , 1.250 kg'],
  ])('%s', (text, written) => {
    const entry = state(text, 'weight');
    expect(entry).toMatchObject({ status: 'conflicted', value: null, candidate: null, options: [], calcAllowed: false, needsReview: true });
    expect(entry.observations.map(observation => observation.written)).toEqual([written]);
    expect(entry.observations.flatMap(numericCells)).toEqual([]);
  });
  it('is closed only by a later explicit correction confirmed by the clinician', () => {
    const sources = [source('Peso 72 , 5 kg', 1), source('Corrección: peso 72.5 kg', 2)];
    const pending = reconcile(sources).weight;
    expect(pending).toMatchObject({ status: 'correction_pending_review', candidate: '72.5', calcAllowed: false });
    const confirmed = reconcile(sources, [{ field: 'weight', value: '72.5', fingerprint: pending.fingerprint }]).weight;
    expect(confirmed).toMatchObject({ status: 'reconciled', value: '72.5', calcAllowed: true });
  });
  it('keeps offering both readings of a thousands-shaped weight after a complete measurement', () => {
    const [observation] = observationsOf(source('TA 120/80, 1.250 kg')).filter(entry => entry.field === 'weight');
    expect(numericCells(observation!).map(cell => cell.raw)).toEqual(['1.250']);
  });
});

describe('other history facts', () => {
  it.each([
    ['Paciente de 70-80 años', 'age', 'refused'], ['Paciente de 72 - 5 años', 'age', 'refused'], ['Paciente de 80 años', 'age', 80],
    ['Paciente TA 120/80 80 años', 'age', 80],
    ["Creatinina 1'2 mg/dL", 'creatinine', 'refused'], ['Creatinina + 5 mg/dL', 'creatinine', 'refused'],
    ['inicio hace 20-30 min', 'onsetMinutes', 'refused'], ['inicio hace 30 min', 'onsetMinutes', 30],
  ] as [string, ReconField, number | string][])('%s', (text, field, expected) => expect(outcome(text, field)).toBe(expected));
  it('a label dash is not a sign for a laboratory value', () => {
    expect(state('Creatinina - 1.2 mg/dL', 'creatinine')).toMatchObject({ value: '1.2 mg/dl', calcAllowed: true });
  });
  it.each([
    ['Glucemia 110 - 310 mg/dL', 'glucose', ['110 mg/dl', '310 mg/dl']], ['Creatinina 0.9-1.6 mg/dL', 'creatinine', ['0.9 mg/dl', '1.6 mg/dl']],
    ['ClCr 28 vs 45 mL/min', 'crcl', ['28', '45']], ['Peso 78/80 kg', 'weight', ['78', '80']], ['Peso 70 – 80 kg', 'weight', ['70', '80']],
  ] as [string, ReconField, string[]][])('%s stays an open conflict with both values', (text, field, options) => {
    expect(state(text, field)).toMatchObject({ status: 'conflicted', calcAllowed: false, options });
  });
  it.each(['TA 120/80.', 'TA 120/80, FC 90 lpm', 'TA 120/80, 72 kg', 'TA 120/80; FC 90', 'TA 120/80 mmHg.'])('punctuation after a pressure is not part of it: %s', text =>
    expect(state(text, 'bp')).toMatchObject({ value: '120/80', status: 'single', calcAllowed: true }));
  it.each(['TA 120/80,5', 'TA 120/80.5 mmHg', 'TA 1.250/80'])('a malformed pressure stays refused: %s', text => expect(state(text, 'bp')).toMatchObject({ value: null, calcAllowed: false }));
  it.each(['Peso 22/12/2026, 72 kg', 'Peso 2026-12-22 - 72 kg'])('a full date closes its own figures: %s', text => expect(outcome(text, 'weight')).toBe(72));
  it.each([['Peso 72 kg/1.70 m', 72], ['IMC 28 kg/m²', null], ['IMC 28 kg/m^2', null]] as [string, number | null][])('%s', (text, expected) => expect(outcome(text, 'weight')).toBe(expected));
  it.each([['Varón de 72 , 5 años', null], ['Varón de 80 años', '80'], ['Paciente box 4, 80 años', '80'], ['Varón, TA 120/80 , 80 años', '80']] as [string, string | null][])('identity age: %s', (text, expected) => {
    const age = identityOf(text).age;
    expect(age === null ? null : String(age)).toBe(expected);
  });
});

describe('whole route: pasted history, reconciliation and plan', () => {
  const pasted = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind: 'paste', text }));
  const plan = (text: string) => episodePlanFacts({ episodeId: 'synthetic', sourceRevision: 1, workspaceText: text, integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
  // «72. 5 kg» and a break after the comma are split by the engine into «Peso 72.» and «5 kg».
  it.each(['72 , 5 kg', '72, 5 kg', '72 . 5 kg', '72. 5 kg', "72'5 kg", '72,\n5 kg', '72.\n5 kg', '72\n5 kg'])('%j never reaches a calculation as 5 kg', weight => {
    const text = `Varón de 70 años. Peso ${weight}. TA 120/80 mmHg.`;
    const entry = buildClinicalHistory(pasted(text)).reconciliation.weight;
    expect(entry).toMatchObject({ status: 'conflicted', value: null, calcAllowed: false, needsReview: true });
    expect(entry.observations.map(observation => observation.written)).toEqual([weight]);
    const facts = plan(text);
    expect(facts.values.weight).toBeUndefined();
    expect(facts.needsReview).toContain('weight');
  });
  it.each(['Varón de 70 años. Peso 72.5 kg. TA 120/80 mmHg.', 'Varón de 70 años. TA 120/80, 72.5 kg.', 'Varón de 70 años. DM2. 72.5 kg.', 'Ingreso 22/12/2026. 72.5 kg.', 'Habitación 12\n72.5 kg'])('%j still offers 72.5 kg', text => {
    expect(offeredWeight(buildClinicalHistory(pasted(text)).reconciliation.weight)).toBe(72.5);
    // The episode offers it too, with or without a weight label, and holds nothing else meanwhile.
    expect(offeredWeight(plan(text).reconciliation.weight!)).toBe(72.5);
    expect(plan(text).values.weight).toBeUndefined();
    expect(plan(text).conflicts).not.toContain('weight');
    expect(plan(text).needsReview).not.toContain('weight');
  });
  it('the clinician resolves a split fragment by editing it', () => {
    const state = pasted('Varón de 70 años. Peso 72. 5 kg. TA 120/80 mmHg.');
    const key = buildClinicalHistory(state).reconciliation.weight.observations[0]!.sourceId;
    expect(offeredWeight(buildClinicalHistory(setOverride(state, key, { text: 'Peso 72.5 kg.' })).reconciliation.weight)).toBe(72.5);
  });
});
