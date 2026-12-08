/**
 * Acceptance tests HC-01..HC-09 (issue #208) on FICTITIOUS cases. They guard the contract (fidelity, provenance,
 * no invention, discordance kept); they do NOT estimate accuracy on real records.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, makeDoc, setOverride, upsertDoc, type IntegrationState } from '../integration/engine';
import { buildClinicalHistory, changedSections, HC_SECTIONS, type ClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';
import { addendumConflicts } from './addendumReview';
import { hasLocalIdentifierLabel } from '../privacy';
import { HC_PLAN_CONTRACT, toPlanInput, planInputGate, reviewHash } from './contract';
import { HC01_SINGLE_PASTE, HC02_BATCHES, HC03_MIXED, HC04_BATCHES, HC07_SPARSE } from './__fixtures__/hcCase';

const stateOf = (texts: string[]): IntegrationState =>
  texts.reduce((state, text, index) => upsertDoc(state, makeDoc({ id: `b${index + 1}`, name: `Aportación ${index + 1}`, kind: 'paste', text })), emptyState());
const all = (history: ClinicalHistory) => [
  ...Object.values(history.sections).flat(), ...history.vitals, ...history.unclassified,
];
const textOf = (history: ClinicalHistory, section: keyof ClinicalHistory['sections']) => history.sections[section].map(entry => entry.text).join(' | ');
const lab = (history: ClinicalHistory, key: string) => history.labs.find(row => row.key === key);

/** Every figure printed in the document body exists in the inputs (version hash, numbering and batch labels excluded). */
function inventedNumbers(rendered: string, inputs: string[]): string[] {
  const source = inputs.join('\n').replace(/\s+/g, ' ');
  return rendered.split('\n').slice(4)
    .map(line => line.replace(/^\d+\.\s/, '').replace(/⟨[^⟩]*⟩/g, '').replace(/\b(?:aportación|entrada|batch)\s+\d+/g, ''))
    .flatMap(line => line.match(/\d+(?:[.,]\d+)?/g) ?? [])
    .filter(number => !source.includes(number));
}

describe('HC-LIBRE · free text -> structured clinical history', () => {
  it('TEST-HC-01: a headingless paste is structured into all ten sections with exact figures and nothing added', () => {
    const history = buildClinicalHistory(stateOf([HC01_SINGLE_PASTE]));
    expect(history.demographics.age.map(entry => entry.value)).toEqual(['68']);
    expect(history.demographics.sex.map(entry => entry.value)).toEqual(['M']);
    expect(textOf(history, 'chief')).toContain('acude por dolor torácico opresivo');
    expect(history.sections.background.map(entry => entry.section)).toEqual(['pmh', 'pmh', 'pmh_surgical', 'pmh_family', 'habits']);
    expect(history.sections.allergies_meds.filter(entry => entry.section === 'allergies').map(entry => entry.text)).toEqual(['Alergia a penicilina (exantema).']);
    expect(textOf(history, 'allergies_meds')).toContain('metformina 850 mg cada 12 h');
    expect(textOf(history, 'hpi')).toContain('Refiere disnea leve.');
    expect(history.vitals.map(entry => entry.text)).toEqual(['TA 158/92 mmHg, FC 104 lpm, FR 20 rpm, SatO2 95%, Tª 36,8 ºC.']);
    expect(textOf(history, 'exam')).toContain('AC rítmica sin soplos.');
    expect(lab(history, 'hb')?.values.map(value => `${value.value} ${value.unit}`)).toEqual(['13,2 g/dL']);
    expect(lab(history, 'creat')?.panel).toBe('renal');
    expect(lab(history, 'k')?.panel).toBe('electrolytes');
    expect(lab(history, 'inr')?.panel).toBe('coagulation');
    expect(history.studies.map(study => study.modality)).toEqual(['ecg', 'xray', 'ct']);
    expect(textOf(history, 'evolution')).toContain('Tras la nitroglicerina persiste dolor leve.');
    expect(textOf(history, 'assessment')).toContain('síndrome coronario agudo');
    expect(textOf(history, 'plan')).toContain('angioplastia primaria');
    expect(history.unclassified).toEqual([]);
    for (const id of HC_SECTIONS) expect(history.sectionStatus[id]).toBe('documented');
    const rendered = renderHistory(history, { language: 'es' });
    expect(inventedNumbers(rendered, [HC01_SINGLE_PASTE])).toEqual([]);
    // Provenance: every entry is an exact fragment of its batch.
    for (const entry of all(history)) for (const source of entry.provenance) expect(HC01_SINGLE_PASTE.slice(source.start, source.end)).toBe(source.quote);
  });

  it('TEST-HC-02: batches in reverse order (labs, story, ECG/imaging) are merged without loss or duplicated sections', () => {
    const history = buildClinicalHistory(stateOf(HC02_BATCHES));
    expect(history.batches.map(batch => batch.batch)).toEqual([1, 2, 3]);
    expect(lab(history, 'creat')?.values[0]).toMatchObject({ value: '1,9', unit: 'mg/dL', reference: '0,7–1,2', outOfRange: 'high' });
    expect(lab(history, 'creat')?.values[0]?.provenance.batch).toBe(1);
    expect(textOf(history, 'chief')).toContain('Mujer de 79 años traída por fiebre');
    expect(history.studies.map(study => [study.modality, study.provenance.batch])).toEqual([['ecg', 3], ['xray', 3], ['ultrasound', 3]]);
    const rendered = renderHistory(history, { language: 'es' });
    for (const heading of ['7. PRUEBAS COMPLEMENTARIAS', 'Hemograma:', 'Función renal:']) expect(rendered.split(heading).length - 1).toBe(1);
    expect(inventedNumbers(rendered, HC02_BATCHES)).toEqual([]);
    // Same history whatever the order the batches arrive in (content, not batch numbers).
    const reversed = buildClinicalHistory(stateOf([...HC02_BATCHES].reverse()));
    expect(reversed.labs.map(row => row.values.map(value => value.value))).toEqual(history.labs.map(row => row.values.map(value => value.value)));
  });

  it('TEST-HC-03: ES/PT mixture distinguishes current absence, past exposure and unknown allergies', () => {
    const history = buildClinicalHistory(stateOf([HC03_MIXED]));
    const meds = history.sections.allergies_meds.filter(entry => entry.section === 'meds');
    expect(meds.map(entry => [entry.text, entry.negated])).toEqual([['No toma anticoagulantes.', true]]);
    expect(history.note.meds).toEqual([]);
    const past = history.sections.background.find(entry => entry.text.includes('apixabán'));
    expect(past).toMatchObject({ section: 'pmh', temporality: 'past' });
    const allergy = history.sections.allergies_meds.find(entry => entry.section === 'allergies');
    expect(allergy).toMatchObject({ unknown: true, temporality: 'uncertain' });
    expect(history.note.items.find(item => item.section === 'allergies')?.allergy).toBeNull();
    expect(history.conflicts.map(conflict => conflict.code)).toContain('allergy_unknown');
    expect(history.demographics).toMatchObject({ age: [{ value: '54' }], sex: [{ value: 'F' }] });
    expect(renderHistory(history, { language: 'pt' })).toContain('desconhecido / por confirmar');
  });

  it('TEST-HC-04: contradictory weight and laterality are kept side by side with provenance and a focal question', () => {
    const history = buildClinicalHistory(stateOf(HC04_BATCHES));
    const weight = history.conflicts.find(conflict => conflict.code === 'vital_value_conflict');
    expect(weight).toMatchObject({ material: true, params: { parameter: 'weight', values: '65 kg / 75 kg' }, docIds: ['b1', 'b2'] });
    expect(history.conflicts.find(conflict => conflict.code === 'laterality_conflict')).toMatchObject({ params: { part: 'rodilla' }, material: true });
    expect(history.vitals.map(entry => entry.text)).toEqual(['Peso 65 kg.', 'Peso 75 kg.']);
    const rendered = renderHistory(history, { language: 'es' });
    expect(rendered).toContain('¿Cuál es el peso actual (65 kg / 75 kg)?');
    expect(rendered).toContain('¿Qué lado es el afectado (rodilla)?');
  });

  it('TEST-HC-05: abnormal labs grouped by panel, flagged only against the written interval, trend computed and labelled', () => {
    const history = buildClinicalHistory(stateOf([HC01_SINGLE_PASTE]));
    const troponin = lab(history, 'tn')!;
    expect(troponin.values.map(value => [value.value, value.unit, value.relative])).toEqual([['85', 'ng/L', null], ['240', 'ng/L', '3 h']]);
    expect(troponin.values[0]).toMatchObject({ reference: '0–14', outOfRange: 'high' });
    expect(troponin.trend).toEqual({ text: '85 → 240 ng/L', direction: 'up' });
    expect(lab(history, 'glu')?.values[0]).toMatchObject({ value: '210', outOfRange: 'high' });
    // No interval written -> never flagged, never "normal".
    expect(lab(history, 'hb')?.values[0]).toMatchObject({ reference: null, outOfRange: null });
    const rendered = renderHistory(history, { language: 'es' });
    expect(rendered).toContain('Tendencia calculada de los valores documentados: 85 → 240 ng/L (ascenso)');
    expect(rendered).not.toMatch(/Hb: 13,2 g\/dL \(.*(?:normal|intervalo)/);
  });

  it('TEST-HC-06: ECG, X-ray and CT reports are reproduced from text, marked as supplied reports, with no image reading', () => {
    const history = buildClinicalHistory(stateOf([HC01_SINGLE_PASTE]));
    const ct = history.studies.find(study => study.modality === 'ct')!;
    expect(ct.label).toBe('TC de tórax con contraste');
    expect(ct.text).toBe('no se observa disección aórtica ni tromboembolismo pulmonar.');
    const xray = history.studies.find(study => study.modality === 'xray')!;
    expect(xray.label).toBe('Rx tórax');
    expect(HC01_SINGLE_PASTE).toContain(xray.text);
    const rendered = renderHistory(history, { language: 'es' });
    expect(rendered).toContain('(texto aportado del resultado; no es un informe oficial, aportación 1)');
    expect(rendered).toContain('No se ha analizado ninguna imagen');
  });

  it('TEST-HC-07: omissions are "No consta"; no sex, age, negative allergies, exam or diagnosis is fabricated', () => {
    const history = buildClinicalHistory(stateOf([HC07_SPARSE]));
    expect(history.demographics).toEqual({ age: [], sex: [] });
    for (const id of ['identification', 'background', 'exam', 'tests', 'evolution', 'assessment', 'plan'] as const) expect(history.sectionStatus[id]).toBe('not_documented');
    const rendered = renderHistory(history, { language: 'es' });
    expect(rendered).toContain('Alergias: no consta (no se ha documentado; no equivale a «sin alergias»).');
    expect(rendered).not.toMatch(/sin alergias conocidas|normal|varón|mujer|\baños\b/i);
    expect(inventedNumbers(rendered, [HC07_SPARSE])).toEqual([]);
  });

  it('TEST-HC-08: an edit or a new batch changes the version, invalidates only the affected sections and keeps the original', () => {
    const base = stateOf([HC01_SINGLE_PASTE]);
    const first = buildClinicalHistory(base);
    const med = first.sections.allergies_meds.find(entry => entry.text.startsWith('enalapril'))!;
    const edited = setOverride(base, med.key, { text: 'enalapril 20 mg/día' });
    const second = buildClinicalHistory(edited);
    expect(second.version).not.toBe(first.version);
    expect(changedSections(first.sectionHashes, second.sectionHashes)).toEqual(['allergies_meds']);
    expect(second.sections.allergies_meds.find(entry => entry.key === med.key)).toMatchObject({ text: 'enalapril 20 mg/día', edited: true });
    expect(edited.docs[0]?.text).toBe(HC01_SINGLE_PASTE);
    expect(second.sections.allergies_meds.find(entry => entry.key === med.key)?.provenance[0]?.quote).toBe('enalapril 10 mg/día');
    // A repeated batch does not duplicate entries.
    const repeated = buildClinicalHistory(upsertDoc(base, makeDoc({ id: 'b2', name: 'Aportación 2', kind: 'paste', text: 'Dislipemia.' })));
    expect(repeated.sections.background.filter(entry => entry.text === 'Dislipemia.')).toHaveLength(1);
    expect(repeated.sections.background.find(entry => entry.text === 'Dislipemia.')?.provenance.map(source => source.batch)).toEqual([1, 2]);
    // Deterministic: same inputs, same version and same document.
    expect(buildClinicalHistory(base).version).toBe(first.version);
    expect(renderHistory(buildClinicalHistory(base), { language: 'es' })).toBe(renderHistory(first, { language: 'es' }));
  });

  it('TEST-HC-09: the history needs no disease or plan; the plan contract is optional, versioned and read-only', () => {
    const history = buildClinicalHistory(stateOf([HC01_SINGLE_PASTE]));
    const payload = toPlanInput(history);
    expect(payload.contract).toEqual(HC_PLAN_CONTRACT);
    expect(payload).toMatchObject({ clinical_status: 'CLINICALLY_PENDING', release: 'NO_GO_CLINICAL_RELEASE', receipt: { reviewed: false }, history_version: history.version });
    // v0.2.0-draft: the receipt is bound to the exact version AND review hash; the gate never opens while the contract is a draft.
    const bound = { episode: 'ep-a', version: history.version, hash: reviewHash(history) };
    expect(toPlanInput(history, bound, 'ep-a').receipt).toMatchObject({ reviewed: true, episode: 'ep-a', rejection: null });
    expect(planInputGate(toPlanInput(history, bound, 'ep-a')).calculationsAllowed).toBe(false);
    // Work 06/12: rejection by episode, version and hash; the legacy bare version string is never accredited.
    expect(toPlanInput(history, bound, 'ep-b').receipt).toMatchObject({ reviewed: false, episode: null, rejection: 'episode_mismatch' });
    expect(toPlanInput(history, { ...bound, version: 'hc-older' }, 'ep-a').receipt).toMatchObject({ reviewed: false, rejection: 'version_mismatch' });
    expect(toPlanInput(history, { ...bound, hash: 'rv-other' }, 'ep-a').receipt).toMatchObject({ reviewed: false, rejection: 'hash_mismatch' });
    const legacy = toPlanInput(history, history.version as never, 'ep-a');
    expect(legacy.receipt).toMatchObject({ reviewed: false, history_version: null, review_hash: null, rejection: 'legacy_unaccredited' });
    expect(planInputGate(legacy).reasons).toContain('receipt_rejected:legacy_unaccredited');
    expect(toPlanInput(history, { version: history.version, hash: reviewHash(history) } as never, 'ep-a').receipt.rejection).toBe('legacy_unaccredited');
    expect(JSON.stringify(payload)).not.toMatch(/recommend|propuesta|proposal/i);
    expect(renderHistory(history, { language: 'es' })).toContain('Las propuestas de módulos de ayuda o planes se presentan aparte');
  });

  it('keeps reported speech and run-on dictation unstructured even in free-text mode', () => {
    const history = buildClinicalHistory(stateOf(['La familia pregunta por un antecedente de cefalea y comenta que acude hoy por otra consulta.']));
    expect(history.unclassified).toHaveLength(1);
    expect(history.sections.background).toEqual([]);
  });
});

describe('Dictamen PR222 caso 06 · a laboratory value confirmed in the reconciliation is the current one in the tests section', () => {
  const batches = ['Mujer de 64 años. Alergia a penicilina. Peso 78 kg. Analítica: creatinina 1,6 mg/dL, ClCr 28 mL/min.', 'Corrección: peso 80 kg. ClCr 45 mL/min.'];
  const crclLine = (history: ClinicalHistory) => renderHistory(history, { language: 'es' }).split('\n').find(line => line.includes('ClCr (aclaramiento')) ?? '';
  const confirm = (value: string) => {
    const pending = buildClinicalHistory(stateOf(batches));
    return buildClinicalHistory(stateOf(batches), [{ field: 'crcl', value, fingerprint: pending.reconciliation.crcl.fingerprint }]);
  };

  it('pending: both values stay discordant, listed as a conflict, with no current value', () => {
    const pending = buildClinicalHistory(stateOf(batches));
    expect(pending.reconciliation.crcl).toMatchObject({ status: 'conflicted', value: null, calcAllowed: false });
    expect(crclLine(pending)).not.toContain('vigente');
    expect(pending.conflicts.some(conflict => conflict.params.field === 'crcl' || conflict.params.name?.startsWith('ClCr'))).toBe(true);
  });

  it.each([['45', '28'], ['28', '45']])('confirming %s mL/min marks it current and %s mL/min not current, and the conflict is closed', (chosen, other) => {
    const history = confirm(chosen);
    expect(history.reconciliation.crcl).toMatchObject({ status: 'reconciled', value: chosen, calcAllowed: true });
    const row = history.labs.find(lab => lab.key === 'clcr')!;
    expect(row.values.find(value => value.value === chosen)).toMatchObject({ confirmed: true });
    expect(row.values.find(value => value.value === other)).toMatchObject({ notCurrent: true, replaced: true });
    expect(row.unordered).toBe(false);
    expect(crclLine(history)).toContain(`${chosen} mL/min (valor vigente confirmado por el médico)`);
    expect(crclLine(history)).toContain(`${other} mL/min (no vigente tras la conciliación del médico; no se usa en cálculos)`);
    expect(history.conflicts.some(conflict => conflict.params.field === 'crcl' || conflict.params.name?.startsWith('ClCr'))).toBe(false);
    expect(history.sectionHashes.tests).not.toBe(buildClinicalHistory(stateOf(batches)).sectionHashes.tests);
  });
});

describe('Antigravity UX-02 · a value confirmed by the clinician is the only one shown as current', () => {
  const batches = ['Varón de 70 años con TEP. Peso 78 kg.', 'Corrección de peso: peso actual 80 kg.', 'Nuevo pesaje confirmado: peso 82 kg.'];
  const roleOf = (history: ClinicalHistory, text: string) => [...history.vitals, ...history.unclassified].find(entry => entry.text.includes(text))?.reconciliation?.role;

  it('78 → corrected 80 → new weighing 82 confirmed as 82: 82 is the confirmed vital, 78 and 80 are superseded, in the history and the document', () => {
    const pending = buildClinicalHistory(stateOf(batches));
    expect(pending.reconciliation.weight).toMatchObject({ status: 'conflicted', options: ['80', '82'], calcAllowed: false });
    expect(roleOf(pending, '80 kg')).toBe('conflicted');
    const history = buildClinicalHistory(stateOf(batches), [{ field: 'weight', value: '82', fingerprint: pending.reconciliation.weight.fingerprint }]);
    expect(history.reconciliation.weight).toMatchObject({ status: 'reconciled', value: '82', calcAllowed: true });
    expect([roleOf(history, '78 kg'), roleOf(history, '80 kg'), roleOf(history, '82 kg')]).toEqual(['superseded', 'superseded', 'correction_confirmed']);
    expect(history.unclassified.some(entry => entry.text.includes('82 kg'))).toBe(false);
    const lines = renderHistory(history, { language: 'es' }).split('\n');
    expect(lines.find(line => line.includes('peso 82 kg'))).toContain('valor vigente confirmado por el médico');
    expect(lines.find(line => line.includes('peso actual 80 kg'))).not.toContain('vigente');
  });

  it('choosing the corrected value keeps it confirmed and the later weighing superseded; a single correction is unchanged', () => {
    const pending = buildClinicalHistory(stateOf(batches));
    const history = buildClinicalHistory(stateOf(batches), [{ field: 'weight', value: '80', fingerprint: pending.reconciliation.weight.fingerprint }]);
    expect([roleOf(history, '78 kg'), roleOf(history, '80 kg'), roleOf(history, '82 kg')]).toEqual(['superseded', 'correction_confirmed', 'superseded']);
    const two = batches.slice(0, 2);
    const single = buildClinicalHistory(stateOf(two), [{ field: 'weight', value: '80', fingerprint: buildClinicalHistory(stateOf(two)).reconciliation.weight.fingerprint }]);
    expect([roleOf(single, '78 kg'), roleOf(single, '80 kg')]).toEqual(['superseded', 'correction_confirmed']);
  });

  // E2E of e2e75c42 (Gemini W01C4-GEM-03 scenario): «ClCr 28 vs 45 mL/min» left a raw «unit_missing (name: …; value: 28)» line in
  // the discordant data; «name:» tripped the local identifier STOP and blocked export for a false privacy reason.
  it('renders discordant data without internal keys that trip the identifier screen (es, pt, en)', () => {
    const history = buildClinicalHistory(stateOf(['Mujer de 64 años. Peso 80 kg. Analítica: creatinina 1,6 mg/dL, ClCr 28 vs 45 mL/min.']));
    for (const language of ['es', 'pt', 'en'] as const) {
      const rendered = renderHistory(history, { language });
      expect(rendered, language).not.toMatch(/\bunit_missing\b|\(name: /);
      expect(hasLocalIdentifierLabel(rendered), language).toBe(false);
      expect(rendered, language).toContain('28');
    }
  });
});

// Work 08/12 (PR224 issuecomment-7504433909, Antigravity exports of fae82e32): «Peso 80 kg. ClCr vigente: 45 mL/min. (sustituido por una
// corrección posterior; ...)» attached the weight mark to the whole fragment, current creatinine clearance included, in the history,
// the reviewed text and the 7 exports. Each mark now names its field and value, one parenthesis per field; text, source and order are kept.
describe('Work 08/12 · a reconciliation mark names the field and value it refers to', () => {
  const run = (middle: string, extra: string[] = []) => {
    const batches = ['Varón de 62 años con dolor torácico. Peso 78 kg.', middle, 'Pesaje definitivo en báscula: Peso 82 kg.', ...extra];
    const pending = buildClinicalHistory(stateOf(batches));
    return buildClinicalHistory(stateOf(batches), [{ field: 'weight', value: '82', fingerprint: pending.reconciliation.weight.fingerprint }]);
  };
  const lineOf = (rendered: string, text: string) => rendered.split('\n').find(row => row.includes(text)) ?? '';
  const weight = { es: '(peso 80 kg: sustituido por una corrección posterior; no se usa en cálculos)', pt: '(peso 80 kg: substituído por uma correção posterior; não é usado em cálculos)',
    en: '(weight 80 kg: replaced by a later correction; not used for calculations)' };
  const crcl = { es: 'aclaramiento de creatinina', pt: 'depuração de creatinina', en: 'creatinine clearance' };

  it.each(['Evolución: Peso 80 kg. ClCr vigente: 45 mL/min.', 'Evolución: ClCr vigente: 45 mL/min. Peso 80 kg.'])('%s: only the weight is marked (es, pt, en)', middle => {
    const history = run(middle);
    expect(history.reconciliation.crcl.status).toBe('single');
    const entry = [...Object.values(history.sections).flat(), ...history.vitals, ...history.unclassified].find(item => item.text.includes('ClCr vigente'))!;
    expect(entry.reconciliation?.marks).toEqual([{ field: 'weight', role: 'superseded', written: '80 kg' }]);
    for (const language of ['es', 'pt', 'en'] as const) {
      const row = lineOf(renderHistory(history, { language }), 'ClCr vigente');
      expect(row, language).toContain(`${middle.replace('Evolución: ', '')} ${weight[language]}`);
      expect(row, language).not.toContain(crcl[language]);
      expect(lineOf(renderHistory(history, { language }), '82 kg'), language).toMatch(/\((peso|weight) 82 kg: /);
    }
  });

  it('two fields superseded in one fragment get one mark each, in written order of reconciliation', () => {
    const history = run('Evolución: Peso 80 kg. ClCr vigente: 45 mL/min.', ['Corrección: ClCr 52 mL/min (no 45).']);
    const row = lineOf(renderHistory(history, { language: 'es' }), 'ClCr vigente');
    expect(row).toContain('(peso 80 kg: sustituido por una corrección posterior; no se usa en cálculos)');
    expect(row).toContain('(aclaramiento de creatinina 45 mL/min: sustituido por una corrección posterior; no se usa en cálculos)');
    expect(row).not.toMatch(/\(peso 80 kg: [^)]*aclaramiento/);
  });
});

// Work C7 (PR224 issuecomment-7504964034 / -7506366795, on 639786a5): a fragment writing several values of one field read only
// «peso: valor vigente confirmado por el médico», with no figure and no mark for the discarded value, so the server saw nothing stale;
// «ClCr 28 vs 45 mL/min» confirmed as 45 showed a bare 28 as the laboratory value. Each value now carries its own mark and figure.
describe('Work C7 · one reconciliation mark per field and written value', () => {
  const confirm = (batches: string[], field: 'weight' | 'crcl', value: string) => {
    const pending = buildClinicalHistory(stateOf(batches));
    return buildClinicalHistory(stateOf(batches), [{ field, value, fingerprint: pending.reconciliation[field].fingerprint }]);
  };
  const lineOf = (rendered: string, text: string) => rendered.split('\n').find(row => row.includes(text)) ?? '';
  const words = {
    es: { weight: 'peso', old: 'sustituido por una corrección posterior; no se usa en cálculos', ok: 'valor vigente confirmado por el médico', lab: 'no vigente tras la conciliación del médico; no se usa en cálculos' },
    pt: { weight: 'peso', old: 'substituído por uma correção posterior; não é usado em cálculos', ok: 'valor vigente confirmado pelo médico', lab: 'não vigente após a conciliação do médico; não é usado em cálculos' },
    en: { weight: 'weight', old: 'replaced by a later correction; not used for calculations', ok: 'current value confirmed by the clinician', lab: 'not current after the clinician\'s reconciliation; not used for calculations' },
  };
  const languages = ['es', 'pt', 'en'] as const;

  it('«Peso 78 vs 80 kg» confirmed as 80: 78 superseded and 80 confirmed, each with its figure (es, pt, en)', () => {
    const history = confirm(['Varón de 62 años. Peso 78 vs 80 kg.'], 'weight', '80');
    const entry = all(history).find(item => item.text.includes('78 vs 80'))!;
    expect(entry.reconciliation?.marks).toEqual([{ field: 'weight', role: 'superseded', written: '78 kg' }, { field: 'weight', role: 'correction_confirmed', written: '80 kg' }]);
    expect(entry.reconciliation?.role).toBe('correction_confirmed');
    for (const language of languages) {
      const w = words[language];
      expect(lineOf(renderHistory(history, { language }), '78 vs 80'), language).toContain(`Peso 78 vs 80 kg. (${w.weight} 78 kg: ${w.old}) (${w.weight} 80 kg: ${w.ok})`);
    }
    expect(addendumConflicts(['Peso 78 kg.'], history.reconciliation).map(conflict => conflict.stale)).toEqual(['78 kg']);
    expect(addendumConflicts(['Peso 80 kg.'], history.reconciliation)).toEqual([]);
  });

  it('«Corrección: peso 82 kg (no 80 kg)» confirmed as 82: the replaced 80 has its own mark in the correction too (es, pt, en)', () => {
    const history = confirm(['Varón de 62 años. Peso 80 kg.', 'Corrección: peso 82 kg (no 80 kg).'], 'weight', '82');
    for (const language of languages) {
      const w = words[language];
      expect(lineOf(renderHistory(history, { language }), 'Corrección'), language).toContain(`(no 80 kg). (${w.weight} 82 kg: ${w.ok}) (${w.weight} 80 kg: ${w.old})`);
      expect(lineOf(renderHistory(history, { language }), '- Peso 80 kg'), language).toContain(`(${w.weight} 80 kg: ${w.old})`);
    }
    expect(addendumConflicts(['Peso 80 kg.'], history.reconciliation).map(conflict => conflict.stale)).toEqual(['80 kg']);
    expect(addendumConflicts(['Peso 82 kg.'], history.reconciliation)).toEqual([]);
  });

  it.each([['ClCr 28 vs 45 mL/min.', ['28'], '45 mL/min'], ['ClCr 28 vs 30 vs 45 mL/min.', ['28', '30 mL/min'], '45 mL/min'], ['ClCr 45 vs 28 mL/min.', ['28 mL/min'], '45']])(
    '%s confirmed as 45: every written value is in the laboratory row with its own mark (es, pt, en)', (fragment, stale, current) => {
      const history = confirm([`Varón de 62 años. ${fragment}`], 'crcl', '45');
      const row = history.labs.find(item => item.key === 'clcr')!;
      expect(row.values.filter(value => value.confirmed).map(value => value.value)).toEqual(['45']);
      expect(row.values.filter(value => value.notCurrent).map(value => `${value.value}${value.unit ? ` ${value.unit}` : ''}`)).toEqual(stale);
      for (const language of languages) {
        const w = words[language];
        const line = lineOf(renderHistory(history, { language }), 'ClCr (aclaramiento de creatinina): ' + (fragment.startsWith('ClCr 45') ? '45' : '28'));
        for (const value of stale) expect(line, language).toContain(`${value} (${w.lab})`);
        expect(line, language).toContain(`${current} (${w.ok})`);
      }
      for (const value of stale) expect(addendumConflicts([`ClCr ${value.split(' ')[0]} mL/min.`], history.reconciliation), value).toHaveLength(1);
      expect(addendumConflicts(['ClCr 45 mL/min.'], history.reconciliation)).toEqual([]);
    });
});
