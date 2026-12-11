/**
 * C47 «PA tras Alergias» en el recorrido principal de HC (/clinical-note → historia → revisión → usar como informe).
 * buildClinicalHistory integra con `narrative: true` (no quickPaste): una línea que ABRE con una constante medida no hereda la
 * cabecera de alergias o medicación habitual; va a «6. Exploración física y constantes» con su procedencia literal.
 * Datos sintéticos. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { emptyState, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { renderHistory } from '../clinical-note/history/historyDocument';
import ClinicalHistoryWorkspace from '../clinical-note/history/ClinicalHistoryWorkspace';

beforeAll(async () => { await i18n.changeLanguage('es'); });

const ALLERGY = 'Varón de 52 años.\nAlergias: alergia a penicilina con exantema.\nPA 124/76 mmHg.';
const MEDS = 'Varón de 52 años.\nMedicación habitual: enalapril 10 mg cada 24 h.\nPA 124/76 mmHg.';
const historyOf = (text: string) => buildClinicalHistory(upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind: 'paste', text })));
/** Body of a numbered section of the rendered document, up to the next numbered heading. */
const sectionBody = (doc: string, n: number) => {
  const start = doc.indexOf(`\n${n}. `);
  const end = doc.indexOf(`\n${n + 1}. `, start + 1);
  return doc.slice(start, end < 0 ? undefined : end);
};

describe('C47 PA tras Alergias · recorrido principal de HC (narrative)', () => {
  it.each([
    ['alergias', ALLERGY, 'allergies', 'alergia a penicilina con exantema.'],
    ['medicación habitual', MEDS, 'meds', 'enalapril 10 mg cada 24 h.'],
  ] as const)('tras %s: la PA va a constantes con su procedencia y el literal de la sección se conserva', (_, text, kept, literal) => {
    const history = historyOf(text);
    const block = history.sections.allergies_meds;
    expect(block.map(entry => [entry.section, entry.text])).toEqual([[kept, literal]]);
    expect(block.some(entry => /\d+\/\d+/.test(entry.text))).toBe(false);
    expect(history.vitals.map(entry => entry.text)).toEqual(['PA 124/76 mmHg.']);
    const start = text.indexOf('PA 124/76');
    expect(history.vitals[0]?.provenance).toEqual([{ docId: 'b1', batch: 1, start, end: start + 'PA 124/76 mmHg.'.length, quote: 'PA 124/76 mmHg.' }]);
    const doc = renderHistory(history, { language: 'es' });
    expect(sectionBody(doc, 4)).not.toContain('PA 124/76');
    expect(sectionBody(doc, 4)).toContain(literal);
    expect(sectionBody(doc, 6)).toContain('- PA 124/76 mmHg. ⟨aportación 1⟩');
    expect(sectionBody(doc, 6)).not.toContain('No consta');
  });

  it.each([['FC 88 lpm.'], ['SatO2 96 %.'], ['FR 18 rpm.']])('otras constantes medidas (%s) tampoco quedan en alergias', vital => {
    const history = historyOf(`Varón de 52 años.\nAlergias: alergia a penicilina con exantema.\n${vital}`);
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.']);
    expect(history.vitals.map(entry => entry.text)).toEqual([vital]);
  });

  it('«Temperatura 38,2 ºC.» sale de alergias con su literal íntegro (sin partir por la coma)', () => {
    const history = historyOf('Varón de 52 años.\nAlergias: alergia a penicilina con exantema.\nTemperatura 38,2 ºC.');
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.']);
    expect([...history.vitals, ...history.unclassified].map(entry => entry.text)).toContain('Temperatura 38,2 ºC.');
  });

  it.each([['Látex.'], ['Contraste yodado.'], ['Amoxicilina.'], ['NAC.']])('control: una línea sin valor medido (%s) sigue en alergias', line => {
    const history = historyOf(`Varón de 52 años.\nAlergias: alergia a penicilina con exantema.\n${line}`);
    expect(history.sections.allergies_meds.map(entry => entry.text)).toEqual(['alergia a penicilina con exantema.', line]);
    expect(history.vitals).toEqual([]);
  });

  it.each([['alergias', ALLERGY], ['medicación habitual', MEDS]])('tras revisar y «usar como informe» (%s), el texto enviado tiene la PA en la sección 6', (_, text) => {
    const onUseAsReport = vi.fn((sent: string) => (sent ? 'added' as const : 'exists' as const));
    render(<ClinicalHistoryWorkspace onUseAsReport={onUseAsReport} />);
    fireEvent.change(screen.getByTestId('hc-input'), { target: { value: text } });
    fireEvent.click(screen.getByTestId('hc-add'));
    expect(screen.getByTestId('hc-section-allergies_meds').textContent).not.toContain('PA 124/76');
    expect(screen.getByTestId('hc-section-exam').textContent).toContain('PA 124/76 mmHg.');
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByTestId('hc-use-report'));
    expect(onUseAsReport).toHaveBeenCalledTimes(1);
    const sent = onUseAsReport.mock.calls[0]?.[0] ?? '';
    expect(sectionBody(sent, 4)).not.toContain('PA 124/76');
    expect(sectionBody(sent, 6)).toContain('- PA 124/76 mmHg. ⟨aportación 1⟩');
  });
});
