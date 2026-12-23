import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import table from '../../../clinical/tests/fixtures/narrative-measurement-cases.json';
import { resolveFast, normalizeFast } from '../lib/fastResolver';
import { extractByRules, FORMULA_RULES, SCORE_RULES } from '../lib/fastFieldRules';
import { separateMeasurements } from '../lib/closedMeasurements';
import { reconcile } from '../clinical-note/factReconciliation';
import { buildClinicalHistory } from '../clinical-note/history/clinicalHistory';
import { emptyState, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';
import { confirmEpisodeWeight, offeredFastWeight, offeredWeight } from './writtenWeight';

const history = (text: string) => buildClinicalHistory(upsertDoc(emptyState(), makeDoc({id:'d',name:'Synthetic',kind:'paste',text}))).reconciliation;
const source = (text: string) => ({workspaceText:text,integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',meds:'',allergies:''});
const episode = (text: string) => episodePlanFacts(source(text));

describe('shared table through every weight reader', () => {
  it.each(table.weight as [string, number | null | 'refused'][])('%s', (text, expected) => {
    const valid = typeof expected === 'number' ? expected : null;
    const direct = reconcile([{id:'s',docId:'d',order:1,text}]).weight;
    expect(offeredWeight(direct)).toBe(valid);
    const h = history(text).weight;
    expect(offeredWeight(h)).toBe(valid);
    const e = episode(text);
    // The episode offers the same figure as every other reader, and uses it only once confirmed (audit R1, R2).
    expect(e.values.weight).toBeUndefined();
    expect(e.reconciliation.weight?.unconfirmed ? offeredWeight(e.reconciliation.weight) : null).toBe(valid);
    if (valid !== null) expect(Number(confirmEpisodeWeight(source(text)).values.weight)).toBe(valid);
    const extracted = extractByRules(FORMULA_RULES['cockcroft-gault']!, text);
    expect(extracted.ambiguities.some(a=>a.field==='weight_kg') || extracted.values.weight_kg===undefined ? null : Number(extracted.values.weight_kg)).toBe(valid);
  });
});

it('H8 keeps BP review and independently offers the unique weight', () => {
  for (const text of ['TA 120/80, 72 kg', 'TA 120/80, 72 kg.', 'TA 120/80, 72 kg, FC 90']) {
    const e = episode(text);
    expect(offeredWeight(e.reconciliation.weight!)).toBe(72);
    expect(confirmEpisodeWeight(source(text)).values.weight).toBe('72');
    expect(e.values.sbp).toBeUndefined();
    expect(e.values.dbp).toBeUndefined();
    expect(e.conflicts).toEqual(expect.arrayContaining(['sbp','dbp']));
    expect(e.needsReview).toContain('bp');
  }
  expect(confirmEpisodeWeight(source('TA 120/80 mmHg, 72 kg')).values).toMatchObject({sbp:'120',dbp:'80',weight:'72'});
});

it.each(['72-5 kg', 'Peso 72/5 kg', 'Peso 72 kg/80 kg, SpO2 basal 92 %, SpO2 98 %', 'Peso 72 kg / 80 kg, SpO2 98 %'])('the plan takes neither half of an unclear weight: %s', text => {
  const e = episode(text);
  expect(e.values.weight).toBeUndefined();
  expect(e.conflicts).toContain('weight');
});

it('takes no weight above 180 kg from the text and compares the written bounds exactly', () => {
  const read = (text:string) => extractByRules(FORMULA_RULES['cockcroft-gault']!, text);
  expect(read('180 kg').values.weight_kg).toBe('180');
  for (const text of ['181 kg', '187 kg', '400 kg', '180.0000000000000001 kg']) expect(read(text)).toMatchObject({ values: {}, ambiguities: [{ field: 'weight_kg', reason: 'out_of_range' }] });
  expect(read('0.99999999999999999 kg').values.weight_kg).toBeUndefined();
});

it('fixed-seed grammar agrees with the real Python service and never returns a suffix', () => {
  const started = performance.now();
  type Case = {text:string;field:'weight'|'age'|'dose';unit:string;expected:number|null;server:(number|null)[];separated:string};
  const cases = JSON.parse(execFileSync('python', ['../clinical/tests/narrative_generated_cases.py'], {
    env:{...process.env,PYTHONPATH:'../clinical/scripts;../clinical/tests'},encoding:'utf8',timeout:15000,
  })) as Case[];
  expect(cases).toHaveLength(480);
  for (const c of cases) {
    const r = resolveFast(c.text), index = {weight:0,age:1,dose:2}[c.field];
    const value = c.field==='weight'?offeredFastWeight(r):c.field==='age'?r.ageYears:r.dose?.value??null;
    expect(value, c.text).toBe(c.expected);
    if(c.unit!=='mg/kg/min') expect(value, c.text).toBe(c.server[index]);
    expect(separateMeasurements(normalizeFast(c.text)), c.text).toBe(c.separated);
    const direct = reconcile([{id:'s',docId:'d',order:1,text:'Paciente: '+c.text}]);
    const h = history('Paciente: '+c.text), e = episode('Paciente: '+c.text);
    if(c.field!=='dose') {
      for(const state of [direct[c.field],h[c.field]]) if(state.calcAllowed||state.unconfirmed) expect(Number(state.candidate),c.text).toBe(c.expected);
      if(e.values[c.field]!==undefined) expect(Number(e.values[c.field]),c.text).toBe(c.expected);
      const rule = c.field==='weight'?FORMULA_RULES['cockcroft-gault']!:SCORE_RULES.heart!;
      const key = c.field==='weight'?'weight_kg':'age';
      const x = extractByRules(rule,c.text);
      expect(x.values[key]===undefined?null:Number(x.values[key]),c.text).toBe(c.expected);
    }
  }
  expect(performance.now()-started).toBeLessThan(20000);
}, 20000);

it('2000 hostile characters stay below one second per shared boundary check', () => {
  for(const text of ['9'.repeat(2000),' '.repeat(2000),'fc 9, '.repeat(334).slice(0,2000),'1 - '.repeat(500),'70 hasta '.repeat(223).slice(0,2000)]) {
    const started=performance.now();
    separateMeasurements(text);
    resolveFast(text);
    expect(performance.now()-started).toBeLessThan(1000);
  }
});
