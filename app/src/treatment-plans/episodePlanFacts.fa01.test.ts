import {expect,it} from 'vitest';
import {emptyState,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan,episodeActionBlocks} from './episodePlanFacts';
import {confirmEpisode} from '../test/writtenWeight';

const dates=['2026-01-01','2026-12-10'] as const;
const cases=[
  {field:'crcl',measure:(n:string)=>'ClCr '+n+' mL/min',a:'40',b:'80'},
  {field:'nihss',measure:(n:string)=>'NIHSS '+n,a:'5',b:'10'},
  {field:'age',measure:(n:string)=>'Varón de '+n+' años',a:'52',b:'60'},
] as const;
const source={integration:emptyState(),workspaceText:'',age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
// The age is only offered until the clinician confirms it; the other facts are read directly.
const read=(field:string,s:Parameters<typeof episodePlanFacts>[0])=>field==='age'?confirmEpisode(s,['age']):episodePlanFacts(s);
for(const {field,measure,a,b} of cases){
  const lines=[measure(a)+' ('+dates[0]+').',measure(b)+' ('+dates[1]+').'];
  for(const reverse of [false,true]){
    const text=(reverse?[...lines].reverse():lines).join(' ');
    it(field+' retains both dated observations and blocks cached context, reverse='+reverse,()=>{
      const integration=upsertDoc(emptyState(),makeDoc({id:'paste',name:'Synthetic source A',kind:'paste',text}));
      const e=episodePlanFacts({...source,integration,workspaceText:text});
      expect(e.facts[field]).toHaveLength(2);
      for(const [i,value] of [a,b].entries()){
        expect(e.facts[field]).toContainEqual(expect.objectContaining({value,date:dates[i],document:'Synthetic source A',literal:expect.stringContaining(measure(value))}));
      }
      expect(e.values[field]).toBeUndefined();
      expect(e.conflicts).toContain(field);
      expect(contextForPlan({age:a,nihss:a,crcl:a,caseText:''},e)[field]).toBe('');
      expect(episodeActionBlocks(e,[]).some(block=>block.targets.includes('plan'))).toBe(true);
    });
    it(field+' follows either explicit reference date independently of order, reverse='+reverse,()=>{
      for(const [i,value] of [a,b].entries()){
        const e=read(field,{...source,workspaceText:text,integration:{...emptyState(),episodeDate:dates[i]!}});
        expect(e.values[field]).toBe(value);
        expect(e.conflicts).not.toContain(field);
      }
    });
  }
  it(field+' permits concordant observations on the same date',()=>{
    const e=read(field,{...source,workspaceText:lines[0]+' '+lines[0]});
    expect(e.values[field]).toBe(a);
    expect(e.conflicts).not.toContain(field);
  });
  it(field+' does not use agreement of numbers to infer the episode date',()=>{
    const e=episodePlanFacts({...source,workspaceText:lines[0]+' '+measure(a)+' ('+dates[1]+').'});
    expect(e.values[field]).toBeUndefined();
    expect(e.conflicts).toContain(field);
  });
}

it('a previously reconciled clearance cannot restore the old value after adding a second date',()=>{
  const first='ClCr 45 mL/min (2026-01-01). Corrección: ClCr 28 mL/min (no 45) (2026-01-01).';
  const base={...source,episodeId:'synthetic',sourceRevision:1,workspaceText:first};
  const state=episodePlanFacts(base).reconciliation.crcl!;
  const receipt={field:'crcl' as const,value:'28',episodeId:base.episodeId,sourceRevision:1,fingerprint:state.fingerprint};
  expect(episodePlanFacts({...base,reconciliationReceipts:[receipt]}).values.crcl).toBe('28');
  for(const sourceRevision of [1,2]){
    const e=episodePlanFacts({...base,sourceRevision,workspaceText:first+' ClCr 80 mL/min (2026-12-10).',reconciliationReceipts:[receipt]});
    expect(e.conflicts).toContain('crcl');
    expect(contextForPlan({crcl:'28',caseText:''},e).crcl).toBe('');
  }
});
