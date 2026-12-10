import { describe, expect, it } from 'vitest';
import { emptyState, makeDoc, upsertDoc } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';

// C43/F5: «Alergias medicamentosas: no conocidas» es una declaración general escrita, no una negación específica de un
// alérgeno; el documento no puede decir a la vez «negadas expresamente … no conocidas» y «Alergias: no consta». Ficticio.
const render = (language: 'es' | 'pt' | 'en', ...texts: string[]) => renderHistory(buildClinicalHistory(texts.reduce(
  (state, text, i) => upsertDoc(state, makeDoc({ id: `a${i + 1}`, name: `A${i + 1}`, kind: 'paste', text })), emptyState())), { language, withSources: false });
const allergyBlock = (text: string) => text.slice(text.indexOf('4. '), text.indexOf('5. '));

describe('C43/F5 · declaración general de alergias frente a negación específica y «no consta»', () => {
  it.each([
    ['es', 'Alergias medicamentosas: no conocidas.', 'Ausencia de alergias conocidas, según el texto (declaración general escrita; requiere confirmación)', 'no conocidas.'],
    ['es', 'Sin alergias medicamentosas conocidas.', 'Ausencia de alergias conocidas, según el texto (declaración general escrita; requiere confirmación)', 'Sin alergias medicamentosas conocidas.'],
    ['pt', 'Alergias: sem alergias conhecidas.', 'Ausência de alergias conhecidas, segundo o texto (declaração geral escrita; requer confirmação)', 'sem alergias conhecidas.'],
    ['en', 'Allergies: no known drug allergies.', 'No known allergies, as written (general written statement; requires confirmation)', 'no known drug allergies.'],
  ] as const)('%s · %s', (language, text, header, literal) => {
    const block = allergyBlock(render(language, text));
    expect(block).toContain(`${header}:\n- ${literal}`);
    expect(block).not.toMatch(/no consta|não consta|not documented/iu);
    expect(block).not.toMatch(/negación específica|negação específica|specific denial/iu);
  });
  it('una negación específica conserva la regla aprobada (HC-PT-01): negada expresamente y «no consta»', () => {
    const block = allergyBlock(render('es', 'Niega alergia a penicilina.'));
    expect(block).toContain('Alergias negadas expresamente (negación específica; no equivale a «sin alergias»):\n- Niega alergia a penicilina.');
    expect(block).toContain('Alergias: no consta (no se ha documentado; no equivale a «sin alergias»).');
  });
  it('sin texto de alergias: «no consta»; nunca se fabrica «sin alergias conocidas»', () => {
    const block = allergyBlock(render('es', 'Varón de 40 años que acude por tos.'));
    expect(block).toContain('Alergias: no consta (no se ha documentado; no equivale a «sin alergias»).');
    expect(block).not.toMatch(/Ausencia de alergias conocidas/u);
  });
  it('alergia documentada y declaración general: ambas visibles, sin «no consta»', () => {
    const block = allergyBlock(render('es', 'Alergia a penicilina.', 'Alergias: no conocidas.'));
    expect(block).toContain('Alergias:\n- Alergia a penicilina.');
    expect(block).toContain('Ausencia de alergias conocidas, según el texto (declaración general escrita; requiere confirmación):\n- no conocidas.');
    expect(block).not.toMatch(/no consta/u);
  });
});
