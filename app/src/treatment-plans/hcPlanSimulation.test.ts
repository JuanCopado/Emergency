import {describe,expect,it} from 'vitest';
import {emptyState,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {buildClinicalHistory} from '../clinical-note/history/clinicalHistory';
import {toPlanInput,planInputGate} from '../clinical-note/history/contract';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
import {emptyFourContext,verifiedFourPlan} from './verifiedFourPlan';

const first='Varón de 64 años. Peso 78 kg. Disnea aguda.\nHTA. En tratamiento con metformina. Tomaba apixabán hace un año; actualmente no lo toma.\nAlergia a penicilina. Nega alergia à dipirona.\nTA 124/82 mmHg. ECG: ritmo sinusal. POCUS: sin derrame pericárdico.';
const correction='Correção: peso real medido 80 kg (não 78 kg).';
const raw={episodeId:'synthetic-A',sourceRevision:3,age:'',ageUnit:'years' as const,therapyWeight:'',meds:'',allergies:'',workspaceText:'',integration:emptyState()};
const ready={...emptyFourContext,weight:'78',crcl:'60',scope:'standard',riskReviewed:true,contextReviewed:true,preparationVerified:true,allergy:'none',option:'enoxaparin',branch:'intermediate',recentAnticoagulant:'no',hit:'no',bleeding:'no'};
const amount=(episode:ReturnType<typeof episodePlanFacts>,context=ready)=>verifiedFourPlan('embolia-pulmonar',contextForPlan(context,episode)).lines.find(l=>l.id==='enoxaparin')?.dose;
describe('HC → plan · same synthetic source, independent human review, closed contract',()=>{
 it('replays the same batches through both projections without importing the draft into a runtime calculator',()=>{
   const docs=[first,correction].reduce((s,text,i)=>upsertDoc(s,makeDoc({kind:'paste',id:'n'+i,name:'Aportación '+i,text})),emptyState());
   const hc=buildClinicalHistory(docs);
   const hcWeight=hc.reconciliation.weight;
   expect(hcWeight.candidate).toBe('80');
   const reviewed=buildClinicalHistory(docs,[{field:'weight',value:'80',fingerprint:hcWeight.fingerprint}]);
   expect(planInputGate(toPlanInput(reviewed)).calculationsAllowed).toBe(false);
   const pending=episodePlanFacts({...raw,integration:docs});
   expect(amount(pending)).not.toMatch(/\d+ mg/);
   const state=pending.reconciliation.weight!;
   const confirmed=episodePlanFacts({...raw,integration:docs,reconciliationReceipts:[{field:'weight',value:'80',episodeId:'synthetic-A',sourceRevision:3,fingerprint:state.fingerprint}]});
   expect(confirmed.reconciliation.weight?.status).toBe('reconciled');
   expect(amount(confirmed)).not.toMatch(/\d+ mg/);
   const receipt={field:'weight' as const,value:'80',fingerprint:state.fingerprint,episodeId:'synthetic-A',sourceRevision:3};
   for(const identity of [{episodeId:'synthetic-B',sourceRevision:3},{episodeId:'synthetic-A',sourceRevision:4},{episodeId:undefined,sourceRevision:undefined}]){
     expect(amount(episodePlanFacts({...raw,...identity,integration:docs,reconciliationReceipts:[receipt]}))).not.toMatch(/\d+ mg/);
   }
   expect(reviewed.reconciliation.weight.value).toBe('80');
   expect(confirmed.values.weight).toBeUndefined();
   expect(confirmed.calculationHolds).toContain('weight');
   expect(state.observations.map(o=>o.docId)).toEqual(expect.arrayContaining(['n0','n1']));
 });
 it.each(['Peso 78 kg. Peso actual 80 kg.','Peso 78 kg. Peso desconocido.','Peso 78 kg. '+correction])('blocks stale manual weight for %s',workspaceText=>{
   const facts=episodePlanFacts({...raw,workspaceText});expect(contextForPlan(ready,facts).weight).toBe('');expect(amount(facts)).not.toMatch(/\d+ mg/);
 });
 it('keeps the non-dependent actions when renal clearance is absent, inconsistent or indexed only',()=>{
   for(const text of ['', 'eGFR 80 mL/min/1,73 m².', 'ClCr 45 mL/min. ClCr 65 mL/min.', 'ClCr 55 mL/min. ClCr pendiente.']){
     const e=episodePlanFacts({...raw,workspaceText:'Peso 80 kg. '+text});
     const plan=verifiedFourPlan('embolia-pulmonar',contextForPlan({...ready,crcl:''},e));
     expect(plan.lines.find(l=>l.id==='enoxaparin')?.dose).not.toMatch(/\d+ mg/);
     expect(plan.actions.find(a=>a.id==='pe-diagnosis')?.status).toBe('INDICADO');
   }
 });
 it('preserves an independent structured value that was never named as replaced',()=>{
   const e=episodePlanFacts({...raw,therapyWeight:'83',workspaceText:'Peso 78 kg. '+correction});
   expect(e.reconciliation.weight?.status).toBe('conflicted');
   expect(e.reconciliation.weight?.options.sort()).toEqual(['80','83']);expect(amount(e)).not.toMatch(/\d+ mg/);
 });
});
