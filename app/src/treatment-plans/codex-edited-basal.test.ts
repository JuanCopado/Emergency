import {expect,it} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {contextForPlan,episodePlanFacts} from './episodePlanFacts';

const text='NIHSS 5 (2026-01-01).';
const base={...upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'Audit',text})),episodeDate:'2026-01-01'};
const initial={age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:'',workspaceText:text};
const prior=contextForPlan({nihss:'',caseText:''},episodePlanFacts({...initial,integration:base}));
const item=integrate(base,{quickPasteId:'paste'}).items.find(i=>i.text.includes('NIHSS 5'))!;
function after(edited:string){
  const integration={...base,overrides:{[item.key]:{text:edited}}};
  return episodePlanFacts({...initial,integration});
}
it('withdraws cached NIHSS when its own edited clause is basal',()=>{
  expect(prior.nihss).toBe('5');
  const e=after('NIHSS 5 basal (2026-01-01).');
  expect(e.values.nihss).toBeUndefined();
  expect(contextForPlan(prior,e).nihss).toBe('');
});
it('keeps the written NIHSS when basal belongs to a different clause',()=>{
  const e=after('NIHSS 7 (2026-01-01), SpO2 92 % basal.');
  expect(contextForPlan(prior,e).nihss).toBe('7');
});
