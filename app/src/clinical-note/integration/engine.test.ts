import { describe, expect, it } from 'vitest';
import { planFieldApplication } from './reports';
import { INTEGRATION_COPY } from '../integrationCopy';
import { addManual, emptyState, integrate, makeDoc, removeDoc, setOverride, sourceContext, suggestScope, upsertDoc, verifyProposals, type IntegrationState } from './engine';

const stateOf = (...texts: string[]): IntegrationState => texts.reduce((state, text, index) =>
  upsertDoc(state, makeDoc({ id: `d${index + 1}`, name: `doc ${index + 1}`, kind: 'text', text })), emptyState());
const keyOf = (state: IntegrationState, fragment: string) => integrate(state).items.find(item => item.raw.includes(fragment))!.key;

describe('extraction is literal and traceable', () => {
  it('copies fragments of the source and resolves each one back to its exact place', () => {
    const state = stateOf('Fecha: 12/11/2026\nMotivo de consulta: disnea\nAlergias: penicilina\nTA 120/80 FC 90 FR 18\nPlan: ingreso');
    const note = integrate(state);
    expect(note.items.length).toBeGreaterThan(3);
    for (const item of note.items) {
      expect(state.docs[0]!.text.slice(item.start, item.end)).toBe(item.raw);
      expect(sourceContext(state, item.sources[0]!)?.quote).toBe(item.raw);
    }
  });

  it('keeps numbers and units exactly as written and never converts them', () => {
    const note = integrate(stateOf('Analítica: Hb 9,8 g/L, creatinina 150 µmol/L, glucosa 6,1 mmol/L'));
    const facts = note.items.flatMap(item => item.facts).map(fact => `${fact.name} ${fact.value} ${fact.unit}`);
    expect(facts).toEqual(expect.arrayContaining(['Hb 9,8 g/l', 'Creatinina 150 µmol/l', 'Glucosa 6,1 mmol/l']));
  });

  it.each([
    ['medicacion de prueba sin pauta', 'habitual'],
    ['fármaco (pauta no consta en la prescripción previa)', 'habitual'],
    ['se prescribe fármaco (pauta no consta en la prescripción previa)', 'prescribed'],
    ['fármaco (no consta la pauta)', 'habitual'],
    ['fármaco (pauta no documentada)', 'habitual'],
    ['fármaco (sin pauta indicada)', 'habitual'],
    ['se pauta fármaco (sin pauta de mantenimiento)', 'prescribed'],
  ])('preserves the literal medication and distinguishes undocumented regimen wording from a prescription: %s', (body, status) => {
    const state = stateOf(`Tratamiento habitual: ${body}`);
    const note = integrate(state);
    const entry = note.items.find(item => item.section === 'meds')!;
    expect(entry.med).toMatchObject({ status, dose: null, freq: null });
    expect(sourceContext(state, entry.sources[0]!)?.quote).toBe(body);
    const fields = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
    const result = planFieldApplication(note, fields, INTEGRATION_COPY.es.sections);
    expect(result.next.meds).toBe(status === 'habitual' ? body : '');
    expect(status === 'habitual' ? result.applied : result.noTarget).toContain(entry.key);
  });

  it('does not read an absent section as a normal finding', () => {
    const note = integrate(stateOf('Motivo de consulta: mareo\nPlan: observación'));
    expect(note.missing).toEqual(expect.arrayContaining(['exam', 'vitals', 'labs', 'allergies']));
    expect(note.items.map(item => item.text).join(' ')).not.toMatch(/normal|sin alteraciones/i);
  });

  it('keeps negations attached to the finding they negate', () => {
    const note = integrate(stateOf('Enfermedad actual: niega dolor torácico y sin fiebre'));
    const item = note.items[0]!;
    expect(item.text).toBe('niega dolor torácico y sin fiebre');
    expect(item.negated).toBe(true);
    expect(item.negations).toEqual(expect.arrayContaining(['dolor toracico y', 'fiebre'].map(term => expect.stringContaining(term.split(' ')[0]!))));
  });

  it('starts a separate administered-treatment section at its plural Spanish heading', () => {
    const note = integrate(stateOf('Valoración médica: incertidumbre sintética; sin diagnóstico confirmado.\nTratamientos administrados: no documentados.\nMedicación habitual: no consta.'));
    expect(note.items.map(({ section, text }) => [section, text])).toEqual([
      ['assessment', 'incertidumbre sintética; sin diagnóstico confirmado.'],
      ['treatments_given', 'no documentados.'],
      ['meds', 'no consta.'],
    ]);
  });

  it('keeps direct identifiers out of the structured note and says so', () => {
    const note = integrate(stateOf('Nombre: PACIENTE SINTETICO\nNHC: 55555\nMotivo de consulta: cefalea'));
    expect(note.items.map(item => item.raw)).toEqual(['cefalea']);
    expect(note.flags.some(flag => flag.code === 'identifier_excluded')).toBe(true);
  });

  it('merges identical lines from different documents keeping both sources', () => {
    const note = integrate(stateOf('Alergias: penicilina', 'Alergias: penicilina'));
    expect(note.items).toHaveLength(1);
    expect(note.items[0]!.sources.map(source => source.docId).sort()).toEqual(['d1', 'd2']);
    expect(note.flags.some(flag => flag.code === 'duplicate_merged')).toBe(true);
  });

  it('does not add a document that is a scan to the text and flags it', () => {
    const state = upsertDoc(emptyState(), makeDoc({ id: 's', name: 'scan', kind: 'pdf', text: '', scanned: true }));
    const note = integrate(state);
    expect(note.items).toHaveLength(0);
    expect(note.flags.map(flag => flag.code)).toContain('scanned_no_text');
  });
});

describe('medication and allergy reconciliation', () => {
  it('tells habitual, suspended, prescribed and administered apart', () => {
    const note = integrate(stateOf(`Tratamiento habitual: metformina 850 mg c/12h, enalapril suspendido por tos
Se administró ondansetrón 4 mg IV
Plan: iniciar amoxicilina 500 mg c/8h`));
    const status = Object.fromEntries(note.items.filter(item => item.med).map(item => [item.med!.drug, item.med!.status]));
    expect(status).toMatchObject({ metformina: 'habitual', enalapril: 'suspended', ondansetrón: 'administered', amoxicilina: 'prescribed' });
  });

  it('flags different habitual doses of the same drug across documents', () => {
    const note = integrate(stateOf('Tratamiento habitual: metformina 850 mg c/12h', 'Tratamiento habitual: metformina 1000 mg c/12h'));
    expect(note.flags.some(flag => flag.code === 'med_dose_discrepancy')).toBe(true);
  });

  it('reads "no conocidas" as no known allergy and flags a contradiction with a documented allergy', () => {
    const none = integrate(stateOf('Alergias: no conocidas')).items[0]!;
    expect(none.allergy?.polarity).toBe('none');
    const note = integrate(stateOf('Alergias: penicilina', 'Alergias: sin alergias medicamentosas conocidas'));
    expect(note.flags.find(flag => flag.code === 'allergy_contradiction')?.severity).toBe('alert');
  });

  it('flags a prescribed drug that matches a documented allergen; classes only through the closed owner-approved table', () => {
    const exact = integrate(stateOf('Alergias: amoxicilina\nPlan: iniciar amoxicilina 500 mg c/8h'));
    expect(exact.flags.some(flag => flag.code === 'allergy_vs_med')).toBe(true);
    // Listed class (penicillins): escalated for review.
    const listed = integrate(stateOf('Alergias: penicilina\nPlan: iniciar amoxicilina 500 mg c/8h'));
    expect(listed.flags.some(flag => flag.code === 'allergy_vs_med')).toBe(true);
    // A class that is NOT in the closed table is never inferred.
    const unlisted = integrate(stateOf('Alergias: cefalosporinas\nPlan: iniciar cefalexina 500 mg c/8h'));
    expect(unlisted.flags.some(flag => flag.code === 'allergy_vs_med')).toBe(false);
  });
});

describe('checks that never change a value', () => {
  it('flags a missing or unexpected unit, an ambiguous number and an implausible value', () => {
    const note = integrate(stateOf('Analítica: Na 128, K 4,1 mmol/dL, leucocitos 1,234, Hb 99 g/dL'));
    const codes = note.flags.map(flag => flag.code);
    expect(codes).toEqual(expect.arrayContaining(['unit_missing', 'number_ambiguous', 'value_implausible']));
    const facts = note.items.flatMap(item => item.facts);
    expect(facts.find(fact => fact.name === 'Hb')?.value).toBe('99');
  });

  it('flags a laboratory value that differs on the same date and lists the series otherwise', () => {
    const conflict = integrate(stateOf('Fecha: 12/11/2026\nAnalítica: K 5,6 mmol/L', 'Fecha: 12/11/2026\nAnalítica: K 4,1 mmol/L'));
    expect(conflict.flags.find(flag => flag.code === 'lab_value_conflict')?.severity).toBe('alert');
    const series = integrate(stateOf('Fecha: 05/11/2026\nAnalítica: K 4,2 mmol/L', 'Fecha: 12/11/2026\nAnalítica: K 5,6 mmol/L'));
    expect(series.flags.some(flag => flag.code === 'lab_value_conflict')).toBe(false);
    expect(series.series.find(entry => entry.key === 'k')?.points.map(point => point.value)).toEqual(['4,2', '5,6']);
  });

  it('marks a dated result older than the episode as outdated', () => {
    const note = integrate(stateOf('Fecha: 12/11/2026\nAnalítica: Hb 11,0 g/dL (01/11/2026)'));
    expect(note.flags.some(flag => flag.code === 'outdated')).toBe(true);
  });

  it('warns about a possible contradiction between a negation and an affirmation of the same finding', () => {
    const note = integrate(stateOf('Enfermedad actual: refiere fiebre desde ayer\nExploración: niega fiebre'));
    expect(note.flags.some(flag => flag.code === 'negation_contradiction')).toBe(true);
  });
});

describe('another patient', () => {
  const a = 'Nombre: PACIENTE UNO\nNHC: 111\nVarón de 70 años\nExploración: sin hallazgos';
  const b = 'Nombre: PACIENTE DOS\nNHC: 222\nMujer de 30 años\nExploración: cefalea';
  it('blocks until the clinician confirms or removes the document', () => {
    const state = stateOf(a, b);
    expect(integrate(state).blocking).toBe(true);
    expect(integrate({ ...state, referenceDocId: 'd1', confirmedDocIds: ['d2'] }).blocking).toBe(false);
    expect(integrate(removeDoc(state, 'd2')).blocking).toBe(false);
  });
  it('does not accuse consistent documents', () => {
    expect(integrate(stateOf(a, a.replace('sin hallazgos', 'estable'))).flags.some(flag => flag.code === 'patient_mismatch')).toBe(false);
  });
});

describe('the clinician keeps control', () => {
  const base = 'Motivo de consulta: disnea\nAlergias: penicilina\nPlan: ingreso';
  it('keeps edits, deletions, moves and manual items when more information is added', () => {
    let state = stateOf(base);
    state = setOverride(state, keyOf(state, 'penicilina'), { text: 'penicilina (anafilaxia, confirmada por el médico)' });
    state = setOverride(state, keyOf(state, 'disnea'), { section: 'hpi' });
    state = addManual(state, 'exam', 'auscultación revisada por el médico');
    const before = integrate(state).items.map(item => `${item.section}:${item.text}`);
    state = upsertDoc(state, makeDoc({ id: 'd2', name: 'nuevo informe', kind: 'text', text: 'Analítica: Hb 12,1 g/dL' }));
    const after = integrate(state).items.map(item => `${item.section}:${item.text}`);
    for (const line of before) expect(after).toContain(line);
    expect(after).toContain('labs:Hb 12,1 g/dL');
  });

  it('deleting an item hides it without losing the correction record, and restoring brings it back', () => {
    let state = stateOf(base);
    const key = keyOf(state, 'ingreso');
    state = setOverride(state, key, { deleted: true });
    expect(integrate(state).items.some(item => item.key === key)).toBe(false);
    state = setOverride(state, key, { deleted: false });
    expect(integrate(state).items.some(item => item.key === key)).toBe(true);
  });

  it('keeps a correction whose source disappeared and lists it instead of dropping it', () => {
    let state = stateOf(base);
    state = setOverride(state, keyOf(state, 'penicilina'), { text: 'penicilina (corregido)' });
    state = upsertDoc(state, makeDoc({ id: 'd1', name: 'doc 1', kind: 'text', text: 'Motivo de consulta: disnea' }));
    const note = integrate(state);
    expect(note.orphans).toHaveLength(1);
    expect(Object.keys(state.overrides)).toHaveLength(1);
    expect(note.flags.some(flag => flag.code === 'orphan_correction')).toBe(true);
  });

  it('moving a block of text elsewhere in the document keeps its correction', () => {
    let state = stateOf(base);
    state = setOverride(state, keyOf(state, 'penicilina'), { text: 'penicilina (corregido)' });
    state = upsertDoc(state, makeDoc({ id: 'd1', name: 'doc 1', kind: 'text', text: `Hola\n\n${base}` }));
    expect(integrate(state).items.some(item => item.text === 'penicilina (corregido)')).toBe(true);
    expect(integrate(state).orphans).toHaveLength(0);
  });
});

describe('optional semantic engine contract', () => {
  it('accepts only proposals whose quote exists verbatim in the document', () => {
    const docs = [makeDoc({ id: 'd1', name: 'x', kind: 'text', text: 'Paciente con disnea y fiebre desde ayer' })];
    const result = verifyProposals(docs, [
      { docId: 'd1', section: 'hpi', quote: 'disnea y fiebre desde ayer' },
      { docId: 'd1', section: 'diagnoses', quote: 'neumonía' },
      { docId: 'zz', section: 'hpi', quote: 'disnea' },
    ]);
    expect(result.accepted.map(proposal => docs[0]!.text.slice(proposal.start, proposal.end))).toEqual(['disnea y fiebre desde ayer']);
    expect(result.rejected).toHaveLength(2);
  });
});

describe('details found in the browser demonstration', () => {
  it('recognises the ASCII spelling of microlitre units without altering the value', () => {
    const note = integrate(stateOf('Analítica: Leucocitos 15,8 x10^3/uL, Hb 12,1 g/dL'));
    expect(note.flags.some(flag => flag.code === 'unit_missing')).toBe(false);
    expect(note.items[0]!.facts.find(fact => fact.name === 'Leucocitos')).toMatchObject({ value: '15,8', unit: '10^3/µl' });
  });

  it('shows a drug exactly as written, accents included', () => {
    const note = integrate(stateOf('Tratamiento habitual: apixabán 5 mg c/12h'));
    expect(note.meds[0]!.display).toBe('apixabán');
  });

  it('suggests "earlier report" only for a document clearly older than the current episode', () => {
    const state = stateOf('Fecha: 12/11/2026\nMotivo de consulta: disnea');
    const old = makeDoc({ id: 'o', name: 'old', kind: 'text', text: 'Fecha: 03/03/2025\nAnalítica: Hb 13,0 g/dL' });
    const recent = makeDoc({ id: 'r', name: 'recent', kind: 'text', text: 'Fecha: 10/11/2026\nAnalítica: Hb 12,1 g/dL' });
    const undated = makeDoc({ id: 'u', name: 'undated', kind: 'text', text: 'Analítica: Hb 12,1 g/dL' });
    expect(suggestScope(state, old)).toBe('prior');
    expect(suggestScope(state, recent)).toBe('current');
    expect(suggestScope(state, undated)).toBe('current');
    expect(suggestScope(emptyState(), old, 'Fecha: 12/11/2026\nMotivo: x')).toBe('prior');
  });
});
