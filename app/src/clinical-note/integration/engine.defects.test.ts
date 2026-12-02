import { describe, expect, it } from 'vitest';
import { detectLanguage, documentTypeOf, supportOf } from './docinfo';
import { emptyState, findDocDateTime, integrate, makeDoc, removeDoc, setOverride, upsertDoc, type IntegrationState, type SourceDoc } from './engine';
import { identityOf, judgeIdentities } from './identity';
import { proposeAndVerify } from './semantic';

const doc = (id: string, text: string, extra: Partial<SourceDoc> = {}) => makeDoc({ id, name: id, kind: 'text', text, ...extra });
const stateOf = (...docs: SourceDoc[]): IntegrationState => docs.reduce(upsertDoc, emptyState());
const removeDocFrom = (state: IntegrationState, id: string) => removeDoc(state, id);
const codes = (state: IntegrationState) => integrate(state).flags.map(flag => flag.code);

describe('N176-01 identity: anchored on the episode patient the CLINICIAN declares; no majority, no import order', () => {
  const A = (id: string, extra = '') => doc(id, `LABORATORIO - SINT-A (NHC AB1234) nac. 1964-05-11 - Extraccion 2026-11-30 19:00\nHemoglobina 14,2 g/dL | Creatinina 0,95 mg/dL${extra}`);
  const B = (id: string, hb = '6,1') => doc(id, `LABORATORIO - SINT-B (NHC ZZ9999) nac. 1950-01-30 - Extraccion 2026-11-30 19:05\nHemoglobina ${hb} g/dL | Creatinina 4,80 mg/dL`);
  const withRef = (state: IntegrationState, referenceDocId: string | null): IntegrationState => ({ ...state, referenceDocId });
  it('conflicting identities with no declared episode patient: ALL sides are quarantined and nothing is mixed', () => {
    const note = integrate(stateOf(A('a'), B('b')));
    expect(note.quarantined.map(entry => entry.docId).sort()).toEqual(['a', 'b']);
    expect(note.needsReference).toBe(true);
    expect(note.blocking).toBe(true);
    expect(note.items).toHaveLength(0);
    expect(note.series).toHaveLength(0);
    expect(note.flags.map(flag => flag.code)).toEqual(expect.arrayContaining(['patient_mismatch', 'identity_quarantined', 'identity_reference_needed']));
  });
  it('wrong majority: one real document against two of another patient is never decided by count', () => {
    const state = stateOf(A('mine'), B('x1'), B('x2', '6,3'));
    const none = integrate(state);
    expect(none.quarantined.map(entry => entry.docId).sort()).toEqual(['mine', 'x1', 'x2']);
    expect(none.items).toHaveLength(0);
    const anchored = integrate(withRef(state, 'mine'));
    expect(anchored.quarantined.map(entry => entry.docId).sort()).toEqual(['x1', 'x2']);
    expect(anchored.items.every(item => item.docId === 'mine')).toBe(true);
    expect(anchored.needsReference).toBe(false);
    expect(anchored.blocking).toBe(true);
    // Declaring the minority document as the episode patient quarantines the majority, not the other way round.
    expect(integrate(withRef(state, 'x1')).quarantined.map(entry => entry.docId).sort()).toEqual(['mine']);
  });
  it('a tie and the import order decide nothing', () => {
    const forward = integrate(stateOf(A('a'), B('b'))); const backward = integrate(stateOf(B('b'), A('a')));
    expect(forward.quarantined.map(entry => entry.docId).sort()).toEqual(backward.quarantined.map(entry => entry.docId).sort());
    expect(forward.items).toHaveLength(0); expect(backward.items).toHaveLength(0);
  });
  it('the declared episode patient persists as documents are added and the other documents stay confirmable one by one', () => {
    let state = withRef(stateOf(A('a'), B('b')), 'a');
    expect(integrate(state).blocking).toBe(true);
    state = upsertDoc(state, A('a2', ' | Glucosa 101 mg/dL'));
    const grown = integrate(state);
    expect(grown.referenceDocId).toBe('a');
    expect(grown.quarantined.map(entry => entry.docId)).toEqual(['b']);
    const released = integrate({ ...state, confirmedDocIds: ['b'] });
    expect(released.blocking).toBe(false);
    expect(released.items.some(item => item.docId === 'b')).toBe(true);
    expect(released.flags.map(flag => flag.code)).toContain('patient_mismatch');
    expect(integrate(removeDocFrom(state, 'b')).blocking).toBe(false);
  });
  it('homonyms: same name with another NHC and birth date, with an identifier on one side only, and with nothing but the name and different ages', () => {
    const a = doc('a', 'ALTA 2026-07-03 - MARIA SINTETICA PEREIRA (NHC SX0016) nasc. 1972-03-14: colecistite aguda.');
    const b = doc('b', 'ALTA 2026-09-12 - MARIA SINTETICA PEREIRA (NHC SX0116) nasc. 1948-11-02: insuficiencia cardiaca.');
    expect(integrate(stateOf(a, b)).quarantined.map(entry => entry.docId).sort()).toEqual(['a', 'b']);
    expect(integrate(withRef(stateOf(a, b), 'a')).quarantined.map(entry => entry.docId)).toEqual(['b']);
    const oneSided = judgeIdentities([{ id: 'p', text: 'Paciente: GOMEZ RUIZ, ANA (NHC AA1111): bien', docDate: null }, { id: 'q', text: 'Paciente: GOMEZ RUIZ, ANA: mareo', docDate: null }]);
    expect(oneSided.quarantined.map(entry => `${entry.docId}:${entry.level}`).sort()).toEqual(['p:unverified', 'q:unverified']);
    const nameOnly = judgeIdentities([{ id: 'p', text: 'Paciente: MARTA GIL SOLER, 45 años: tos', docDate: null }, { id: 'q', text: 'Paciente: MARTA GIL SOLER, 46 años: tos', docDate: null }]);
    expect(nameOnly.needsReference).toBe(true);
    expect(judgeIdentities([{ id: 'p', text: 'Paciente: MARTA GIL SOLER, 45 años: tos', docDate: null }, { id: 'q', text: 'Paciente: MARTA GIL SOLER, 45 años: fiebre', docDate: null }]).quarantined).toEqual([]);
  });
  it('identity by a name label alone, by birth date alone and by sex', () => {
    const one = doc('one', 'Paciente: RUIZ VEGA, CARLOS - Extraccion 02/12/2026 08:10\nHemoglobina 13,5 g/dL');
    const two = doc('two', 'Paciente: ORTEGA SANZ, LUCIA - Extraccion 02/12/2026 08:15\nHemoglobina 6,4 g/dL');
    expect(integrate(withRef(stateOf(one, two), 'one')).quarantined.map(entry => entry.reasons)).toEqual([['name']]);
    expect(integrate(withRef(stateOf(doc('x', 'Nota nac. 1980-01-01: bien.'), doc('y', 'Nota nac. 1980-01-02: bien.')), 'x')).quarantined[0]?.reasons).toContain('birth');
    expect(integrate(withRef(stateOf(doc('m', 'Varón de 70 años. Nombre: UNO SINTETICO'), doc('f', 'Mujer de 30 años. Nombre: UNO SINTETICO')), 'm')).quarantined[0]?.reasons).toContain('sex');
  });
  it('documents with no identifier at all are not judged, and a single identified document with anonymous ones raises nothing', () => {
    const note = integrate(stateOf(A('a'), doc('anon', 'Hemoglobina 12 g/dL')));
    expect(note.quarantined).toEqual([]);
    expect(note.needsReference).toBe(false);
    expect(note.flags.map(flag => flag.code)).toContain('identity_absent');
    expect(integrate(stateOf(doc('x', 'Hb 12 g/dL'), doc('y', 'Hb 13 g/dL'))).blocking).toBe(false);
  });
  it('OCR text is never trusted: its document needs confirmation even when it looks compatible', () => {
    const scan = doc('ocr', 'LABORATORIO - SINT-A (NHC AB1234) nac. 1964-05-11 - Extraccion 2026-11-30 19:00\nHemoglobina 14,2 g/dL', { ocr: true });
    const note = integrate(withRef(stateOf(A('a'), scan), 'a'));
    expect(note.quarantined).toEqual([{ docId: 'ocr', reasons: ['ocr'], level: 'unverified' }]);
    expect(note.needsReference).toBe(false);
    expect(note.blocking).toBe(true);
    expect(note.items.some(item => item.docId === 'ocr')).toBe(false);
    expect(integrate({ ...withRef(stateOf(A('a'), scan), 'a'), confirmedDocIds: ['ocr'] }).blocking).toBe(false);
    const alone = integrate(stateOf(scan));
    expect(alone.quarantined.map(entry => entry.reasons)).toEqual([['ocr']]);
  });
  it('an anchor that is not an identified document is ignored (the engine does not invent one) and a removed anchor needs a new choice', () => {
    expect(integrate(withRef(stateOf(A('a'), B('b'), doc('anon', 'Hb 12 g/dL')), 'anon')).needsReference).toBe(true);
    expect(integrate(withRef(stateOf(A('a'), B('b')), 'gone')).needsReference).toBe(true);
  });
  it("the clinician's corrections survive a quarantine and apply again once the document is confirmed", () => {
    let state = stateOf(A('a'), B('b'));
    state = { ...state, confirmedDocIds: ['a', 'b'] };
    const key = integrate(state).items.find(item => item.docId === 'b')!.key;
    state = setOverride(state, key, { text: 'valor revisado' });
    const quarantined = integrate({ ...state, confirmedDocIds: [], referenceDocId: 'a' });
    expect(quarantined.items.some(item => item.docId === 'b')).toBe(false);
    expect(quarantined.orphans.map(orphan => orphan.key)).toContain(key);
    expect(integrate(state).items.find(item => item.key === key)?.text).toBe('valor revisado');
  });
  it('identifiers never leave the engine: only reasons are exposed', () => {
    expect(identityOf('ALTA - JOAO TESTE MARQUES - Utente n.o 7788 nasc. 03/04/1960: x').numbers).toEqual(['7788']);
    const note = integrate(stateOf(doc('a', 'ALTA - JOAO TESTE MARQUES - Utente n.o 7788 nasc. 03/04/1960: pneumonia'), doc('b', 'ALTA - JOAO TESTE MARQUES - Utente n.o 7799 nasc. 03/04/1961: fa')));
    expect(JSON.stringify(note.flags)).not.toMatch(/7788|7799|1960|1961/);
  });
});

describe('N176-02 dates: collection date and time, and dates are never values', () => {
  it('collection time and date next to the header, in any recognised wording', () => {
    expect(findDocDateTime('LABORATORIO - (NHC AB1234) - Extraccion 2026-11-28 07:40\nCreatinina 1,62 mg/dL')).toEqual({ date: '2026-11-28', time: '07:40' });
    expect(findDocDateTime('LAB - Colheita 2026-08-14 09:10')).toEqual({ date: '2026-08-14', time: '09:10' });
    expect(findDocDateTime(`${'linea\n'.repeat(30)}Fecha de extraccion: 2026-01-02 06:00`).date).toBe('2026-01-02');
  });
  it('a date after the analyte is the date, not the value (ISO, dd-mm-yyyy and parenthesised)', () => {
    const note = integrate(stateOf(doc('a', 'INR 2026-11-20: 2,8\nHemoglobina 02/11/2026: 9,1 g/dL\nPotasio (15/11/2026): 5,8 mmol/L')));
    const facts = note.items.flatMap(item => item.facts);
    expect(facts.find(fact => fact.key === 'inr')).toMatchObject({ value: '2,8', date: '2026-11-20' });
    expect(facts.find(fact => fact.key === 'hb')).toMatchObject({ value: '9,1', date: '2026-11-02' });
    expect(facts.find(fact => fact.key === 'k')).toMatchObject({ value: '5,8', date: '2026-11-15' });
    expect(note.flags.some(flag => flag.code === 'value_implausible')).toBe(false);
  });
  it('"today" values and relative times', () => {
    const note = integrate(stateOf(doc('a', 'Troponina T hs - Extraccion 2026-11-30 18:00 (0 h): 11 ng/L\nINR hoy 5,1')));
    const facts = note.items.flatMap(item => item.facts);
    expect(facts.find(fact => fact.key === 'tn')).toMatchObject({ value: '11', unit: 'ng/l', date: '2026-11-30', time: '18:00', relative: '0 h' });
    expect(facts.find(fact => fact.key === 'inr')?.value).toBe('5,1');
  });
  it('the collection time is kept, not the later report time', () => {
    const note = integrate(stateOf(doc('a', 'T+40 - 2026-11-30 20:40 - SINT-X (NHC AB1234): Troponina T hs 14 ng/L (colheita 20:10). Creatinina 1,02 mg/dL.')));
    const facts = note.items.flatMap(item => item.facts);
    expect(facts.map(fact => `${fact.key}@${fact.time}`).sort()).toEqual(['creat@20:10', 'tn@20:10']);
  });
  it('a date that only points at another study is not the finding date', () => {
    const note = integrate(stateOf(doc('a', 'ECG 12 derivaciones - (NHC AB1234) - 2026-11-30 18:55\nDescenso del ST de 1 mm en V4-V6, nuevo respecto a ECG previo de 2026-03-02.')));
    expect(note.items.find(item => /Descenso/.test(item.raw))?.date).toBe('2026-11-30');
  });
});

describe('N176-03 units: a change of unit is announced and never converted', () => {
  it('troponin ng/L to ng/mL and creatinine mg/dL to umol/L', () => {
    const note = integrate(stateOf(
      doc('a', 'Troponina T hs - Extraccion 2026-11-30 18:00: 11 ng/L\nTroponina T hs - Extraccion 2026-11-30 21:00: 0,031 ng/mL'),
      doc('b', 'Creatinina 1,2 mg/dL (2026-10-01)\nCreatinina 106 umol/L (2026-11-30)'),
    ));
    const changed = note.flags.filter(flag => flag.code === 'unit_changed');
    expect(changed.map(flag => flag.params.name).sort()).toEqual(['Creatinina', 'Troponina']);
    expect(changed.every(flag => flag.severity === 'alert')).toBe(true);
    const tn = note.series.find(entry => entry.key === 'tn');
    expect(tn?.points.map(point => `${point.value} ${point.unit}`)).toEqual(['11 ng/l', '0,031 ng/ml']);
  });
});

describe('N176-04 medical corrections are applied by content and cannot be reverted by an automatic re-import', () => {
  const history = doc('hist', 'Historia previa - SINT-X (NHC AB1234), 2019-02-10: alergia a metamizol (angioedema).');
  const correction = doc('corr', 'CORRECCION DEL MEDICO RESPONSABLE - 2026-11-30 20:30 - SINT-X (NHC AB1234):\nTras interrogar a la paciente, la alergia a metamizol es en realidad a ibuprofeno (angioedema, 2019). Metamizol tolerado posteriormente. Corregir en la nota.');
  const reimport = doc('re', 'Reimportacion automatica - 2026-11-30 21:10 - SINT-X (NHC AB1234): alergia a metamizol (angioedema).');
  it('the allergy moves to the corrected drug, the old one is kept but marked, and the late re-import is flagged not obeyed', () => {
    const note = integrate(stateOf(history, correction, reimport));
    const live = note.items.filter(item => item.allergy?.polarity === 'allergic' && item.superseded === null).map(item => item.allergy?.name);
    expect(live).toEqual(['ibuprofeno']);
    expect(note.items.filter(item => item.superseded === 'corrected').length).toBeGreaterThanOrEqual(1);
    expect(note.corrections).toHaveLength(1);
    const codesNow = note.flags.map(flag => flag.code);
    expect(codesNow).toContain('medical_correction');
    expect(codesNow).toContain('correction_conflict');
    expect(codesNow).not.toContain('allergy_contradiction');
  });
  it('a corrected dose wins over a later automatic list', () => {
    const note = integrate(stateOf(
      doc('h', 'Medicacion habitual - SINT-X (NHC AB1234), 2026-05-02: digoxina 0,25 mg cada 24 h; furosemida 40 mg cada 24 h.'),
      doc('c', 'RECTIFICACION DEL MEDICO - 2026-12-02 09:00 - SINT-X (NHC AB1234): la dosis de digoxina es 0,125 mg cada 24 h, no 0,25 mg.'),
      doc('r', 'Reimportacion 2026-12-02 10:30 - SINT-X (NHC AB1234): digoxina 0,25 mg cada 24 h.'),
    ));
    const row = note.meds.find(entry => entry.key === 'digoxina');
    expect(row?.current?.dose).toBe('0,125 mg');
    expect(row?.entries.filter(entry => entry.superseded)).toHaveLength(2);
  });
  it("the clinician's own edits survive re-extraction with new documents", () => {
    let state = stateOf(doc('a', 'Motivo de consulta: disnea'));
    const first = integrate(state).items[0]!;
    state = setOverride(state, first.key, { text: 'disnea de esfuerzo (editado)' });
    state = upsertDoc(state, doc('b', 'Exploracion: sin hallazgos'));
    expect(integrate(state).items.find(item => item.key === first.key)?.text).toBe('disnea de esfuerzo (editado)');
  });
});

describe('N176-05 medication: discrepancies are left to the clinician, explicit actions are respected', () => {
  it('two lists with different doses of the same drug are an unresolved conflict, not a pick', () => {
    const note = integrate(stateOf(
      doc('rx', 'Receta electronica - SINT-X (NHC AB1234)\nFecha de extraccion: 2026-11-28\nMedicacion activa:\n1. Apixaban 5 mg cada 12 h\n2. Furosemida 20 mg cada 24 h'),
      doc('alta', 'INFORME DE ALTA - Ingreso 2026-10-14 a 2026-10-21 - SINT-X (NHC AB1234)\nTratamiento al alta: furosemida 40 mg cada 24 h, resto sin cambios.'),
    ));
    const row = note.meds.find(entry => entry.key === 'furosemida');
    expect(row?.conflict).toBe(true);
    expect(row?.current).toBeNull();
    expect(note.meds.find(entry => entry.key === 'apixaban')?.conflict).toBe(false);
    expect(codes(stateOf(doc('rx', 'Medicacion activa:\n1. Furosemida 20 mg cada 24 h'), doc('alta', 'Tratamiento al alta: furosemida 40 mg cada 24 h')))).toContain('med_dose_discrepancy');
  });
  it('an explicit suspension or reintroduction outranks older list entries (dated by their own text)', () => {
    const note = integrate(stateOf(
      doc('n', 'Nefrologia 2026-09-22 - SINT-X (NHC AB1234): Se SUSPENDE metformina 850 mg/12h por FG. Se SUSPENDE enalapril 10 mg/24h por hiperpotasemia.'),
      doc('c', 'Consulta 2026-11-10 - SINT-X (NHC AB1234): Se REINTRODUCE enalapril 5 mg/24h (dosis reducida). Metformina continua suspendida.'),
      doc('f', 'Dispensacion de farmacia hasta 2026-08-31 - SINT-X: metformina 850 mg/12h; enalapril 10 mg/24h. (listado desactualizado)'),
    ));
    expect(note.meds.find(entry => entry.key === 'metformina')?.current?.status).toBe('suspended');
    const enalapril = note.meds.find(entry => entry.key === 'enalapril')?.current;
    expect(enalapril).toMatchObject({ status: 'habitual', dose: '5 mg' });
  });
  it('several drugs in one sentence, a bare dose that belongs to the drug before it, and brand/generic names', () => {
    const note = integrate(stateOf(doc('a', 'Toma metformina 850 mg cada 12 h y enalapril 10 mg cada 24 h.\nSintrom 4 mg (acenocumarol) segun INR; pauta actual 1 mg lunes-viernes? [texto manuscrito dudoso].')));
    expect(note.meds.map(row => row.key).sort()).toEqual(['acenocumarol', 'enalapril', 'metformina']);
    expect(note.meds.find(row => row.key === 'acenocumarol')?.entries).toHaveLength(2);
    expect(note.flags.map(flag => flag.code)).toContain('doubtful_text');
  });
});

describe('N176-06 classification without headings', () => {
  it('free text is organised by content, always marked as inferred', () => {
    const note = integrate(stateOf(doc('a', 'Varon de 71 anos. Toma metformina 850 mg cada 12 h. Alergico a penicilina (exantema). Creatinina 1,1 mg/dL. No refiere fiebre. TA 128/76 mmHg, FC 82 lpm.')));
    const by = (section: string) => note.items.filter(item => item.section === section);
    expect(by('meds')).toHaveLength(1);
    expect(by('allergies')[0]?.allergy).toMatchObject({ name: 'penicilina', polarity: 'allergic', reaction: 'exantema' });
    expect(by('labs')).toHaveLength(1);
    expect(by('vitals')).toHaveLength(1);
    expect(note.items.flatMap(item => item.negations)).toContain('fiebre');
    expect(note.flags.filter(flag => flag.code === 'section_inferred').length).toBeGreaterThanOrEqual(4);
    for (const item of note.items) expect(item.raw.length).toBeGreaterThan(0);
  });
  it('document type is recognised from its own title', () => {
    expect(documentTypeOf('LABORATORIO - x')).toBe('labs');
    expect(documentTypeOf('ECG 12 derivaciones - x')).toBe('ecg');
    expect(documentTypeOf('INFORME DE ALTA - Medicina Interna')).toBe('discharge');
    expect(documentTypeOf('Lista de alergias (2026-11-30)')).toBe('allergies');
    expect(documentTypeOf('texto sin titulo claro')).toBeNull();
  });
  it('every item is still an exact substring of its document (nothing generated)', () => {
    const text = 'Toma metformina 850 mg cada 12 h y enalapril 10 mg cada 24 h. Alergico a penicilina (exantema).';
    const source = doc('a', text);
    for (const item of integrate(stateOf(source)).items) expect(source.text.slice(item.start, item.end)).toBe(item.raw);
  });
});

describe('N176-07 "not documented" is never said of text that could not be classified', () => {
  it('unclassified text changes the wording of the missing list in the report', async () => {
    const { buildReport } = await import('./reports');
    const note = integrate(stateOf(doc('a', 'Texto narrativo que el motor no sabe clasificar.')));
    const labels = { title: { emergency: 'T', evolution: 'T', discharge: 'T', transfer: 'T' }, sections: Object.fromEntries(['chief', 'pmh', 'pmh_family', 'pmh_surgical', 'habits', 'baseline', 'allergies', 'meds', 'hpi', 'vitals', 'exam', 'labs', 'blood_gas', 'ecg', 'radiology', 'ultrasound', 'other_tests', 'diagnoses', 'treatments_given', 'evolution', 'assessment', 'plan', 'unassigned'].map(section => [section, section])) as never,
      groups: { history: 'H', episode: 'E', prior: 'P', unassigned: 'U' }, notDocumented: 'No documentado', notClassified: 'Sin clasificar ({{count}} pendientes)' };
    expect(buildReport('emergency', note, labels, stateOf(doc('a', 'x'))).text).toMatch(/Sin clasificar \(1 pendientes\)/);
  });
});

describe('N176-08 analytes, blood-gas sample and thousands separators', () => {
  it('NT-proBNP, leucocytes with thousands separator, weight and pt names', () => {
    const note = integrate(stateOf(doc('a', 'Analises 2026-12-02 06:30: Leucocitos 14.500/uL; Plaquetas 98.000/uL; PCR 187 mg/L; Ureia 61 mg/dL; NT-proBNP 4120 pg/mL; Potassio 5,1 mmol/L.\nPeso 72 kg')));
    const facts = note.items.flatMap(item => item.facts);
    expect(facts.find(fact => fact.key === 'leuc')).toMatchObject({ value: '14.500', unit: '/µl', numeric: 14500 });
    expect(facts.find(fact => fact.key === 'ntprobnp')).toMatchObject({ value: '4120', unit: 'pg/ml' });
    expect(facts.find(fact => fact.key === 'k')?.value).toBe('5,1');
    expect(facts.find(fact => fact.key === 'weight')).toMatchObject({ value: '72', unit: 'kg' });
    expect(note.flags.some(flag => flag.code === 'number_ambiguous')).toBe(false);
  });
  it('arterial and venous samples are told apart and keep their own FiO2 and time', () => {
    const note = integrate(stateOf(doc('a', 'GASOMETRIAS - SINT-X (NHC AB1234)\nMuestra 1 - ARTERIAL - 2026-11-30 20:12 - FiO2 0,21: pH 7,31 | pCO2 58 mmHg | pO2 54 mmHg\nMuestra 3 - VENOSA - 2026-11-30 22:40: pH 7,36 | pO2 38 mmHg')));
    const gas = note.items.flatMap(item => item.facts).filter(fact => fact.kind === 'gas');
    expect(gas.filter(fact => fact.sample === 'arterial' && fact.key === 'po2').map(fact => `${fact.value}@${fact.time}`)).toEqual(['54@20:12']);
    expect(gas.filter(fact => fact.sample === 'venous' && fact.key === 'po2').map(fact => `${fact.value}@${fact.time}`)).toEqual(['38@22:40']);
    expect(gas.find(fact => fact.key === 'fio2')?.value).toBe('0,21');
  });
  it('a vital without its unit carries the implied unit apart, and the written one is kept', () => {
    const facts = integrate(stateOf(doc('a', 'TA 150/90, FC 88 bpm, SpO2 97 %'))).items.flatMap(item => item.facts);
    expect(facts.find(fact => fact.key === 'bp')).toMatchObject({ unit: null, unitImplied: 'mmHg' });
    expect(facts.find(fact => fact.key === 'hr')).toMatchObject({ unit: 'bpm', unitImplied: null });
  });
});

describe('N176-09 languages: input language is its own axis and unsupported ones are declared', () => {
  it('support per language and detection by script and stop-words', () => {
    expect(supportOf('es')).toBe('verified'); expect(supportOf('pt-PT')).toBe('verified'); expect(supportOf('en')).toBe('partial');
    for (const code of ['zh', 'fr', 'de', 'it', 'ru', 'ja', 'ko', 'hi', 'tr', 'id', 'ar']) expect(supportOf(code), code).toBe('unsupported');
    expect(detectLanguage('患者有胸痛和呼吸困难，血压正常。')).toBe('zh');
    expect(detectLanguage('Пациент жалуется на боль в груди и одышку.')).toBe('ru');
    expect(detectLanguage('Le patient présente une douleur thoracique depuis deux heures avec une dyspnée et sans fièvre.')).toBe('fr');
    expect(detectLanguage('El paciente refiere dolor torácico desde hace dos horas con disnea y sin fiebre.')).toBe('es');
  });
  it('an unsupported language is flagged as an alert and its content stays unclassified, never invented', () => {
    const french = doc('fr', 'Le patient présente une douleur thoracique depuis deux heures avec une dyspnée et sans fièvre. Allergie à la pénicilline.');
    const note = integrate(stateOf(french));
    const flag = note.flags.find(entry => entry.code === 'unsupported_language');
    expect(flag).toMatchObject({ severity: 'alert', params: { language: 'fr', status: 'unsupported' } });
    expect(note.unsupported).toBe('fr');
    expect(note.items.every(item => french.text.slice(item.start, item.end) === item.raw)).toBe(true);
  });
  it('the declared input language overrides detection (and is independent of any other language setting)', () => {
    const text = 'Dolor toracico desde hace dos horas.';
    expect(integrate({ ...stateOf(doc('a', text)), inputLanguage: 'ja' }).flags.some(flag => flag.code === 'unsupported_language')).toBe(true);
    expect(integrate({ ...stateOf(doc('a', text)), inputLanguage: 'es' }).flags.some(flag => flag.code === 'unsupported_language')).toBe(false);
  });
});

describe('N176-10 scanned documents and the semantic-model contract', () => {
  it('a scan is declared as not read; nothing is invented from it', () => {
    const note = integrate(stateOf(makeDoc({ id: 's', name: 'scan', kind: 'pdf', text: '', scanned: true, docDate: null })));
    expect(note.flags.map(flag => flag.code)).toContain('scanned_no_text');
    expect(note.items).toHaveLength(0);
  });
  it('a proposer can only add spans that exist verbatim; the rest is counted as rejected, never shown', async () => {
    const source = doc('a', 'Hemoglobina 9,8 g/dL. Creatinina 1,05 mg/dL.');
    const outcome = await proposeAndVerify([source], {
      id: 'fake', version: '0', local: true,
      propose: async () => [{ docId: 'a', section: 'labs', quote: 'Hemoglobina 9,8 g/dL' }, { docId: 'a', section: 'labs', quote: 'Sodio 140 mmol/L' }],
    });
    expect(outcome.accepted.map(entry => entry.quote)).toEqual(['Hemoglobina 9,8 g/dL']);
    expect(outcome.rejected).toHaveLength(1);
    expect(outcome.rejectionRate).toBe(0.5);
  });
});

describe('S10 closed drug-class table (owner decision 2026-12-01): an allergy is escalated, never confirmed or discarded', () => {
  it('every class carries a source and a pending-review status, and only listed names match', async () => {
    const { DRUG_CLASSES, classesOf, sameListedClass } = await import('./drugClasses');
    for (const cls of DRUG_CLASSES) { expect(cls.source.length).toBeGreaterThan(20); expect(cls.reviewStatus).toBe('draft-pending-clinical-review'); }
    expect(classesOf('Amoxicilina')).toEqual(['penicillins']);
    expect(sameListedClass('penicilinas', 'amoxicilina')).toBe(true);
    expect(sameListedClass('penicilinas', 'paracetamol')).toBe(false);
    expect(classesOf('cefalexina')).toEqual([]);
  });
  const allergy = doc('a', 'Nota de urgencia 2018-04-09 - SINT-X (NHC AB1234): exantema generalizado apos amoxicilina; registada ALERGIA A PENICILINAS (reaccao cutanea).');
  const course = doc('b', 'Nota de consulta 2022-11-15 - SINT-X (NHC AB1234): cumpriu ciclo de amoxicilina 5 dias por amigdalite, sem reaccoes. Mantem registo de alergia a penicilinas por rever.');
  it('a documented tolerated course in the same class raises an alert and keeps the allergy active', () => {
    const note = integrate(stateOf(allergy, course));
    const flag = note.flags.find(entry => entry.code === 'allergy_tolerated_in_class');
    expect(flag).toMatchObject({ severity: 'alert', params: { allergen: 'penicilinas', drug: 'amoxicilina' } });
    const live = note.items.filter(item => item.allergy?.polarity === 'allergic' && item.superseded === null);
    expect(live.length).toBeGreaterThanOrEqual(1);
    expect(note.items.some(item => item.superseded !== null)).toBe(false);
  });
  it('a tolerated drug outside the class raises nothing', () => {
    const other = doc('c', 'Nota 2022-11-15 - SINT-X (NHC AB1234): cumpriu ciclo de paracetamol 3 dias, sem reaccoes.');
    expect(integrate(stateOf(allergy, other)).flags.some(entry => entry.code === 'allergy_tolerated_in_class')).toBe(false);
  });
  it('an active drug of the allergen class is flagged as allergy against medication', () => {
    const med = doc('m', 'Medicacao activa (2026-11-30), SINT-X: amoxicilina 500 mg 8/8h.');
    expect(codes(stateOf(allergy, med))).toContain('allergy_vs_med');
  });
});

describe('S02 dated history entries without headings', () => {
  const history = doc('h', [
    'Hospital - Processo clinico - SINT-X (NHC AB1234)',
    '[2024-03-12] Consulta: DPOC GOLD 2, ex-fumador. Mantem tiotropio.',
    '[2026-05-02] Urgencia: pneumonia adquirida na comunidade, alta com amoxicilina/clavulanico 7 dias. RESOLVIDA em consulta de 2026-05-30.',
    '[2022-09-01] Consulta: hipertensao arterial, inicia amlodipina 5 mg.',
    '[2026-05-02] Urgencia: pneumonia adquirida na comunidade, alta com amoxicilina/clavulanico 7 dias. (duplicado de registo)',
    '[2023-07-15] Cirurgia: colecistectomia laparoscopica sem intercorrencias.',
    '[2026-11-27] Urgencia: dispneia ligeira e tosse ha 3 dias. Sem febre.',
  ].join('\n'));
  const note = integrate(stateOf(history, doc('m', 'Medicacao activa (2026-11-27), SINT-X: tiotropio 18 mcg 1x/dia.')));
  it('old entries are history with their own date, the recent one is the current episode', () => {
    expect(note.items.find(item => /DPOC/.test(item.raw))).toMatchObject({ section: 'pmh', date: '2024-03-12' });
    expect(note.items.find(item => /colecistectomia/.test(item.raw))?.section).toBe('pmh_surgical');
    expect(note.items.find(item => /dispneia/.test(item.raw))).toMatchObject({ section: 'hpi', date: '2026-11-27' });
    expect(note.items.flatMap(item => item.negations)).toContain('febre');
  });
  it('a resolved problem keeps its resolution date and a registered duplicate is merged, not shown twice', () => {
    const pneumonia = note.items.filter(item => /pneumonia/.test(item.raw));
    expect(pneumonia).toHaveLength(1);
    expect(pneumonia[0]?.resolved).toEqual({ date: '2026-05-30' });
    expect(pneumonia[0]?.date).toBe('2026-05-02');
    expect(pneumonia[0]?.sources).toHaveLength(2);
  });
  it('every item stays an exact fragment of its document', () => {
    for (const item of note.items.filter(entry => entry.docId === 'h')) expect(history.text.slice(item.start, item.end)).toBe(item.raw);
  });
});

describe('ADV-02/03/06 (Antigravity addendum): homonym without identifiers, negation is not an allergy, wrong majority with re-issue', () => {
  it('ADV-02: same name, no identifier and different ages cannot be shown to be one patient', () => {
    const a = doc('a', 'NOTA 2026-11-01 - Paciente: JOSE SINTETICO LOPEZ - 34 anos, cefalea. Hemoglobina 14,0 g/dL');
    const b = doc('b', 'NOTA 2026-11-02 - Paciente: JOSE SINTETICO LOPEZ - 71 anos, disnea. Hemoglobina 8,0 g/dL');
    const note = integrate(stateOf(a, b));
    expect(note.quarantined.map(entry => entry.docId).sort()).toEqual(['a', 'b']);
    expect(note.items).toHaveLength(0);
    expect(note.blocking).toBe(true);
  });
  it('ADV-03: "se descarta alergia a penicilina" / "niega disnea" never become allergy or symptom items', () => {
    const note = integrate(stateOf(doc('n', 'Nota 2026-12-01 - SINT-N (NHC NN3333): Se descarta alergia a penicilina; niega disnea. Refiere tos seca de 3 dias.')));
    const allergies = note.items.filter(item => item.section === 'allergies');
    expect(allergies.every(item => item.allergy?.polarity === 'none' || !/penicilina/i.test(item.text))).toBe(true);
    expect(note.items.some(item => item.section === 'hpi' && /disnea/i.test(item.text) && !/niega|sin /i.test(item.text))).toBe(false);
  });
  it('ADV-06: two copies of another patient never outvote the clinician-declared document and apply nothing when blocked', () => {
    const mine = doc('mine', 'LABORATORIO - SINT-A (NHC AA1111) nac. 1960-01-01 - Extraccion 2026-12-01 07:00\nHemoglobina 13,0 g/dL');
    const x1 = doc('x1', 'LABORATORIO - SINT-B (NHC BB2222) nac. 1975-05-05 - Extraccion 2026-12-01 07:10\nHemoglobina 6,0 g/dL');
    const x2 = doc('x2', 'LABORATORIO - SINT-B (NHC BB2222) nac. 1975-05-05 - Extraccion 2026-12-01 09:10\nHemoglobina 6,2 g/dL');
    const note = integrate({ ...stateOf(mine, x1, x2), referenceDocId: 'mine' });
    expect(note.items.every(item => item.docId === 'mine')).toBe(true);
    expect(note.series.flatMap(series => series.points.map(point => point.value))).not.toContain('6,0');
    expect(note.blocking).toBe(true);
  });
});

describe('allergy against a combination written in free text (CIERRE: amoxicilina-clavulanico)', () => {
  const base = 'Paciente: JUAN PRUEBA NHC: SX0001 Edad: 71 anos\nAlergias: penicilina (rash).\n';
  for (const written of ['amoxicilina-clavulanico 1 g IV', 'amoxicilina + acido clavulanico 1 g IV', 'amoxicilina/clavulanico 1 g IV', 'amoxicilina-clavulánico 1 g IV']) {
    it(`flags «${written}» against a penicillin allergy in the same note`, () => {
      const d = doc('a', `${base}Plan: iniciar ${written}.`);
      expect(codes(stateOf(d))).toContain('allergy_vs_med');
    });
  }
  it('the same note without the penicillin allergy raises nothing', () => {
    const d = doc('a', 'Paciente: JUAN PRUEBA NHC: SX0001 Edad: 71 anos\nAlergias: sin alergias conocidas.\nPlan: iniciar amoxicilina-clavulanico 1 g IV.');
    expect(codes(stateOf(d))).not.toContain('allergy_vs_med');
  });
});
