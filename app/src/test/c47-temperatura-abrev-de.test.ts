/**
 * C47 «Temp.» y «Temperatura axilar de 38,2»: la abreviatura «Temp.» (con punto) y el conector «de» entre la etiqueta o el
 * sitio de medición y el valor son la misma constante medida, en la HC principal (narrative) y en la entrada rápida, sola o
 * tras «Alergias:». El punto de «Temp.» no parte la frase y la coma decimal no la trocea; literal, valor y procedencia íntegros.
 * Sin cifra plausible («Temperatura axilar de 2 días», «Temp. normal») no hay temperatura; «Fiebre de 38,2 ºC» y
 * «Temporal derecho» no cambian.
 * Datos sintéticos. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { renderHistory } from '../clinical-note/history/historyDocument';

const stateOf = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind: 'paste', text }));
const quick = (text: string) => integrate(stateOf(text), { quickPasteId: 'b1' }).items.filter(item => item.text.trim());
const sectionBody = (doc: string, n: number) => {
  const start = doc.indexOf(`\n${n}. `);
  const end = doc.indexOf(`\n${n + 1}. `, start + 1);
  return doc.slice(start, end < 0 ? undefined : end);
};
const ALLERGY = 'Alergias: alergia a penicilina con exantema.\n';

describe('C47 temperatura con «Temp.» o con «de» antes del valor → constantes', () => {
  it.each([
    ['Temp. 38,2 ºC.', '38,2'], ['Temp.: 37,5 °C.', '37,5'], ['Temp. 38,2.', '38,2'], ['Temp. axilar 38,2 ºC.', '38,2'],
    ['Temperatura axilar de 38,2 ºC.', '38,2'], ['Temperatura axilar de 38,2.', '38,2'], ['Temperatura de 38,2 ºC.', '38,2'],
    ['Temp. de 38 °C.', '38'], ['Tª axilar de 37,8 ºC.', '37,8'],
  ])('«%s» va a constantes en HC y entrada rápida, sola y tras «Alergias:», con literal y valor íntegros', (line, value) => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).toEqual([line]);
      expect(history.unclassified.map(entry => entry.text)).toEqual([]);
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? ['alergia a penicilina con exantema.'] : []);
      const start = text.indexOf(line);
      expect(history.vitals[0]?.provenance).toEqual([{ docId: 'b1', batch: 1, start, end: start + line.length, quote: line }]);
      const item = quick(text).find(entry => entry.text === line);
      expect(item?.section).toBe('vitals');
      expect(item?.facts?.filter(fact => fact.kind === 'vital' && fact.key === 'temp').map(fact => fact.value)).toEqual([value]);
    }
  });

  it('documento HC: «Temp. 38,2 ºC.» y «Temperatura axilar de 38,2.» figuran en el apartado 6, no en el 4', () => {
    for (const line of ['Temp. 38,2 ºC.', 'Temperatura axilar de 38,2.']) {
      const doc = renderHistory(buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}${line}`)), { language: 'es' });
      expect(sectionBody(doc, 6)).toContain(`- ${line} ⟨aportación 1⟩`);
      expect(sectionBody(doc, 4)).not.toContain('38');
    }
  });

  it.each([['Temp. normal.'], ['Temperatura axilar de 2 días.'], ['Temperatura de difícil control.'], ['Temporal derecho doloroso.'], ['Temperamento tranquilo.']])(
    'control: «%s» no produce una temperatura', line => {
      const text = `Varón de 52 años.\n${line}`;
      expect(buildClinicalHistory(stateOf(text)).vitals.map(entry => entry.text)).not.toContain(line);
      const item = quick(text).find(entry => entry.text === line);
      expect(item?.facts?.some(fact => fact.kind === 'vital' && fact.key === 'temp') ?? false).toBe(false);
    });

  it('control: «Fiebre de 38,2 ºC.» sigue como enfermedad actual en la HC', () => {
    const history = buildClinicalHistory(stateOf('Varón de 52 años.\nFiebre de 38,2 ºC.'));
    expect(history.sections.hpi.map(entry => entry.text)).toContain('Fiebre de 38,2 ºC.');
    expect(history.vitals.map(entry => entry.text)).toEqual([]);
  });

  it('control: una línea sin valor medido tras «Alergias:» sigue en alergias', () => {
    const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}Temp. normal.`));
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.', 'Temp. normal.']);
  });
});
