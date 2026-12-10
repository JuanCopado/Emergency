import {it,expect} from 'vitest';
import {emptyState,makeDoc,upsertDoc,integrate} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
it('projects corrected demographics and explicitly preserves the original evidence',()=>{
 const original='Varón de 52 años. Peso 80 kg.';
 const docs=upsertDoc(emptyState(),makeDoc({id:'audit',name:'audit',kind:'paste',text:original}));
 const item=integrate(docs).items.find(i=>i.raw.includes('52'))!;
 const integration={...docs,overrides:{[item.key]:{text:'Mujer de 60 años.'}}};
 const episode=episodePlanFacts({workspaceText:'',integration,age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
 expect(episode.structuredReview.candidates.age).toMatchObject({value:60,sourceKind:'override',original:{literal:'Varón de 52 años.'}});
 expect(episode.structuredReview.candidates.sex).toMatchObject({value:'female',sourceKind:'override'});
 expect(episode.structuredReview.candidates.age).not.toMatchObject({value:52});
 expect(episode.values.age).toBeUndefined();
 expect(contextForPlan({age:'52',weight:'80',caseText:''},episode).age).toBe('');
});
it('a new value in an override cannot bypass the hold through cached local fields',()=>{
 const docs=upsertDoc(emptyState(),makeDoc({id:'audit',name:'audit',kind:'paste',text:'Peso no disponible.'}));
 const item=integrate(docs).items[0]!;
 const integration={...docs,overrides:{[item.key]:{text:'Peso 120 kg.'}}};
 const episode=episodePlanFacts({workspaceText:'',integration,age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
 expect(contextForPlan({weight:'120',caseText:''},episode).weight).toBe('');
});
