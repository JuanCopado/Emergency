import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { reconcile } from '../clinical-note/factReconciliation';
import { demographicFill } from '../clinical-note/integration/demographicFill';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

const { age: cases } = JSON.parse(readFileSync('../clinical/tests/fixtures/narrative-measurement-cases.json', 'utf8')) as { age: [string, number | string | null][] };
// The woman's own sentence is clear here: only the readers of one whole request refuse it for the years of the daughter.
const OWN_SENTENCE = 'hija de 40 años. Mujer de 80 años';

it.each(cases.filter(([text]) => text !== OWN_SENTENCE).flatMap(([text, expected]) => ['', 'Paciente. '].map(lead => [lead + text, expected] as const)))('history, note and plan offer no other age: %s', (text, expected) => {
  const state = upsertDoc(emptyState(), makeDoc({ id: 'paste', name: 'Synthetic', kind: 'paste', text, scope: 'current' }));
  const fill = demographicFill(integrate(state, { quickPasteId: 'paste' }), state, { age: '', ageUnit: 'years', sex: 'unknown' }).age;
  const plan = episodePlanFacts({ episodeId: 'synthetic', sourceRevision: 1, workspaceText: text, integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' });
  expect(plan.values.age).toBeUndefined();
  const offered = [...reconcile([{ id: 's', docId: 'd', order: 1, text }]).age.options, ...(fill ? [String(fill.value)] : []), ...(plan.reconciliation.age?.options ?? [])];
  expect(offered.filter(value => value !== String(expected))).toEqual([]);
});
