import {describe,it,expect} from 'vitest';
import {contextualCandidates} from './contextualCandidate';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import {emptyState} from './integration/engine';
describe('C44 F3 offline',()=>{
 it('reproduces loss and retains fact-local evidence without calculations',()=>{
  const text='Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal';
  const before=episodePlanFacts({workspaceText:text,integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
  expect(before.values.weight).toBeUndefined();expect(before.values.sbp).toBeUndefined();
  const after=contextualCandidates(text);
  expect(after.observations.find(f=>f.key==='weight')).toMatchObject({value:'80',unit:'kg',temporal:'unspecified',calcAllowed:false});
  expect(after.observations.find(f=>f.key==='bp')).toMatchObject({value:'124/76',unit:'mmHg'});
  expect(after.observations.find(f=>f.key==='spo2')?.temporal).toBe('historical_or_baseline');
  for(const f of after.observations)expect(text.slice(f.start,f.end)).toBe(f.literal);
 });
 it('preserves decimal comma, uncertainty, history and conflict',()=>{
  const after=contextualCandidates('Peso 80,5 kg, PA 124/76 mmHg; peso 82 kg; SpO2 92 % basal; posible peso 81 kg');
  expect(after.conflicts).toContain('weight');
  expect(after.observations.find(f=>f.key==='weight')?.value).toBe('80,5');
  expect(after.observations.some(f=>f.uncertain)).toBe(true);
  expect(after.observations.every(f=>!f.calcAllowed&&f.needsReview)).toBe(true);
 });
});
