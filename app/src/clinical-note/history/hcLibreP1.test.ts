/**
 * HC-LIBRE P1 (issue #208, Work receipt 05/12/2026): extraction from ONE free-text box written in any order. FICTITIOUS data only.
 * Positive and negative checks: structure, exact figures and units, negation vs uncertainty, family vs own history, current vs
 * stopped medication, pending vs performed tests, corrections, batches, invalidation; nothing invented.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc, type IntegrationState } from '../integration/engine';
import { buildClinicalHistory, type ClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';
import { reviewHash, toPlanInput } from './contract';
import { P1_FULL_BATCHES, P1_RUN_ON } from './__fixtures__/hcCase';

const stateOf = (texts: string[]): IntegrationState =>
  texts.reduce((state, text, index) => upsertDoc(state, makeDoc({ id: `b${index + 1}`, name: `Aportación ${index + 1}`, kind: 'paste', text })), emptyState());
const entries = (history: ClinicalHistory) => [...Object.values(history.sections).flat(), ...history.vitals, ...history.unclassified];
const of = (history: ClinicalHistory, section: string) => entries(history).filter(entry => entry.section === section).map(entry => entry.text);
const rowOf = (history: ClinicalHistory, key: string) => history.labs.find(row => row.key === key);

describe('HC-LIBRE P1 · run-on free text', () => {
  const history = buildClinicalHistory(stateOf([P1_RUN_ON]));
  const rendered = renderHistory(history, { language: 'es', withSources: false });

  it('places every clause of a headingless comma sentence, as an exact fragment', () => {
    expect(history.demographics.age.map(entry => entry.value)).toEqual(['53']);
    expect(history.demographics.sex.map(entry => entry.value)).toEqual(['F']);
    expect(of(history, 'chief')).toEqual(['consulta por disnea desde ayer']);
    expect(of(history, 'pmh')).toEqual(['antecedentes de asma']);
    expect(of(history, 'allergies')).toEqual(['alergia a penicilina']);
    expect(of(history, 'meds')).toEqual(['toma metformina']);
    expect(of(history, 'exam')).toEqual(['exploración con sibilancias']);
    expect(of(history, 'evolution')).toEqual(['evolución favorable.']);
    expect(rowOf(history, 'hb')?.values.map(value => `${value.value} ${value.unit}`)).toEqual(['12 g/dL']);
    expect(history.studies.map(study => [study.modality, study.text, study.pending])).toEqual([
      ['ecg', 'ECG sin cambios', false], ['xray', 'Rx tórax sin infiltrado', false], ['ct', 'TC pendiente', true], ['ultrasound', 'POCUS sin derrame', false]]);
    expect(history.unclassified).toEqual([]);
    for (const entry of entries(history)) expect(P1_RUN_ON).toContain(entry.text);
  });

  it('shows a pending CT as pending, never as a reported result, and free text never as an official report', () => {
    expect(rendered).toContain('- TC pendiente (pendiente: no consta realización ni resultado)');
    expect(rendered).not.toMatch(/TC pendiente \(texto aportado/);
    expect(rendered).toContain('- Rx tórax sin infiltrado (texto aportado del resultado; no es un informe oficial)');
    expect(rendered).not.toMatch(/\((?:informe oficial|texto del informe aportado)/);
  });

  it('negative: without narrative mode the conservative integration keeps the sentence whole (gold corpus behaviour)', () => {
    const note = integrate(stateOf([P1_RUN_ON]));
    expect(note.items).toHaveLength(1);
  });
});

describe('HC-LIBRE P1 · complete case in three batches', () => {
  const state = stateOf(P1_FULL_BATCHES);
  const history = buildClinicalHistory(state);
  const rendered = renderHistory(history, { language: 'es', withSources: false });
  const inputs = P1_FULL_BATCHES.join('\n');

  it('keeps family history, habits and surgery apart from the patient own history', () => {
    expect(of(history, 'pmh')).toEqual(['hipertensión arterial, fibrilación auricular']);
    expect(of(history, 'pmh_surgical')).toEqual(['histerectomía en 2010.']);
    expect(of(history, 'pmh_family')).toEqual(['Madre con cáncer de mama.', 'Su hermano tiene diabetes.']);
    expect(of(history, 'habits')).toEqual(['No fuma.']);
    expect(rendered).not.toContain('hipertensión arterial, fibrilación auricular (antecedente, no actual)');
  });

  it('separates current from previous or stopped medication and asks about the contradictory drug', () => {
    const meds = history.sections.allergies_meds.filter(entry => entry.section === 'meds');
    expect(meds.filter(entry => entry.medStatus === 'current').map(entry => entry.text)).toEqual(['apixabán 5 mg cada 12 h', 'bisoprolol 2,5 mg/día.']);
    expect(meds.filter(entry => entry.medStatus === 'past').map(entry => entry.text)).toEqual(['Tomaba amiodarona hasta 2022.', 'Suspendió el apixabán hace 4 días por gingivorragia.']);
    expect(rendered).toContain('Medicación previa o suspendida (no actual):\n- Tomaba amiodarona hasta 2022.');
    expect(rendered).toContain('¿Toma actualmente apixabán? Consta como habitual y como suspendido.');
  });

  it('distinguishes negation from uncertainty in the present illness', () => {
    const hpi = history.sections.hpi;
    expect(hpi.find(entry => entry.text === 'Niega fiebre.')?.negated).toBe(true);
    expect(hpi.find(entry => entry.text === 'No refiere hemoptisis.')?.negated).toBe(true);
    const syncope = hpi.find(entry => entry.text.startsWith('Posible síncope'));
    expect(syncope?.negated).toBe(false);
    expect(syncope?.certainty).toBe('suspected');
  });

  it('keeps vital signs, examination, treatment and evolution in their own sections', () => {
    expect(history.vitals.map(entry => entry.text)).toEqual(['TA 104/62 mmHg, FC 118 lpm, FR 26 rpm, SatO2 89% basal, Tª 37,4 ºC.', 'Peso 62 kg.', 'Peso 68 kg.']);
    expect(of(history, 'exam')).toEqual(['Taquipneica, crepitantes en base derecha, sin edemas, pantorrilla derecha empastada.']);
    expect(of(history, 'treatments_given')).toEqual(['Se administra oxígeno en gafas nasales a 2 L/min y paracetamol 1 g iv.']);
    expect(of(history, 'evolution')).toEqual(['A las 2 h SatO2 94% con O2, FC 102 lpm.']);
    expect(history.studies.map(study => study.modality)).toEqual(['ecg', 'xray', 'ct']);
    expect(history.studies.find(study => study.modality === 'ct')?.pending).toBe(true);
  });

  it('keeps figures and units exact, a serial trend, and a later correction with what it replaces', () => {
    expect(rowOf(history, 'hb')?.values.map(value => `${value.value} ${value.unit}`)).toEqual(['11,9 g/dL']);
    expect(rowOf(history, 'leuc')?.values.map(value => `${value.value} ${value.unit}`)).toEqual(['12,8 10^3/µL']);
    expect(rowOf(history, 'creat')?.values.map(value => [value.value, value.replaced, Boolean(value.correction)])).toEqual([['1,4', true, false], ['1,6', false, true]]);
    expect(rendered).toContain('1,4 mg/dL (ref. aportada 0,5–1,1; por encima del intervalo aportado) (sustituido por una corrección posterior) · 1,6 mg/dL (valor corregido)');
    expect(rendered).toMatch(/Troponina: 48 ng\/L · 52 ng\/L \[3 h\]; Tendencia calculada de los valores documentados: 48 → 52 ng\/L \(ascenso\)/);
    expect(history.conflicts.some(conflict => conflict.code === 'lab_value_undated_conflict')).toBe(false);
    for (const number of rendered.split('\n').slice(4).join(' ').replace(/\b(?:aportación)\s+\d+/g, '').match(/\d+(?:[.,]\d+)?/g) ?? []) expect(inputs).toContain(number);
  });

  it('asks only clinically necessary questions and keeps every conflicting version', () => {
    expect(rendered).toContain('- ¿Qué cifra exacta tiene Dímero D («4.850»)?');
    expect(rendered).toContain('- ¿Cuál es el peso actual (62 kg / 68 kg)?');
    expect(rendered).toContain('Dímero D: 4.850 ng/mL');
    expect(history.unclassified).toEqual([]);
  });

  it('integrates a repeated batch without duplicates and invalidates a review when a new batch changes the history', () => {
    const repeated = buildClinicalHistory(upsertDoc(state, makeDoc({ id: 'b4', name: 'Aportación 4', kind: 'paste', text: P1_FULL_BATCHES[1] ?? '' })));
    expect(rowOf(repeated, 'creat')?.values.filter(value => value.value === '1,6')).toHaveLength(1);
    const reviewed = toPlanInput(history, { episode: 'ep-l1', version: history.version, hash: reviewHash(history) }, 'ep-l1');
    expect(reviewed.receipt.reviewed).toBe(true);
    const changed = buildClinicalHistory(upsertDoc(state, makeDoc({ id: 'b5', name: 'Aportación 5', kind: 'paste', text: 'FC 96 lpm a las 4 h.' })));
    expect(changed.version).not.toBe(history.version);
    expect(toPlanInput(changed, { episode: 'ep-l1', version: history.version, hash: reviewHash(history) }, 'ep-l1').receipt).toMatchObject({ reviewed: false, rejection: 'version_mismatch' });
  });
});

describe('HC-LIBRE P1 · negative checks', () => {
  it('absence is not normality: no allergy line means «not documented», never «no allergies»', () => {
    const rendered = renderHistory(buildClinicalHistory(stateOf(['Varón de 40 años que acude por tos.'])), { language: 'es', withSources: false });
    expect(rendered).toContain('Alergias: no consta (no se ha documentado; no equivale a «sin alergias»).');
  });

  it('a single-topic comma sentence is not split, and decimal commas never cut a value', () => {
    const history = buildClinicalHistory(stateOf(['Dolor torácico opresivo, irradiado a brazo izquierdo, con sudoración. Hb 11,9 g/dL, plaquetas 198 10^3/µL.']));
    expect(of(history, 'hpi')).toEqual(['Dolor torácico opresivo, irradiado a brazo izquierdo, con sudoración.']);
    expect(rowOf(history, 'hb')?.values.map(value => value.value)).toEqual(['11,9']);
  });

  it('a family member disease is never the patient own history, and a current chronic disease is not marked as past', () => {
    const history = buildClinicalHistory(stateOf(['Antecedentes: diabetes tipo 2 desde hace 10 años. Padre con cardiopatía isquémica.']));
    expect(of(history, 'pmh_family')).toEqual(['Padre con cardiopatía isquémica.']);
    expect(of(history, 'pmh')).toEqual(['diabetes tipo 2 desde hace 10 años.']);
    expect(renderHistory(history, { language: 'es', withSources: false })).not.toContain('(antecedente, no actual)');
  });

  it('a study with a written result is not called pending', () => {
    const history = buildClinicalHistory(stateOf(['TC craneal: sin hallazgos agudos.']));
    expect(history.studies.map(study => study.pending)).toEqual([false]);
  });
});
