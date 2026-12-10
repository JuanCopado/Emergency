import {expect,it} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {contextForPlan,episodePlanFacts} from './episodePlanFacts';

const source={age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const pair=[{value:'5',date:'2026-01-01'},{value:'10',date:'2026-12-10'}];
const phrase=(p:typeof pair[number])=>'NIHSS '+p.value+' ('+p.date+')';
it('does not use a measurement moved off the explicit episode date by an edit',()=>{
  const text='NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).';
  const state=upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'Audit A',text}));
  const item=integrate(state,{quickPasteId:'paste'}).items.find(i=>i.text.includes('NIHSS 5'))!;
  const integration={...state,episodeDate:'2026-01-01',overrides:{[item.key]:{text:'NIHSS 7 (2026-02-01).'}}};
  const e=episodePlanFacts({...source,workspaceText:text,integration});
  expect(contextForPlan({nihss:'',caseText:''},e).nihss).toBe('');
});
it('keeps both explicit ages for review within a single dated fragment',()=>{
  const text='Varón de 52 años (2026-01-01) / varón de 60 años (2026-12-10).';
  const integration=upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'Audit A',text}));
  const e=episodePlanFacts({...source,workspaceText:text,integration});
  expect(contextForPlan({age:'52',caseText:''},e).age).toBe('');
  expect(e.facts.age?.map(f=>f.value)).toEqual(['52','60']);
});
for(const reverse of [false,true]){
  it('retains the association between value and date inside one fragment, reverse='+reverse,()=>{
    const text=(reverse?[...pair].reverse():pair).map(phrase).join(' / ')+'.';
    const integration=upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'Audit A',text}));
    const e=episodePlanFacts({...source,workspaceText:text,integration});
    expect(e.conflicts).toContain('nihss');
    expect(contextForPlan({nihss:'9',caseText:''},e).nihss).toBe('');
    expect(e.facts.nihss?.map(({value,date,document})=>({value,date,document}))).toEqual(
      (reverse?[...pair].reverse():pair).map(p=>({...p,document:'Audit A'})));
  });
}
it('keeps the effective literal for an edited observation',()=>{
  const text=pair.map(phrase).join('. ')+'.';
  const state=upsertDoc(emptyState(),makeDoc({id:'paste',name:'Audit A',kind:'paste',text}));
  const item=integrate(state,{quickPasteId:'paste'}).items.find(i=>i.text.includes('NIHSS 5'))!;
  const integration={...state,overrides:{[item.key]:{text:'NIHSS 7 (2026-01-01).'}}};
  const e=episodePlanFacts({...source,workspaceText:text,integration});
  expect(e.conflicts).toContain('nihss');
  expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
  expect(e.facts.nihss?.find(f=>f.value==='7')).toMatchObject({literal:expect.stringContaining('NIHSS 7'),document:'Audit A',date:'2026-01-01'});
});
it('preserves distinct documents when their separately dated measurements conflict',()=>{
  let state=emptyState();
  for(const [i,p] of pair.entries())state=upsertDoc(state,makeDoc({id:'doc'+i,kind:'paste',name:'Audit '+i,text:phrase(p)+'.'}));
  const e=episodePlanFacts({...source,workspaceText:'',integration:{...state,confirmedDocIds:['doc0','doc1']}});
  expect(e.conflicts).toContain('nihss');
  expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
  for(const [i,p] of pair.entries())expect(e.facts.nihss).toContainEqual(expect.objectContaining({...p,literal:expect.stringContaining(phrase(p)),document:'Audit '+i}));
});
