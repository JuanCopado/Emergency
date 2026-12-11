/**
 * C47 «Temperatura 38,2 ºC sin asignar»: una línea que abre con «Temperatura»/«Temp»/«Tª» y un valor medido es una constante,
 * en la entrada rápida y en el recorrido principal de HC (narrative), sola o tras «Alergias:». Literal y valor íntegros.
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

describe('C47 temperatura medida → constantes', () => {
  it.each([
    ['Temperatura 38,2 ºC.', '38,2'], ['Temperatura 38.2 °C.', '38.2'], ['Temperatura: 38,2 ºC.', '38,2'], ['Tª 38,2 ºC.', '38,2'], ['Temp 38,2 ºC.', '38,2'],
  ])('HC y entrada rápida: «%s» va a constantes con su literal, sola y tras «Alergias:»', (line, value) => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).toEqual([line]);
      expect(history.unclassified.map(entry => entry.text)).not.toContain(line);
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? ['alergia a penicilina con exantema.'] : []);
      const start = text.indexOf(line);
      expect(history.vitals[0]?.provenance).toEqual([{ docId: 'b1', batch: 1, start, end: start + line.length, quote: line }]);
      const item = quick(text).find(entry => entry.text === line);
      expect(item?.section).toBe('vitals');
      expect(item?.facts?.find(fact => fact.kind === 'vital' && fact.key === 'temp')?.value).toBe(value);
    }
  });

  it('documento HC: la temperatura figura en «6. Exploración física y constantes», no en la sección 4 ni sin clasificar', () => {
    const doc = renderHistory(buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}Temperatura 38,2 ºC.`)), { language: 'es' });
    expect(sectionBody(doc, 6)).toContain('- Temperatura 38,2 ºC. ⟨aportación 1⟩');
    expect(sectionBody(doc, 4)).not.toContain('38,2');
  });

  it.each([['Temperamento tranquilo.'], ['Fiebre de 38,2 ºC.']])('control: «%s» no se reclasifica como constante en HC', line => {
    const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${line}`));
    expect(history.vitals.map(entry => entry.text)).not.toContain(line);
  });

  it('control: una línea sin valor medido tras «Alergias:» sigue en alergias', () => {
    const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}Látex.`));
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.', 'Látex.']);
  });
});
