/**
 * C47 «T 38,2 ºC» y «Temperatura axilar 38,2 ºC»: una «T» sola con unidad de grados/Celsius escrita, o la etiqueta de
 * temperatura seguida del sitio de medición, es una constante medida, en la HC principal (narrative) y en la entrada rápida,
 * sola o tras «Alergias:»; el literal, el valor y la procedencia se conservan íntegros (sin partir por la coma decimal).
 * Una «T» sin unidad, T4, la onda T y una temperatura sin cifra no se reclasifican.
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

describe('C47 temperatura con «T» sola o con sitio de medición → constantes', () => {
  it.each([
    ['T 38,2 ºC.', '38,2'], ['T: 37,5 °C.', '37,5'], ['T 38 C.', '38'],
    ['Temperatura axilar 38,2 ºC.', '38,2'], ['Temperatura timpánica 39,1 ºC.', '39,1'], ['Tª axilar 37,8 ºC.', '37,8'], ['Temperatura rectal 38 °C.', '38'],
  ])('«%s» va a constantes en HC y entrada rápida, sola y tras «Alergias:», con literal y valor íntegros', (line, value) => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).toEqual([line]);
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? ['alergia a penicilina con exantema.'] : []);
      const start = text.indexOf(line);
      expect(history.vitals[0]?.provenance).toEqual([{ docId: 'b1', batch: 1, start, end: start + line.length, quote: line }]);
      const item = quick(text).find(entry => entry.text === line);
      expect(item?.section).toBe('vitals');
      expect(item?.facts?.filter(fact => fact.kind === 'vital' && fact.key === 'temp').map(fact => fact.value)).toEqual([value]);
    }
  });

  it('documento HC: «T 38,2 ºC.» y «Temperatura axilar 38,2 ºC.» figuran en el apartado 6, no en el 4', () => {
    for (const line of ['T 38,2 ºC.', 'Temperatura axilar 38,2 ºC.']) {
      const doc = renderHistory(buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}${line}`)), { language: 'es' });
      expect(sectionBody(doc, 6)).toContain(`- ${line} ⟨aportación 1⟩`);
      expect(sectionBody(doc, 4)).not.toContain('38');
    }
  });

  it.each([['T 38.'], ['T4 libre 1,2 ng/dL.'], ['Onda T negativa en V1-V3.'], ['Temperatura axilar normal.']])('control: «%s» no produce una temperatura', line => {
    const text = `Varón de 52 años.\n${line}`;
    expect(buildClinicalHistory(stateOf(text)).vitals.map(entry => entry.text)).not.toContain(line);
    const item = quick(text).find(entry => entry.text === line);
    expect(item?.facts?.some(fact => fact.kind === 'vital' && fact.key === 'temp') ?? false).toBe(false);
  });

  it('control: una línea sin valor medido tras «Alergias:» sigue en alergias', () => {
    const history = buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}Látex.`));
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.', 'Látex.']);
  });
});
