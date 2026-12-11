/**
 * C47 «T. 38»: la «T» seguida de punto («T. 38,2 ºC») no corta la frase antes de la cifra. Con unidad escrita o sitio de
 * medición es la temperatura (HC principal, entrada rápida y plan, sola o tras «Alergias:»), con literal, valor, unidad y
 * procedencia íntegros. Sin unidad («T. 38.») no es una constante (abstención, como «T 38») y tras «Alergias:» no es alérgeno.
 * «Inversión de onda T. Resto normal.» conserva su límite de frase. Datos sintéticos.
 * CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { renderHistory } from '../clinical-note/history/historyDocument';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

const stateOf = (text: string, kind: 'paste' | 'text' = 'paste') => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind, text }));
const quickItems = (text: string) => integrate(stateOf(text), { quickPasteId: 'b1' }).items.filter(item => item.text.trim());
const tempFacts = (items: { facts?: { kind: string; key?: string; value?: string; unit?: string | null; unitImplied?: string | null }[] }[]) =>
  items.flatMap(item => item.facts ?? []).filter(fact => fact.kind === 'vital' && fact.key === 'temp').map(fact => [fact.value, fact.unit, fact.unitImplied]);
const filePlanAllergies = (text: string) => episodePlanFacts({ episodeId: 'synthetic-C47-tpunto', sourceRevision: 1, workspaceText: '',
  integration: stateOf(text, 'text'), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' }).allergies;
const sectionBody = (doc: string, n: number) => {
  const start = doc.indexOf(`\n${n}. `);
  const end = doc.indexOf(`\n${n + 1}. `, start + 1);
  return doc.slice(start, end < 0 ? undefined : end);
};
const ALLERGY = 'Alergias: alergia a penicilina con exantema.\n';
const PENICILLIN = 'alergia a penicilina con exantema.';

describe('C47 «T.» con unidad o sitio → temperatura', () => {
  it.each([['T. 38,2 ºC.', '38,2'], ['T. 38 ºC.', '38'], ['T.: 37,5 °C.', '37,5'], ['T. 39 C.', '39'], ['T. axilar 38,2 ºC.', '38,2']])('«%s»', (line, value) => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).toEqual([line]);
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? [PENICILLIN] : []);
      const start = text.indexOf(line);
      expect(history.vitals[0]?.provenance).toEqual([{ docId: 'b1', batch: 1, start, end: start + line.length, quote: line }]);
      const doc = renderHistory(history, { language: 'es' });
      expect(sectionBody(doc, 6)).toContain(`- ${line} ⟨aportación 1⟩`);
      expect(sectionBody(doc, 4)).not.toContain('ºC');
      expect(tempFacts(integrate(stateOf(text), { narrative: true }).items)).toEqual([[value, '°C', null]]);
      const item = quickItems(text).find(entry => entry.text === line);
      expect(item?.section).toBe('vitals');
      expect(tempFacts(item ? [item] : [])).toEqual([[value, '°C', null]]);
      expect(filePlanAllergies(text)).toBe(pre ? PENICILLIN : '');
    }
  });
});

describe('C47 «T.» sin unidad → abstención', () => {
  it.each([['T. 38.'], ['T. 38,2.'], ['T.: 37,5.']])('«%s» no es constante ni alérgeno; literal íntegro', line => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).not.toContain(line);
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? [PENICILLIN] : []);
      expect(renderHistory(history, { language: 'es' })).toContain(line);
      expect(tempFacts(integrate(stateOf(text), { narrative: true }).items)).toEqual([]);
      const item = quickItems(text).find(entry => entry.text === line);
      expect(item?.section).toBe('unassigned');
      expect(tempFacts(quickItems(text))).toEqual([]);
      expect(filePlanAllergies(text)).toBe(pre ? PENICILLIN : '');
    }
  });
});

describe('C47 «T.» · controles', () => {
  it('«Inversión de onda T. Resto normal.» conserva su límite de frase y no produce temperatura', () => {
    const text = 'Varón de 52 años.\nInversión de onda T. Resto normal.';
    expect(quickItems(text).map(item => item.text)).toEqual(expect.arrayContaining(['Inversión de onda T.', 'Resto normal.']));
    expect(tempFacts(quickItems(text))).toEqual([]);
  });
  it.each([['T 38,2 ºC.'], ['Temperatura 38,2 ºC.'], ['Tª axilar 37,8 ºC.']])('«%s» sin cambios', line => {
    const item = quickItems(`Varón de 52 años.\n${line}`).find(entry => entry.text === line);
    expect(item?.section).toBe('vitals');
    expect(tempFacts(item ? [item] : [])).toHaveLength(1);
  });
  it('alérgenos tras «Alergias:» siguen en alergias', () => {
    for (const line of ['Látex.', 'Morfina 10 mg/mL: anafilaxia.']) {
      const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}${line}`));
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual([PENICILLIN, line]);
    }
  });
});
