import {it,expect} from 'vitest';
import {contextualCandidates} from '../clinical-note/contextualCandidate';
import {emptyState,makeDoc,upsertDoc,integrate} from '../clinical-note/integration/engine';
import {episodePlanFacts} from './episodePlanFacts';
it.each(['PA 120/80 mmHg, posible.','Peso 80 kg, probable.','Peso 80 kg, no medido.'])('preserves trailing qualifiers in the candidate literal: %s',text=>{
 const result=contextualCandidates(text);
 expect(result.observations.length).toBeGreaterThan(0);
 expect(result.observations.every(f=>f.uncertain)).toBe(true);
 expect(result.observations[0]!.literal).toContain(text);
});
it('retains the original and the effective override in separate coordinate spaces',()=>{
 const original='Peso 80 kg.';
 const docs=upsertDoc(emptyState(),makeDoc({id:'origin',name:'origin',kind:'paste',text:original}));
 const item=integrate(docs).items[0]!;
 const text='Peso 120 kg, incierto.';
 const integration={...docs,overrides:{[item.key]:{text}}};
 const result=episodePlanFacts({workspaceText:'',integration,age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
 const fact=result.reviewCandidates.observations.find(f=>f.key==='weight')!;
 expect(fact).toMatchObject({value:'120',sourceKind:'override',sourceText:text,uncertain:true,original:{document:'origin',literal:original,start:0,end:original.length}});
 expect(fact.document).toMatch(/^override:/);
 expect(text.slice(fact.start,fact.end)).toBe(fact.literal);
 expect(result.values.weight).toBeUndefined();
});
