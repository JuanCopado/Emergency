/**
 * C47 · corrección del dictamen Codex CHANGES_REQUIRED sobre e7a21b76 (4 contraejemplos):
 * 1. «Temperatura de 38 días.» tras «Alergias:» no es alérgeno: sale de alergias (HC, entrada rápida y plan) y queda como texto por clasificar.
 * 2. El extractor NEWS2 se abstiene ante una cifra seguida de unidad de tiempo («Temperatura de 38 días»).
 * 3. Con «ºC» escrito, el hecho de temperatura registra unit='°C' y unitImplied=null (HC y entrada rápida).
 * 4. La entrada rápida no clasifica «T 38» (T sola sin unidad) como constantes.
 * 5. (Dictamen sobre 731c9109) Plan clásico desde un documento IMPORTADO (archivo/PDF, workspaceText vacío): control pareado
 *    archivo/texto; además «T4 libre», «Onda T» y «Temperatura axilar normal» tras «Alergias:» no son alérgenos.
 * 6. (Dictamen sobre 3c34a20f) Un fármaco con concentración y reacción («Morfina 10 mg/mL: anafilaxia.») sigue en alergias.
 * Datos sintéticos. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { renderHistory } from '../clinical-note/history/historyDocument';
import { extractAnswer } from '../lib/fastAnswers';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

const stateOf = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind: 'paste', text }));
const quickItem = (text: string, line: string) => integrate(stateOf(text), { quickPasteId: 'b1' }).items.find(item => item.text === line);
const tempFacts = (items: { facts?: { kind: string; key?: string; value?: string; unit?: string | null; unitImplied?: string | null }[] }[]) =>
  items.flatMap(item => item.facts ?? []).filter(fact => fact.kind === 'vital' && fact.key === 'temp').map(fact => [fact.value, fact.unit, fact.unitImplied]);
const planFacts = (text: string) => episodePlanFacts({ episodeId: 'synthetic-C47-codex', sourceRevision: 1, workspaceText: text,
  integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
const sectionBody = (doc: string, n: number) => {
  const start = doc.indexOf(`\n${n}. `);
  const end = doc.indexOf(`\n${n + 1}. `, start + 1);
  return doc.slice(start, end < 0 ? undefined : end);
};
const ALLERGY = 'Alergias: alergia a penicilina con exantema.\n';
const news2 = (text: string) => extractAnswer({ kind: 'score', id: 'news2' }, text);

describe('Codex 1 · duración tras «Alergias:» no se transfiere como alergia', () => {
  it.each([['Temperatura de 38 días.'], ['Temperatura 38 días.'], ['Tª 37 semanas.'], ['Temperatura axilar 39 horas.'], ['T 38.']])('«%s»', line => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? ['alergia a penicilina con exantema.'] : []);
      expect(history.vitals.map(entry => entry.text)).not.toContain(line);
      const doc = renderHistory(history, { language: 'es' });
      expect(sectionBody(doc, 4)).not.toContain(line);
      expect(doc).toContain(line);
      const item = quickItem(text, line);
      expect(item?.section).toBe('unassigned');
      expect(item?.allergy ?? null).toBeNull();
      expect(planFacts(text).allergies).toBe(pre ? 'alergia a penicilina con exantema.' : '');
      expect(tempFacts(integrate(stateOf(text), { quickPasteId: 'b1' }).items)).toEqual([]);
      expect(tempFacts(integrate(stateOf(text), { narrative: true }).items)).toEqual([]);
    }
  });

  it('control: alérgenos en línea propia tras «Alergias:» siguen en alergias', () => {
    for (const line of ['Látex.', 'Amoxicilina.', 'Contraste yodado.']) {
      const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}${line}`));
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.', line]);
    }
  });
});

describe('Codex 2 · NEWS2 se abstiene ante una duración', () => {
  it.each([['Temperatura de 38 días'], ['Temperatura 39 horas'], ['Temperatura 38,5 días'], ['temp 37 semanas'], ['Temperatura de 38 h']])('«%s» sin temperature_c', text => {
    const out = news2(text);
    expect(out.values['temperature_c']).toBeUndefined();
    expect(out.unitNotes).not.toContain('temperature_c');
  });
  it('control: temperatura con y sin unidad se sigue leyendo', () => {
    expect(news2('Temperatura 38,5').values['temperature_c']).toBe('38.5');
    expect(news2('Temperatura 38,5').unitNotes).toContain('temperature_c');
    expect(news2('Temperatura 38,5 ºC').values['temperature_c']).toBe('38.5');
    expect(news2('Temperatura 38,5 ºC').unitNotes).toEqual([]);
  });
});

describe('Codex 3 · unidad escrita registrada en el hecho', () => {
  it.each([
    ['Temperatura 38,2 ºC.', '38,2'], ['T 38,2 ºC.', '38,2'], ['Temperatura axilar 37,8 °C.', '37,8'], ['Tª 38 C.', '38'],
  ])('«%s» → unit °C, unitImplied null (HC y entrada rápida)', (line, value) => {
    for (const pre of ['', ALLERGY]) {
      const state = stateOf(`Varón de 52 años.\n${pre}${line}`);
      expect(tempFacts(integrate(state, { narrative: true }).items)).toEqual([[value, '°C', null]]);
      expect(tempFacts(integrate(state, { quickPasteId: 'b1' }).items)).toEqual([[value, '°C', null]]);
    }
  });
  it('«Fiebre de 38,5 ºC.» → unit °C, unitImplied null (entrada rápida)', () => {
    expect(tempFacts(integrate(stateOf('Varón de 52 años.\nFiebre de 38,5 ºC.'), { quickPasteId: 'b1' }).items)).toEqual([['38,5', '°C', null]]);
  });
  it('control: sin unidad escrita → unit null, unitImplied °C', () => {
    const state = stateOf('Varón de 52 años.\nTemperatura 38,2.');
    expect(tempFacts(integrate(state, { narrative: true }).items)).toEqual([['38,2', null, '°C']]);
    expect(tempFacts(integrate(state, { quickPasteId: 'b1' }).items)).toEqual([['38,2', null, '°C']]);
  });
});

describe('Codex 4 · «T» sin unidad no se clasifica como constantes en la entrada rápida', () => {
  it.each([['T 38.'], ['T: 38.'], ['T 37,5.']])('«%s» no va a constantes', line => {
    const item = quickItem(`Varón de 52 años.\n${line}`, line);
    expect(item?.section).not.toBe('vitals');
    expect(tempFacts(item ? [item] : [])).toEqual([]);
  });
  it.each([['T 38 ºC.', 'T 38 ºC.'], ['Temperatura 38.', 'Temperatura 38.'], ['Tª 37,5.', 'Tª 37,5.']])('control: «%s» sigue en constantes', line => {
    expect(quickItem(`Varón de 52 años.\n${line}`, line)?.section).toBe('vitals');
  });
});

describe('Codex 5 · plan clásico: documento importado frente a texto pegado (control pareado)', () => {
  const fileFacts = (text: string, kind: 'text' | 'pdf' | 'paste', id = 'f1') => episodePlanFacts({ episodeId: 'synthetic-C47-codex-file', sourceRevision: 1,
    workspaceText: '', integration: upsertDoc(emptyState(), makeDoc({ id, name: 'caso.txt', kind, text, scope: 'current' })),
    age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
  const LINES = ['Temperatura de 38 días.', 'Temperatura 38 días.', 'T 38.', 'Temperatura 38,2 ºC.', 'PA 124/76 mmHg.', 'T4 libre 1,2 ng/dL.', 'Onda T negativa en V1-V3.', 'Temperatura axilar normal.'];
  it.each(LINES.map(line => [line]))('«%s» tras «Alergias:» no llega a alergias del plan (archivo TXT/PDF, pegado y texto)', line => {
    const text = `Varón de 52 años.\n${ALLERGY}${line}`;
    for (const kind of ['text', 'pdf', 'paste'] as const) expect(fileFacts(text, kind).allergies).toBe('alergia a penicilina con exantema.');
    expect(planFacts(text).allergies).toBe('alergia a penicilina con exantema.');
    const history = buildClinicalHistory(upsertDoc(emptyState(), makeDoc({ id: 'f1', name: 'caso.txt', kind: 'text', text, scope: 'current' })));
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.']);
    expect(renderHistory(history, { language: 'es' })).toContain(line);
  });
  it('la PA importada llega al plan como constante, no como alergia', () => {
    const facts = fileFacts(`Varón de 52 años.\n${ALLERGY}PA 124/76 mmHg.`, 'text');
    expect(facts.values.sbp).toBe('124'); expect(facts.values.dbp).toBe('76');
  });
  it('control: alérgenos importados tras «Alergias:» siguen en alergias del plan', () => {
    for (const line of ['Látex.', 'Amoxicilina.', 'Contraste yodado.', 'Paracetamol.']) {
      const text = `Varón de 52 años.\n${ALLERGY}${line}`;
      for (const kind of ['text', 'pdf'] as const) expect(fileFacts(text, kind).allergies).toBe(`alergia a penicilina con exantema.\n${line}`);
      expect(planFacts(text).allergies).toBe(`alergia a penicilina con exantema.\n${line}`);
    }
  });
  it('control: una concentración bajo «Medicación:» sigue en medicación', () => {
    const text = 'Varón de 52 años.\nMedicación: heparina sódica 5000 UI/mL.\nEnoxaparina 40 mg/0,4 mL.';
    const history = buildClinicalHistory(upsertDoc(emptyState(), makeDoc({ id: 'f1', name: 'caso.txt', kind: 'text', text, scope: 'current' })));
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(expect.arrayContaining(['Enoxaparina 40 mg/0,4 mL.']));
  });
});

describe('Codex 6 · fármaco con concentración tras «Alergias:» sigue siendo alergia', () => {
  const docState = (text: string, kind: 'text' | 'pdf') => upsertDoc(emptyState(), makeDoc({ id: 'f1', name: 'caso.txt', kind, text, scope: 'current' }));
  it.each([['Morfina 10 mg/mL: anafilaxia.'], ['Morfina 10 mg/mL.'], ['Heparina 5000 UI/mL: trombopenia.'], ['Amoxicilina 250 mg/5 mL: urticaria.']])('«%s»', line => {
    const text = `Varón de 52 años.\n${ALLERGY}${line}`;
    const expected = ['alergia a penicilina con exantema.', line];
    const history = buildClinicalHistory(stateOf(text));
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(expected);
    expect(sectionBody(renderHistory(history, { language: 'es' }), 4)).toContain(line.replace(/\.$/, ''));
    expect(quickItem(text, line)?.section).toBe('allergies');
    expect(planFacts(text).allergies.split('\n')[0]).toBe('alergia a penicilina con exantema.');
    expect(planFacts(text).allergies).toContain(line.split(' ')[0]);
    for (const kind of ['text', 'pdf'] as const) {
      expect(buildClinicalHistory(docState(text, kind)).sections.allergies_meds.map(entry => entry.text)).toEqual(expected);
      const facts = episodePlanFacts({ episodeId: 'synthetic-C47-codex-drug', sourceRevision: 1, workspaceText: '', integration: docState(text, kind),
        age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
      expect(facts.allergies).toContain(line.split(' ')[0]);
    }
  });
  it('control: «T4 libre 1,2 ng/dL.» sola sigue fuera de alergias', () => {
    const text = `Varón de 52 años.\n${ALLERGY}T4 libre 1,2 ng/dL.`;
    expect(buildClinicalHistory(stateOf(text)).sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.']);
    expect(planFacts(text).allergies).toBe('alergia a penicilina con exantema.');
  });
});
