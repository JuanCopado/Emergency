import {it,expect} from 'vitest';
import {emptyState,makeDoc,upsertDoc,integrate} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan,episodeActionBlocks} from './episodePlanFacts';
import {emptyFourContext,verifiedFourPlan} from './verifiedFourPlan';
const source={workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:'',episodeId:'audit',sourceRevision:1};
const selected={...emptyFourContext,weight:'999',age:'52',sbp:'200',crcl:'60',scope:'standard',riskReviewed:true,contextReviewed:true,preparationVerified:true,allergy:'none',option:'enoxaparin',branch:'intermediate',recentAnticoagulant:'no',hit:'no',bleeding:'no'};
it.each(['Peso 80 kg. PA 124/76 mmHg.','Peso 80 kg?','Peso no medido. Peso 80 kg.','Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal','Varón de 52 años. Peso 80 kg.','Peso 80 kg, probable.'])('withholds extracted facts from both legacy and cached calculation inputs: %s',workspaceText=>{
 const episode=episodePlanFacts({...source,workspaceText});
 expect(episode.values.weight).toBeUndefined();
 const context=contextForPlan(selected,episode);
 expect(context.weight).toBe('');
 const plan=verifiedFourPlan('embolia-pulmonar',context);
 expect(plan.lines.find(l=>l.id==='enoxaparin')?.dose).not.toMatch(/\d+ mg por dosis/);
 expect(plan.runtimeAllowed).toBe(false);
 expect(episodeActionBlocks(episode,plan.lines)).toEqual(expect.arrayContaining([expect.objectContaining({targets:expect.arrayContaining(['plan'])})]));
});
it('holds pressure and age, and never makes a reconciliation receipt a calculation authorization',()=>{
 const docs=upsertDoc(emptyState(),makeDoc({id:'audit-doc',name:'audit-doc',kind:'paste',text:'Varón de 52 años. PA 124/76 mmHg. Peso 78 kg. Corrección: peso 80 kg (no 78 kg).'}));
 const pending=episodePlanFacts({...source,integration:docs});
 const state=pending.reconciliation.weight!;
 const reviewed=episodePlanFacts({...source,integration:docs,reconciliationReceipts:[{field:'weight',value:'80',fingerprint:state.fingerprint,episodeId:'audit',sourceRevision:1}]});
 for(const episode of [pending,reviewed]){
  const context=contextForPlan(selected,episode);
  expect(context.weight).toBe('');expect(context.age).toBe('');expect(context.sbp).toBe('');
  expect(episode.values.weight).toBeUndefined();
 }
 // A text edit or a source-version change must never restore cached numerical inputs.
 const edited=integrate(docs).items.find(i=>i.text.includes('52'))!;
 const changed={...docs,overrides:{[edited.key]:{text:'Mujer de 60 años.'}}};
 expect(contextForPlan(selected,episodePlanFacts({...source,integration:changed,sourceRevision:2})).age).toBe('');
});
