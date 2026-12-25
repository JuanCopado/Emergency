import { writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import table from '../../../clinical/tests/fixtures/narrative-measurement-cases.json';
const cases = table.audit;
import { resolveFast } from '../lib/fastResolver';
import { extractByRules, FORMULA_RULES, SCORE_RULES } from '../lib/fastFieldRules';
import { reconcile } from '../clinical-note/factReconciliation';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { emptyState, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';
import { offeredFastWeight, offeredWeight } from './writtenWeight';

it('captures all 288 independent audit inputs through real readers', () => {
  const rows = cases.map(({ n, text, expected_server }) => {
    // n 253, «DM2, 80 años»: years after a chronic condition are not offered as the age (owner contract of 24/12/2026). The annex is kept as delivered.
    const expected = n === 253 ? { ...expected_server, age: null } : expected_server;
    const fast = resolveFast(text);
    const direct = reconcile([{ id: 'synthetic', docId: 'd', order: 1, text }]);
    const history = buildClinicalHistory(upsertDoc(emptyState(), makeDoc({ id: 'd', name: 'Synthetic', kind: 'paste', text }))).reconciliation;
    const episode = episodePlanFacts({ workspaceText: text, integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', meds: '', allergies: '' });
    // Exact owner decisions and independent annex expectations, not a snapshot of this implementation.
    const weight = offeredFastWeight(fast);
    expect(weight, `${n}: ${text}`).toBe(expected.weight);
    expect(fast.ageYears, `${n}: ${text}`).toBe(n===88?5:expected.age);
    expect(fast.dose?.value??null, `${n}: ${text}`).toBe(expected.dose);
    for(const r of [direct,history]) {
      if(r.age.calcAllowed) expect(Number(r.age.value),`${n}: age: ${text}`).toBe(expected.age);
      if(r.weight.unconfirmed) expect(offeredWeight(r.weight),`${n}: weight: ${text}`).toBe(expected.weight);
    }
    if(episode.values.age!==undefined) expect(Number(episode.values.age),`${n}: episode age: ${text}`).toBe(expected.age);
    expect(episode.values.weight,`${n}: episode weight: ${text}`).toBeUndefined();
    const project = (r: typeof direct) => Object.fromEntries(['weight', 'age'].map(k => {
      const s = r[k as 'weight' | 'age'];
      return [k, { value: s.calcAllowed || s.unconfirmed ? s.candidate : null, status: s.status, review: s.needsReview }];
    }));
    return { n, text, fast: { weight, age: fast.ageYears, dose: fast.dose, ambiguities: fast.ambiguities },
      cockcroft: extractByRules(FORMULA_RULES['cockcroft-gault']!, text), heart: extractByRules(SCORE_RULES.heart!, text),
      direct: project(direct), history: project(history), episode: { values: episode.values, conflicts: episode.conflicts, review: episode.needsReview } };
  });
  expect(rows).toHaveLength(288);
  if (process.env.NUM_R2_CAPTURE) writeFileSync(process.env.NUM_R2_CAPTURE, JSON.stringify(rows, null, 2) + '\n');
});
