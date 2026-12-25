import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ClinicalNoteDraftProvider } from '../clinical-note/draft';
import { originalPhrases, reconcile, textAfter, textBefore } from '../clinical-note/factReconciliation';
import { demographicFill } from '../clinical-note/integration/demographicFill';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { quoteDose, resolveFast } from '../lib/fastResolver';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

type Row = [string, number | string | null];
const table = JSON.parse(readFileSync('../clinical/tests/fixtures/narrative-measurement-cases.json', 'utf8')) as Record<'weight' | 'age' | 'dose', Row[]>;
const texts = [...new Set([...table.weight, ...table.age, ...table.dose].map(([text]) => text))];
/** The table in parts, so that no single test has to read it whole. */
const parts = Array.from({ length: Math.ceil(texts.length / 80) }, (_, index) => [index + 1, texts.slice(index * 80, index * 80 + 80)] as const);
const flat = (text: string) => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
const planOf = (workspaceText: string) => episodePlanFacts({ episodeId: 'synthetic', sourceRevision: 1, workspaceText, integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
/** Every short request is shown whole: nothing written beside the figure is hidden. */
const whole = (phrase: string, text: string) => expect(flat(text).length > 80 ? flat(text).includes(phrase.replace(/^…|…$/gu, '')) : phrase === flat(text), `«${phrase}» of «${text}»`).toBe(true);

afterEach(cleanup);

it('the parts cover the whole table', () => expect(parts.flatMap(([, part]) => part)).toEqual(texts));

describe('the original phrase is shown beside every reading that is offered', () => {
  it.each(parts)('in FAST (part %i)', (_, part) => {
    for (const text of part) {
      const read = resolveFast(text);
      for (const value of read.weightOptions) whole(read.weightQuotes[value]!, text);
      if (read.ageYears !== null || read.ageMonths !== null) whole(read.ageQuote, text);
      if (read.dose) { whole(read.doseQuote, text); whole(quoteDose(text, read.dose.value), text); }
    }
  });

  it.each(parts)('in the history and in the plan, also when two values are in conflict (part %i)', (_, part) => {
    for (const text of part) {
      const state = upsertDoc(emptyState(), makeDoc({ id: 'paste', name: 'Synthetic', kind: 'paste', text, scope: 'current' }));
      const { items } = integrate(state, { quickPasteId: 'paste' });
      const read = reconcile(items.map(item => ({ id: item.key, text: item.text, docId: item.docId, order: item.start, offset: item.start, before: textBefore(state.docs, item), after: textAfter(state.docs, item) })));
      for (const field of ['weight', 'age'] as const) if (read[field].options.length) for (const phrase of originalPhrases(state.docs, items, read[field].observations)) whole(phrase, text);
      const plan = planOf(text);
      for (const field of ['weight', 'age'] as const) if (plan.reconciliation[field]?.options.length) {
        expect(plan.contexts?.[field]?.length, text).toBeGreaterThan(0);
        for (const phrase of plan.contexts![field]!) whole(phrase, text);
      }
      const fill = demographicFill(integrate(state, { quickPasteId: 'paste' }), state, { age: '', ageUnit: 'years', sex: 'unknown' });
      if (fill.age) whole(fill.agePhrase!, text);
    }
  });

  it.each([['Peso previo, TA 118/76, 69 kg', 'weight'], ['Peso 72 kg.\nMadre\nPeso 80 kg', 'weight'], ['Varón de 60 años. TA 120/80', 'age']] as const)('on the screen of the plan: «%s»', (text, field) => {
    render(<MemoryRouter><ClinicalNoteDraftProvider><EpisodeFactsPanel episode={planOf(text)}/></ClinicalNoteDraftProvider></MemoryRouter>);
    expect(screen.getAllByTestId(`plan-${field}-phrase`).map(entry => entry.textContent)).toContain(`En el texto: «${flat(text)}»`);
  });
});

describe('the phrase beside a dose shows that dose, however it is written', () => {
  const before = `Paciente trasladado desde otro centro. Furosemida 5 mg iv en la ambulancia. ${'Sin otros datos de interés. '.repeat(8)}`;
  it.each(['5 mcg/min', '5.0 mcg/min', '5.00 mcg/min', '05 mcg/min', '５ mcg/min', '5．0 mcg/min', '𝟓 mcg/min', '5 ㎍/min', '5 ｍｃｇ/min', '5.0\nmcg/min', '5.0 microgramos por minuto', '5 m\u0301cg/min', '5\u00ad mcg/min', '5.0 微克/分钟'])('isoprenalina %s', written => {
    const text = `${before}Isoprenalina ${written}`, read = resolveFast(text);
    expect(read.dose).toEqual({ value: 5, unit: 'mcg/min' });
    for (const phrase of [read.doseQuote, quoteDose(text, 5)]) expect(phrase).toContain(`Isoprenalina ${flat(written)}`);
  });
  it('leaves out other figures, also the same one where it is not a rate', () => {
    const phrase = quoteDose(`Furosemida 5 mg, enoxaparina 50 mcg/min, 1.5 mg/h. ${'Sin otros datos de interés. '.repeat(8)}Isoprenalina 5.0 mcg/min`, 5);
    expect(phrase).toContain('Isoprenalina 5.0 mcg/min');
    expect(phrase).not.toContain('Furosemida');
  });
  it.each(['5 micrógramos/min', '5 m\u0301cg/min', '5\u200b mcg/min', '5 \u200bmcg/min', '5\u00ad mcg/min', '5.0 mcg/min'])('is not another drug written per 24 h, per ml or per kg: %s', written => {
    const text = `Omeprazol 5 mg/24 h, morfina 5 mg/ml, amoxicilina 5 mg/kg, furosemida 5 mg por la mañana. ${'Sin otros datos de interés. '.repeat(8)}Isoprenalina ${written}`, read = resolveFast(text);
    expect(read.dose).toEqual({ value: 5, unit: 'mcg/min' });
    for (const phrase of [read.doseQuote, quoteDose(text, 5)]) {
      expect(phrase).toContain('Isoprenalina');
      expect(phrase).not.toContain('Omeprazol');
    }
  });
  it('keeps a decimal dose with its zeros', () => {
    expect(quoteDose(`Furosemida 5 mg. ${'Sin otros datos de interés. '.repeat(8)}Isoprenalina 0.50 mcg/min`, 0.5)).toMatch(/Isoprenalina 0\.50 mcg\/min$/u);
  });
});
