import {expect,it} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {contextForPlan,episodePlanFacts} from './episodePlanFacts';

// C47 (Codex 9be5fd2c, NIHSS basal): risk controls of the shared clause scope between the edit-support check and the
// extraction. Fictitious data.
const initial={age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
function versions(text:string,edited:string){
  const base={...upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'A',text})),episodeDate:'2026-01-01'};
  const item=integrate(base,{quickPasteId:'paste'}).items.find(i=>i.raw.trim()===text.trim())!;
  const integration={...base,overrides:{[item.key]:{text:edited}}};
  return {base,integration,item,
    before:episodePlanFacts({...initial,integration:base,workspaceText:text}),
    effective:episodePlanFacts({...initial,integration,workspaceText:text})};
}

it('withdraws the cached NIHSS when «basal» is in the NIHSS clause and another clause of the edit is current (mirror of the Codex control)',()=>{
  const {before,effective}=versions('NIHSS 5 (2026-01-01).','NIHSS 5 basal (2026-01-01), SpO2 92 %.');
  const prior=contextForPlan({nihss:'',caseText:''},before);
  expect(prior.nihss).toBe('5');
  expect(effective.values.nihss).toBeUndefined();
  expect(contextForPlan(prior,effective).nihss).toBe('');
});

it('does not hold a field when the edit removes «basal» from its own clause (newly current value is used)',()=>{
  const {before,effective}=versions('NIHSS 5 basal (2026-01-01).','NIHSS 5 (2026-01-01).');
  expect(before.values.nihss).toBeUndefined();
  expect(effective.conflicts).not.toContain('nihss');
  expect(contextForPlan({nihss:'',caseText:''},effective).nihss).toBe('5');
});

it('applies the same scope to other explicit fields (ClCr reclassified as basal by the edit)',()=>{
  const {before,effective}=versions('ClCr 60 mL/min (2026-01-01).','ClCr 60 mL/min basal (2026-01-01).');
  const prior=contextForPlan({crcl:'',caseText:''},before);
  expect(prior.crcl).toBe('60');
  expect(contextForPlan(prior,effective).crcl).toBe('');
});

it('keeps the original observation as antecedent: raw fragment intact and reverting the edit restores it',()=>{
  const text='NIHSS 5 (2026-01-01).';
  const {base,integration,item,effective}=versions(text,'NIHSS 5 basal (2026-01-01).');
  const edited=integrate(integration,{quickPasteId:'paste'}).items.find(i=>i.key===item.key)!;
  expect(edited).toMatchObject({raw:text,text:'NIHSS 5 basal (2026-01-01).',edited:true});
  expect(effective.conflicts).toContain('nihss');
  const reverted=episodePlanFacts({...initial,integration:{...base,overrides:{}},workspaceText:text});
  expect(reverted.values.nihss).toBe('5');
  expect(reverted.facts.nihss?.[0]).toMatchObject({value:'5',literal:text,date:'2026-01-01'});
});
