/**
 * C47 «T.ª» y «Temperatura de 38 días»: la abreviatura «T.ª» (punto antes de ª/º/°) es la etiqueta de temperatura, en la HC
 * principal (narrative) y en la entrada rápida, sola o tras «Alergias:», con literal, valor y procedencia íntegros. Una cifra
 * seguida de una unidad de tiempo («38 días», «39 horas», «38 h», «37 semanas») es una duración: no produce temperatura ni
 * pasa a constantes, y un decimal no se recorta para forzarla. «T.A.» (tensión arterial) y «a las 10 h» no cambian.
 * Datos sintéticos. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { renderHistory } from '../clinical-note/history/historyDocument';

const stateOf = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind: 'paste', text }));
const quick = (text: string) => integrate(stateOf(text), { quickPasteId: 'b1' }).items.filter(item => item.text.trim());
const tempValues = (text: string) => quick(text).flatMap(item => item.facts ?? []).filter(fact => fact.kind === 'vital' && fact.key === 'temp').map(fact => fact.value);
const sectionBody = (doc: string, n: number) => {
  const start = doc.indexOf(`\n${n}. `);
  const end = doc.indexOf(`\n${n + 1}. `, start + 1);
  return doc.slice(start, end < 0 ? undefined : end);
};
const ALLERGY = 'Alergias: alergia a penicilina con exantema.\n';

describe('C47 «T.ª» → constantes', () => {
  it.each([
    ['T.ª 38,2 ºC.', '38,2'], ['T.ª: 37,5 °C.', '37,5'], ['T.ª axilar 38,2 ºC.', '38,2'], ['T.ª axilar de 37,8 ºC.', '37,8'], ['T.ª 38,2.', '38,2'],
  ])('«%s» va a constantes en HC y entrada rápida, sola y tras «Alergias:», con literal y valor íntegros', (line, value) => {
    for (const pre of ['', ALLERGY]) {
      const text = `Varón de 52 años.\n${pre}${line}`;
      const history = buildClinicalHistory(stateOf(text));
      expect(history.vitals.map(entry => entry.text)).toEqual([line]);
      expect(history.unclassified.map(entry => entry.text)).toEqual([]);
      expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(pre ? ['alergia a penicilina con exantema.'] : []);
      const start = text.indexOf(line);
      expect(history.vitals[0]?.provenance).toEqual([{ docId: 'b1', batch: 1, start, end: start + line.length, quote: line }]);
      expect(quick(text).find(entry => entry.text === line)?.section).toBe('vitals');
      expect(tempValues(text)).toEqual([value]);
    }
  });

  it('documento HC: «T.ª 38,2 ºC.» figura en el apartado 6, no en el 4', () => {
    const doc = renderHistory(buildClinicalHistory(stateOf(`Varón de 52 años.\n${ALLERGY}T.ª 38,2 ºC.`)), { language: 'es' });
    expect(sectionBody(doc, 6)).toContain('- T.ª 38,2 ºC. ⟨aportación 1⟩');
    expect(sectionBody(doc, 4)).not.toContain('38');
  });
});

describe('C47 cifra seguida de unidad de tiempo → duración, no temperatura', () => {
  it.each([['Temperatura de 38 días.'], ['Temperatura 38 días.'], ['Temperatura de 38,5 días.'], ['Temperatura axilar de 39 horas.'], ['Temp. de 38 h.'], ['Tª de 37 semanas.']])(
    '«%s» no produce temperatura ni va a constantes (sola o tras «Alergias:»)', line => {
      for (const pre of ['', ALLERGY]) {
        const text = `Varón de 52 años.\n${pre}${line}`;
        expect(buildClinicalHistory(stateOf(text)).vitals).toEqual([]);
        expect(quick(text).some(item => item.section === 'vitals')).toBe(false);
        expect(tempValues(text)).toEqual([]);
      }
    });

  it.each([['Temperatura 38 a las 10 h.', '38'], ['Temperatura de 38,2 ºC.', '38,2'], ['Temp. 38,2 ºC.', '38,2'], ['T 38,2 ºC.', '38,2']])(
    'control: «%s» sigue siendo temperatura medida', (line, value) => {
      const text = `Varón de 52 años.\n${line}`;
      expect(buildClinicalHistory(stateOf(text)).vitals.map(entry => entry.text)).toEqual([line]);
      expect(tempValues(text)).toEqual([value]);
    });

  it('control: «T.A. 120/80.» no se convierte en temperatura', () => {
    expect(tempValues('Varón de 52 años.\nT.A. 120/80.')).toEqual([]);
  });

  it('control: «Fiebre de 38,2 ºC.» sigue en enfermedad actual de la HC', () => {
    const history = buildClinicalHistory(stateOf('Varón de 52 años.\nFiebre de 38,2 ºC.'));
    expect(history.sections.hpi.map(entry => entry.text)).toContain('Fiebre de 38,2 ºC.');
    expect(history.vitals).toEqual([]);
  });
});
