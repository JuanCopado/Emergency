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

describe('the phrase beside a dose is the one that holds that dose', () => {
  const before = 'Paciente con hipertensión arterial que recibió 5 mg de furosemida por disnea hace dos horas y ahora presenta bloqueo AV completo; ';
  const after = ' en perfusión continua intravenosa por vía periférica como puente hasta colocar marcapasos.';

  it.each([['5.0 mcg/min', 5], ['5.00 mcg/min', 5], ['5 mcg/min', 5], ['5.0 microgramos por minuto', 5], ['5.0 \u338d/min', 5], ['2.50 mcg/min', 2.5]] as const)('«%s» after 5 mg of another drug', (written, dose) => {
    expect(quoteDose(`${before}iniciar isoprenalina ${written}${after}`, dose)).toContain(`isoprenalina ${written}`);
  });

  it('shows the whole request when the figures found are not that rate', () => {
    const text = `${before}iniciar isoprenalina a cinco mcg/min${after}`;
    expect(quoteDose(text, 5)).toBe(text);
  });

  it('still cuts a long request around the dose, with the marks of what is left out', () => {
    const filler = 'Refiere mareo leve desde ayer. '.repeat(8);
    const quote = quoteDose(`${filler}Iniciar isoprenalina 5.0 mcg/min. ${filler}`, 5);
    expect(quote).toMatch(/^….*isoprenalina 5\.0 mcg\/min.*…$/u);
    expect(quote.length).toBeLessThan(230);
  });
});
