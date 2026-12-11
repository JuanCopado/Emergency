/**
 * C47 residuales de clasificación tras «Alergias:» (seguimiento de PR250, fuera del candidato congelado cfab3392):
 *  - «T.A. 124/76 mmHg» / «P.A. …»: el punto de la abreviatura no corta la frase y la línea es la constante PA;
 *  - un hallazgo ECG nombrado por su cambio («Inversión de onda T.», «Elevación del ST en V2-V4.») no es alérgeno;
 *  - un resultado de laboratorio escrito solo, de una lista cerrada de analitos exclusivamente de laboratorio, no es alérgeno;
 *  - la coma decimal no parte el literal de una alergia («Calcio 9,1 mg/dL»).
 * Abstención: lo que puede ser fármaco o producto (morfina, calcio, albúmina, hierro…) y cualquier línea con reacción conserva
 * el apartado de alergias. Literal y procedencia íntegros; no se infieren alérgenos ni valores. Datos sintéticos.
 * CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { renderHistory } from '../clinical-note/history/historyDocument';
import { toPlanInput } from '../clinical-note/history/contract';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

type Kind = 'paste' | 'text' | 'pdf';
const stateOf = (text: string, kind: Kind = 'paste') => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind, text, scope: 'current' }));
const quickItems = (text: string) => integrate(stateOf(text), { quickPasteId: 'b1' }).items.filter(item => item.text.trim());
const planFrom = (integration: ReturnType<typeof emptyState>, workspaceText = '') => episodePlanFacts({ episodeId: 'synthetic-C47-residuales', sourceRevision: 1,
  workspaceText, integration, age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
const sectionBody = (doc: string, n: number) => {
  const start = doc.indexOf(`\n${n}. `);
  const end = doc.indexOf(`\n${n + 1}. `, start + 1);
  return doc.slice(start, end < 0 ? undefined : end);
};
const ALLERGY = 'Alergias: alergia a penicilina con exantema.\n';
const PENICILLIN = 'alergia a penicilina con exantema.';
const allergyTexts = (text: string, kind: Kind = 'paste') => buildClinicalHistory(stateOf(text, kind)).sections.allergies_meds.map(entry => entry.text);

/** The line leaves the allergy section in every path: HC (paste and imported file), reviewed contract, text document, quick
 *  paste, and the classic plan from an imported TXT/PDF and from pasted text. Literal and provenance unchanged. */
function expectOutOfAllergies(line: string) {
  const text = `Varón de 52 años.\n${ALLERGY}${line}`;
  const start = text.indexOf(line);
  for (const kind of ['paste', 'text', 'pdf'] as const) expect(allergyTexts(text, kind)).toEqual([PENICILLIN]);
  const history = buildClinicalHistory(stateOf(text));
  const doc = renderHistory(history, { language: 'es' });
  expect(doc).toContain(line);
  expect(sectionBody(doc, 4)).not.toContain(line.replace(/\.$/, ''));
  const contract = toPlanInput(history);
  const fact = contract.facts.find(entry => entry.text === line);
  const allergySection = contract.facts.find(entry => entry.text === PENICILLIN)?.section;
  expect(allergySection).toBeTruthy();
  expect(fact?.section).not.toBe(allergySection);
  expect(fact?.source).toEqual([{ batch: 1, doc: 'b1', start, end: start + line.length, quote: line }]);
  expect(contract.facts.filter(entry => entry.section === allergySection).map(entry => entry.text)).toEqual([PENICILLIN]);
  const item = quickItems(text).find(entry => entry.text === line);
  expect(item?.section).not.toBe('allergies');
  for (const kind of ['text', 'pdf'] as const) expect(planFrom(stateOf(text, kind)).allergies).toBe(PENICILLIN);
  expect(planFrom(emptyState(), text).allergies).toBe(PENICILLIN);
}
function expectKeepsAllergy(line: string) {
  const text = `Varón de 52 años.\n${ALLERGY}${line}`;
  for (const kind of ['paste', 'text', 'pdf'] as const) expect(allergyTexts(text, kind)).toEqual([PENICILLIN, line]);
  expect(sectionBody(renderHistory(buildClinicalHistory(stateOf(text)), { language: 'es' }), 4)).toContain(line.replace(/\.$/, ''));
  expect(quickItems(text).find(entry => entry.text === line)?.section).toBe('allergies');
  for (const kind of ['text', 'pdf'] as const) expect(planFrom(stateOf(text, kind)).allergies).toBe(`${PENICILLIN}\n${line}`);
  expect(planFrom(emptyState(), text).allergies).toBe(`${PENICILLIN}\n${line}`);
}

describe('C47 residual «T.A.» / «P.A.» → constante PA', () => {
  it.each([['T.A. 124/76 mmHg.'], ['T.A.: 124/76 mmHg.'], ['T.A. 124/76.'], ['P.A. 124/76 mmHg.'], ['P.A.: 124/76 mmHg.']])('«%s»', line => {
    expectOutOfAllergies(line);
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).toEqual([line]);
      const bp = integrate(stateOf(text), { narrative: true }).items.flatMap(item => item.facts ?? []).filter(fact => fact.kind === 'vital' && fact.key === 'bp');
      expect(bp.map(fact => fact.value)).toEqual(['124/76']);
      expect(quickItems(text).find(entry => entry.text === line)?.section).toBe('vitals');
      for (const kind of ['text', 'pdf'] as const) {
        const facts = planFrom(stateOf(text, kind));
        expect([facts.values.sbp, facts.values.dbp]).toEqual(['124', '76']);
      }
    }
  });
});

describe('C47 residual · hallazgo ECG tras «Alergias:» → clasificación por frase', () => {
  it.each([['Inversión de onda T.'], ['Inversión de onda T en V1-V3.'], ['Elevación del ST en V2-V4.'], ['Descenso del ST en cara lateral.'], ['Aplanamiento de la onda T en cara inferior.']])('«%s»', line => {
    expectOutOfAllergies(line);
  });
});

describe('C47 residual · resultado de laboratorio solo, analito exclusivamente de laboratorio', () => {
  it.each([['Ferritina 120 ng/mL.'], ['LDH 300 U/L.'], ['CK 200 U/L.'], ['GGT 40 U/L.'], ['Lipasa 60 U/L.'], ['Ácido úrico 6,1 mg/dL.'], ['HbA1c 6,5 %.'], ['VSG 30 mm/h.']])('«%s»', line => {
    expectOutOfAllergies(line);
    // Abstención: no se crea ningún valor de laboratorio que el texto no permite reconocer.
    const text = `Varón de 52 años.\n${ALLERGY}${line}`;
    const items = integrate(stateOf(text), { narrative: true }).items;
    expect(items.flatMap(item => item.facts ?? []).filter(fact => fact.kind === 'lab' || fact.kind === 'gas')).toEqual([]);
    expect(items.filter(item => item.section === 'allergies').map(item => item.text)).toEqual([PENICILLIN]);
  });
  it('una línea sin clasificar en entrada rápida queda como texto que requiere clasificación', () => {
    for (const line of ['Inversión de onda T.', 'Ferritina 120 ng/mL.']) {
      expect(quickItems(`Varón de 52 años.\n${ALLERGY}${line}`).find(entry => entry.text === line)?.section).toBe('unassigned');
    }
  });
});

describe('C47 residuales · controles de abstención', () => {
  it.each([['Morfina 10 mg/mL.'], ['Morfina 10 mg/mL: anafilaxia.'], ['Látex.'], ['Heparina 5000 UI/mL: trombopenia.'],
    ['Calcio 9,1 mg/dL.'], ['Albúmina 3,5 g/dL.'], ['Hierro 60 µg/dL.'], ['Fibrinógeno 400 mg/dL.'], ['Ferritina 120 ng/mL: urticaria.']])('«%s» sigue en alergias, literal íntegro', line => {
    expectKeepsAllergy(line);
  });
  it('la coma de una lista de alérgenos sigue separando entradas', () => {
    expect(allergyTexts(`Varón de 52 años.\n${ALLERGY}Penicilina, amoxicilina.`)).toEqual([PENICILLIN, 'Penicilina', 'amoxicilina.']);
  });
  it('«Inversión de onda T. Resto normal.» sin alergias conserva su corte de frase', () => {
    expect(quickItems('Varón de 52 años.\nInversión de onda T. Resto normal.').map(item => item.text)).toEqual(expect.arrayContaining(['Inversión de onda T.', 'Resto normal.']));
  });
  it('«T. 38,2 ºC» (PR250) sigue siendo temperatura', () => {
    const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}T. 38,2 ºC.`));
    expect(history.vitals.map(entry => entry.text)).toEqual(['T. 38,2 ºC.']);
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual([PENICILLIN]);
  });
});
