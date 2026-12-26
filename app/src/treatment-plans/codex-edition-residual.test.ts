import {expect,it} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {contextForPlan,episodePlanFacts} from './episodePlanFacts';
import {confirmEpisode} from '../test/writtenWeight';
const source={age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
it('rejects a previous receipt when editing a formerly out-of-date ClCr into the episode',()=>{
  const text='ClCr 40 mL/min (2026-01-01). ClCr 60 mL/min (2026-01-01). ClCr 80 mL/min (2026-02-01).';
  const base={...upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'A',text})),episodeDate:'2026-01-01'};
  const ctx={...source,episodeId:'A',sourceRevision:1,workspaceText:text};
  const first=episodePlanFacts({...ctx,integration:base});
  const receipt={episodeId:'A',sourceRevision:1,field:'crcl' as const,value:'60',fingerprint:first.reconciliation.crcl!.fingerprint};
  const approved=episodePlanFacts({...ctx,integration:base,reconciliationReceipts:[receipt]});
  expect(approved.values.crcl).toBe('60');
  const item=integrate(base,{quickPasteId:'paste'}).items.find(i=>i.text.includes('ClCr 80'))!;
  const integration={...base,overrides:{[item.key]:{text:'ClCr 80 mL/min (2026-01-01).'}}};
  const effective=episodePlanFacts({...ctx,integration,reconciliationReceipts:[receipt]});
  expect(effective.facts.crcl?.some(f=>f.origin==='edit'&&f.value==='80'&&f.date==='2026-01-01')).toBe(true);
  expect(contextForPlan({crcl:'60',caseText:''},effective).crcl).toBe('');
});
function versions(text:string,edited:string,read:typeof episodePlanFacts=episodePlanFacts){
  const original={...upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'A',text})),episodeDate:'2026-01-01'};
  const item=integrate(original,{quickPasteId:'paste'}).items.find(i=>i.text.includes(text.slice(0,6)))!;
  const before=read({...source,integration:original,workspaceText:text});
  const effective=episodePlanFacts({...source,integration:{...original,overrides:{[item.key]:{text:edited}}},workspaceText:text});
  return {before,effective};
}
it('withdraws cached age when an edit moves the only observation off the episode date',()=>{
  const {before,effective}=versions('Varón de 52 años (2026-01-01).','Varón de 60 años (2026-02-01).',s=>confirmEpisode(s,['age']));
  const prior=contextForPlan({age:'',caseText:''},before);
  expect(prior.age).toBe('52');
  expect(contextForPlan(prior,effective).age).toBe('');
});
it('withdraws cached NIHSS when the effective edit marks the value as historical',()=>{
  const {before,effective}=versions('NIHSS 5 (2026-01-01).','NIHSS previo 5 (2026-01-01).');
  const prior=contextForPlan({nihss:'',caseText:''},before);
  expect(prior.nihss).toBe('5');
  expect(contextForPlan(prior,effective).nihss).toBe('');
});
it('does not show the original clock time as the time of an edited observation',()=>{
  const {before,effective}=versions('NIHSS 5 (2026-01-01 08:15).','NIHSS 7 (2026-01-01 19:30).');
  expect(before.facts.nihss?.[0]?.time).toBe('08:15');
  expect(effective.facts.nihss?.[0]).toMatchObject({value:'7',date:'2026-01-01',time:'19:30'});
});
