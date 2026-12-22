import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { endLossLines, foldAccents, keepLossLines, WEIGHT_CHANGE_PATTERNS, weightChange, weightChangeAt } from './weightChange';
import { extractByRules, FORMULA_RULES } from './fastFieldRules';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';
import { offeredWeight } from '../test/writtenWeight';

// The cases shared with the server, FAST and the reconciliation live in narrative-measurement-cases.json.
const LOSSES = ['Pérdida de 5 kg en 2 meses.', 'Ha perdido 5 kg.', 'Pérdida de peso de 5 kg.', 'Pérdida de peso: 5 kg.', 'Perda de peso de 5 kg.', 'Weight loss: 5 kg.', '5 kg menos que hace un mes.', 'Ha ganado 5 kg.', 'El peso bajó 5 kg.', 'El peso descendió 5 kg.', 'Gasto bajo 5 kg en un mes.'];
const UNCLEAR = ['Pérdida de peso, 5 kg en 2 meses.', 'Ha bajado de 77 a 72 kg.', 'Ha perdido peso, 72 kg.', 'El peso bajo 5 kg.', 'Sodio bajo 72 kg.', 'Dolor abdominal bajo 72 kg.'];
const state = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'a', kind: 'paste', text }));
const history = (text: string) => buildClinicalHistory(state(text)).reconciliation.weight;
const plan = (text: string) => episodePlanFacts({ episodeId: 's', sourceRevision: 1, workspaceText: text, integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });

describe('a change of weight is not the weight', () => {
  it('keeps the same patterns as the server', () => {
    const server = readFileSync('../clinical/scripts/therapeutic_flow.py', 'utf8');
    const block = server.slice(server.indexOf('_WEIGHT_CHANGE_PATTERNS = {'), server.indexOf('_WEIGHT_CHANGE = {'));
    expect(Object.fromEntries([...block.matchAll(/^ {4}"([A-Z_]+)": r"(.*)",$/gm)].map(m => [m[1], m[2]]))).toEqual(WEIGHT_CHANGE_PATTERNS);
  });
  it.each(LOSSES)('no reader takes a weight from «%s»', text => {
    expect(history(text)).toMatchObject({ status: 'absent', value: null, calcAllowed: false });
    expect(plan(text).values.weight).toBeUndefined();
    expect(JSON.stringify(integrate(state(text)))).not.toContain('"key":"weight"');
    for (const tool of ['cockcroft-gault', 'bmi', 'bsa-mosteller']) expect(extractByRules(FORMULA_RULES[tool]!, text).values.weight_kg).toBeUndefined();
  });
  it.each(UNCLEAR)('leaves «%s» for review, without calculation', text => {
    expect(history(text)).toMatchObject({ status: 'conflicted', value: null, calcAllowed: false, needsReview: true });
    expect(plan(text).values.weight).toBeUndefined();
    expect(extractByRules(FORMULA_RULES['cockcroft-gault']!, text)).toMatchObject({ values: {}, ambiguities: [{ field: 'weight_kg', reason: 'conflict' }] });
  });
  it.each([
    ['Ha bajado de 77 a 72 kg.', ['77', '72'], '72'],
    ['Ha perdido peso, 72 kg.', ['72'], '72'],
    ['Peso 72 kg. Pérdida de peso, 5 kg en 2 meses.', ['72', '5'], '72'],
  ])('offers the written figures of «%s» and uses one only after it is chosen', (text, options, value) => {
    const open = history(text);
    expect(open).toMatchObject({ status: 'conflicted', value: null, options, calcAllowed: false });
    const chosen = buildClinicalHistory(state(text), [{ field: 'weight', value, fingerprint: open.fingerprint }] as never).reconciliation.weight;
    expect(chosen).toMatchObject({ status: 'reconciled', value, calcAllowed: true });
  });
  it.each(['Peso 72 kg, ha perdido 5 kg.', 'Ha perdido 5 kg. Peso 72 kg.', 'Peso 72 kg tras perder 5 kg.', 'Peso 72 kg.\nPérdida de peso de 5 kg.', 'Gasto bajo 72 kg.', 'Fibrinógeno bajo 72 kg.', 'Gasto cardíaco bajo 72 kg, bajó 5 kg.'])('still reads 72 kg in «%s»', text => {
    expect(offeredWeight(history(text))).toBe(72);
    expect(offeredWeight(plan(text).reconciliation.weight!)).toBe(72);
    expect(extractByRules(FORMULA_RULES['cockcroft-gault']!, text).values.weight_kg).toBe('72');
  });
  it('reads the accent of «bajó» in either Unicode form and never confuses it with «bajo»', () => {
    for (const form of ['NFC', 'NFD'] as const) {
      expect(foldAccents('El peso BAJÓ 5 kg'.normalize(form))).toBe('el peso bajado 5 kg');
      expect(foldAccents('Trabajó con gasto bajo'.normalize(form))).toBe('trabajo con gasto bajo');
      const text = 'Con buen gasto urinario bajó 5 kg'.normalize(form), at = text.indexOf('5');
      expect(weightChangeAt(text, at, at + 4)).toBe('change');
    }
    expect(weightChangeAt('Gasto bajo 72 kg', 11, 16)).toBeNull();
    expect(weightChangeAt('El peso bajo 5 kg', 13, 17)).toBe('unclear');
  });
  it('two current weights still conflict', () => {
    expect(history('Peso 72 kg. Peso 80 kg. Ha perdido 5 kg.')).toMatchObject({ status: 'conflicted', calcAllowed: false });
  });
  it.each(['diarrea desde hace 3 dias, 72 kg', 'nino 72 kg hace 3 dias fiebre', 'infarto anterior, peso 72 kg', 'bomba de noradrenalina, paciente de 72 kg', 'peso 72 kg', 'perdida de conocimiento, 72 kg', 'paciente de 72 kg que ha perdido peso', 'sin perdida de peso, 72 kg'])('finds no change at the figure of «%s»', text => {
    const at = text.indexOf('72');
    expect(weightChange(text, at, at + 5)).toBeNull();
  });
  it.each(['Pérdida de peso\n72 kg', 'Pérdida de peso\r\n72 kg', 'Pérdida de peso\n\n72 kg', 'Pérdida de peso en 2 meses \n- unos 72 kg', 'Pérdida de peso\n• 72 kg', 'Pérdida de peso\n(72 kg)', 'Pérdida de peso\nTotal 72 kg', 'Pérdida de peso, 72 kg'])('a weight under a loss that closes its line is unclear: %j', text => {
    const at = text.indexOf('72');
    expect(weightChangeAt(text, at, at + 5)).toBe('unclear');
  });
  it.each([['Pérdida de peso 72 kg', 'change'], ['Pérdida de peso:\n72 kg', 'change'], ['Pérdida de peso:\n• 72 kg', 'change'], ['Pérdida de peso\nde 72 kg', 'change'], ['Ha perdido\n72 kg', 'change'], ['La madre con pérdida de peso\n72 kg', 'change'], ['Sin pérdida de peso\n72 kg', null], ['Pérdida de peso\nPeso 72 kg', null]] as const)('%j is %s', (text, expected) => {
    const at = text.indexOf('72');
    expect(weightChangeAt(text, at, at + 5)).toBe(expected);
  });
  it.each([['Ha perdido\n• 72 kg', 'unclear'], ['Ha perdido\n- unos 72 kg', 'unclear'], ['Bajó\n* 72 kg', 'unclear'], ['Pérdida de\n• 72 kg', 'unclear'], ['Ha perdido:\n• 72 kg', 'change'], ['Ha perdido el conocimiento\n• 72 kg', null], ['Gasto bajo\n• 72 kg', null], ['Ha perdido\n• Peso 72 kg', null]] as const)('a list item under an open phrase: %j is %s', (text, expected) => {
    const at = text.indexOf('72');
    expect(weightChangeAt(text, at, at + 5)).toBe(expected);
  });
  it('only marks the end of a line that has a weight under it', () => {
    expect(endLossLines('perdida de peso\n72 kg')).toBe('perdida de peso,\n72 kg');
    for (const text of ['perdida de peso\n72 anos', 'perdida de peso\nastenia', 'perdida de peso 72 kg', 'la madre sin perdida de peso\n64 kg']) expect(endLossLines(text)).toBe(text);
  });
  it('keeps the end of the line in text pasted into a one-line box', () => {
    expect(keepLossLines('Bajó la TA\r\nPérdida de peso \r\n72 kg\r\nFiebre')).toBe('Bajó la TA\nPérdida de peso,\n72 kg\nFiebre');
    expect(keepLossLines('Fiebre\n72 kg')).toBe('Fiebre\n72 kg');
  });
});
