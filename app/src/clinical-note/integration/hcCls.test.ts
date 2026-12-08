/**
 * HC-CLS-01..04 (06/12/2026, encargo PR220): four focal extraction defects. Positive cases, ES/PT negations, adversarial
 * controls and a multi-batch note. Every fragment must be an exact substring of the immutable original. Synthetic data only.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc, type IntegratedNote, type IntegrationState, type Item } from './engine';
import { planFieldApplication } from './reports';
import { buildClinicalHistory } from '../history/clinicalHistory';
import { renderHistory } from '../history/historyDocument';
import { planInputGate, reviewHash, toPlanInput } from '../history/contract';
import type { NoteField } from '../textStructuring';
import type { Section } from './terms';

const stateOf = (texts: string[]): IntegrationState =>
  texts.reduce((state, text, index) => upsertDoc(state, makeDoc({ id: `b${index + 1}`, name: `Aportación ${index + 1}`, kind: 'paste', text })), emptyState());
const MODES = [{ label: 'note (conservative)', options: {} }, { label: 'history (narrative)', options: { narrative: true } }] as const;
const literal = (state: IntegrationState, item: Item) => item.sources.every(source => state.docs.find(doc => doc.id === source.docId)!.text.slice(source.start, source.end) === item.raw);
const bySection = (note: IntegratedNote, section: Section) => note.items.filter(item => item.section === section);
const CLS01 = 'Paciente con HTA y DM2 en tratamiento habitual con metformina 850 mg/12 h.';
const CLS02 = 'Hb 13,8 g/dL. ECG: ritmo sinusal, sin alteraciones agudas.';
const CLS03 = 'ClCr 60 mL/min';
const CLS04 = 'Acude por disnea súbita de tres horas de evolución.';

describe.each(MODES)('HC-CLS · $label', ({ options }) => {
  it('HC-CLS-01: HTA and DM2 become history, metformin a habitual drug with its literal dose, no duplication', () => {
    const state = stateOf([CLS01]);
    const note = integrate(state, options);
    expect(bySection(note, 'pmh').map(item => item.raw)).toEqual(['HTA', 'DM2']);
    const meds = bySection(note, 'meds');
    expect(meds.map(item => item.raw)).toEqual(['metformina 850 mg/12 h.']);
    expect(meds[0]!.med).toMatchObject({ status: 'habitual' });
    expect(meds[0]!.med?.drug?.toLowerCase()).toContain('metformina');
    expect(meds[0]!.med?.dose).toMatch(/850\s*mg/);
    expect(note.items.every(item => literal(state, item))).toBe(true);
    expect(note.items.filter(item => /metformina/i.test(item.raw))).toHaveLength(1);
    expect(bySection(note, 'unassigned')).toHaveLength(0);
  });

  it('HC-CLS-02: Hb in the laboratory, the ECG in its own section; never inside the haemogram fragment', () => {
    for (const text of [CLS02, 'Analítica: Hb 13,8 g/dL. ECG: ritmo sinusal.', 'Hb 13,8 g/dL, ECG: ritmo sinusal.', 'Hb 13,8 g/dL ECG: ritmo sinusal.']) {
      const state = stateOf([text]);
      const note = integrate(state, options);
      const labs = bySection(note, 'labs');
      expect(labs, text).toHaveLength(1);
      expect(labs[0]!.facts.map(fact => [fact.key, fact.value, fact.unit])).toEqual([['hb', '13,8', 'g/dl']]);
      expect(labs[0]!.raw).not.toMatch(/ecg|ritmo/i);
      expect(bySection(note, 'ecg').map(item => item.raw.replace(/^ECG:?\s*/, ''))).toEqual([text.slice(text.indexOf('ritmo'))]);
      expect(note.items.every(item => literal(state, item))).toBe(true);
    }
  });

  it('HC-CLS-03: «ClCr 60 mL/min» is a creatinine clearance (value, unit, provenance), never a drug nor a creatinine', () => {
    const state = stateOf([CLS03]);
    const note = integrate(state, options);
    expect(note.items).toHaveLength(1);
    const [item] = note.items;
    expect(item!.section).toBe('labs');
    expect(item!.med).toBeNull();
    expect(item!.facts.map(fact => [fact.key, fact.value, fact.unit])).toEqual([['clcr', '60', 'ml/min']]);
    expect(literal(state, item!)).toBe(true);
    expect(note.meds).toHaveLength(0);
  });

  it('HC-CLS-04: «Acude por…» populates the reason for consultation, not the history', () => {
    const note = integrate(stateOf([CLS04]), options);
    expect(note.items.map(item => [item.section, item.raw])).toEqual([['chief', CLS04]]);
  });
});

describe('HC-CLS · negatives and adversarial controls', () => {
  const sections = (text: string, options = {}) => integrate(stateOf([text]), options).items.map(item => [item.section, item.raw]);

  it.each([
    ['ES negation', 'Paciente sin HTA ni DM2 en tratamiento con metformina 850 mg/12 h.'],
    ['PT negation', 'Doente sem HTA nem DM2 em tratamento com metformina 850 mg/12 h.'],
    ['uncertainty', 'Paciente con posible HTA en tratamiento con enalapril 10 mg/24 h.'],
    ['past exposure', 'Paciente con FA en tratamiento previo con apixabán 5 mg/12 h.'],
    ['stopped', 'Paciente con FA en tratamiento con apixabán hasta 2025, suspendido.'],
  ])('%s: the sentence is not split and no current drug is created', (_label, text) => {
    for (const options of [{}, { narrative: true }]) {
      const note = integrate(stateOf([text]), options);
      expect(note.items.map(item => item.raw)).toEqual([text]);
      expect(note.items.some(item => item.section === 'meds' && item.med?.status === 'habitual' && item.raw !== text)).toBe(false);
    }
  });

  it('PT positive: «Doente com HTA e DM2 em tratamento habitual com metformina…»', () => {
    expect(sections('Doente com HTA e DM2 em tratamento habitual com metformina 850 mg/12 h.')).toEqual([['pmh', 'HTA'], ['pmh', 'DM2'], ['meds', 'metformina 850 mg/12 h.']]);
  });

  it('a non-acronym diagnosis is kept as one literal fragment (no lexical guessing)', () => {
    expect(sections('Paciente con insuficiencia cardiaca y renal en tratamiento con furosemida 40 mg/24 h.'))
      .toEqual([['pmh', 'insuficiencia cardiaca y renal'], ['meds', 'furosemida 40 mg/24 h.']]);
  });

  it('a run-on dictation keeps its validated behaviour (ECG and imaging are not cut out of it)', () => {
    const run = 'Mujer de 53 años, antecedentes de asma, Hb 12 g/dL, ECG sin cambios, Rx tórax sin infiltrado.';
    expect(integrate(stateOf([run])).items).toHaveLength(1);
  });

  it('indexed eGFR is never turned into ClCr; an indexed unit written after ClCr is not claimed; creatinine stays creatinine', () => {
    const facts = (text: string) => integrate(stateOf([text])).items.flatMap(item => item.facts.map(fact => [fact.key, fact.value, fact.unit]));
    expect(facts('FGe 60 mL/min/1,73 m2').some(([key]) => key === 'clcr')).toBe(false);
    expect(facts('ClCr 60 mL/min/1,73 m2')).toEqual([['clcr', '60', null]]);
    expect(facts('Aclaramiento de creatinina 45 mL/min.')).toEqual([['clcr', '45', 'ml/min']]);
    expect(facts('Creatinina 1,2 mg/dL.')).toEqual([['creat', '1,2', 'mg/dl']]);
  });

  it('«Acude hoy por…» keeps its validated present-illness destination; a negated or questioned arrival is not a reason', () => {
    expect(sections('Acude hoy por cefalea desde hace unas horas.', { narrative: true })[0]?.[0]).toBe('hpi');
    expect(sections('No acude por dolor torácico.').some(([section]) => section === 'chief')).toBe(false);
    expect(sections('¿Acude por disnea?').some(([section]) => section === 'chief')).toBe(false);
  });

  it('an arrival sentence with pertinent negatives stays present illness in note and quick paste; the history shows it in both sections, once as reference', () => {
    for (const [text, language, label] of [
      ['Acude por dolor torácico opresivo desde hace 2 h, niega disnea.', 'es', 'misma frase que el motivo de consulta'],
      ['Vem por dispneia desde ontem, sem febre.', 'pt', 'mesma frase do motivo de consulta'],
    ] as const) {
      for (const options of [{}, { quickPasteId: 'b1' }]) expect(sections(text, options), text).toEqual([['hpi', text]]);
      expect(sections(text, { narrative: true }), text).toEqual([['chief', text]]); // pre-existing narrative rule, unchanged
      const rendered = renderHistory(buildClinicalHistory(stateOf([text])), { language, withSources: false });
      expect(rendered).toContain(`- ${text} (${label})`);
      expect(rendered.split(text)).toHaveLength(3);
    }
  });

  it('«Acude hoy por…» kept in the present illness is referenced as the reason in the history, never «No consta»', () => {
    const text = 'Acude hoy por cefalea desde hace unas horas.';
    const history = buildClinicalHistory(stateOf([text]));
    expect(history.sections.chief).toEqual([]);
    expect(history.chiefFromHpi?.map(entry => entry.text)).toEqual([text]);
    expect(history.sectionStatus.chief).toBe('documented');
    const rendered = renderHistory(history, { language: 'es', withSources: false });
    expect(rendered).toContain(`2. MOTIVO DE CONSULTA\n- ${text} (misma frase que la enfermedad actual)`);
    expect(renderHistory(history, { language: 'pt', withSources: false })).toContain('(mesma frase da doença atual)');
    expect(buildClinicalHistory(stateOf(['No acude por cefalea.'])).chiefFromHpi ?? []).toEqual([]);
  });
});

describe('HC-CLS · history, note fields and multi-batch note', () => {
  const ALL = `Varón de 64 años. ${CLS04} ${CLS01} ${CLS02} ${CLS03}.`;

  it('history: four sections populated, no «No consta» where documented, no literal medication duplicated in the history', () => {
    const history = buildClinicalHistory(stateOf([ALL]));
    const text = renderHistory(history, { language: 'es', withSources: false });
    expect(history.sections.chief.map(entry => entry.text)).toEqual([CLS04]);
    expect(history.sections.background.map(entry => entry.text)).toEqual(['HTA', 'DM2']);
    expect(history.sections.allergies_meds.filter(entry => entry.section === 'meds').map(entry => entry.text)).toEqual(['metformina 850 mg/12 h.']);
    expect(history.medMentions).toEqual([]);
    expect(history.labs.map(row => [row.panel, row.key, row.values.map(value => `${value.value} ${value.unit}`)])).toEqual([['cbc', 'hb', ['13,8 g/dL']], ['renal', 'clcr', ['60 mL/min']]]);
    expect(history.studies.map(study => [study.modality, study.text])).toEqual([['ecg', 'ritmo sinusal, sin alteraciones agudas.']]);
    expect(history.unclassified).toEqual([]);
    expect(history.sectionStatus.hpi).toBe('documented');
    expect(text).toContain(`5. ENFERMEDAD ACTUAL\n- ${CLS04} (misma frase que el motivo de consulta)`);
    expect(text).not.toMatch(/2\. MOTIVO DE CONSULTA\nNo consta/);
    expect(text.match(/metformina/g)).toHaveLength(1);
    expect(renderHistory(history, { language: 'pt', withSources: false })).toContain('(mesma frase do motivo de consulta)');
  });

  it('note path: chief, history and habitual medication reach their own fields; ClCr reaches no medication field', () => {
    const empty = { chief: '', hpi: '', pmh: '', allergies: '', meds: '', exam: '', problems: '', plan: '' } as Record<NoteField, string>;
    const labels = new Proxy({}, { get: (_target, key) => String(key) }) as Record<Section, string>;
    const { next } = planFieldApplication(integrate(stateOf([ALL])), empty, labels);
    expect(next.chief).toContain(CLS04);
    expect(next.pmh).toMatch(/HTA[\s\S]*DM2/);
    expect(next.meds).toBe('metformina 850 mg/12 h.');
    expect(next.meds).not.toMatch(/ClCr/);
  });

  it('multi-batch: a later correction keeps both batches, its own provenance and the gate closed', () => {
    const state = stateOf([ALL, 'Corrección: ClCr 55 mL/min.']);
    const history = buildClinicalHistory(state);
    const clcr = history.labs.find(row => row.key === 'clcr');
    expect(clcr?.values.map(value => [value.value, value.provenance.batch, value.correction ?? false])).toEqual([['60', 1, false], ['55', 2, true]]);
    const input = toPlanInput(history, { episode: 'ep-cls', version: history.version, hash: reviewHash(history) }, 'ep-cls');
    expect(planInputGate(input).calculationsAllowed).toBe(false);
  });
});
