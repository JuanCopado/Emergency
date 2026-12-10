import {it,expect} from 'vitest';
import {emptyState,makeDoc,upsertDoc,integrate} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
import {calculationHolds} from './episodeCalculationHold';
import {emptyFrequentContext,verifiedFrequentPlan} from './verifiedFrequentPlan';
const raw={workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const local={...emptyFrequentContext,age:'52',weight:'80',sex:'woman',scope:'standard',allergy:'none',reviewed:true,products:true,criteria:true,redFlags:'no',option:'sumatriptan',triptanSafe:'no',antiemetic:'none'};
it.each(['text','paste'] as const)('holds demographic observations independently of %s mode or an existing form value',kind=>{
 for(const text of ['Sexo masculino de 52 años.','Sexo masculino, edad 52 años.','Masculino de 52 años.']){
  const integration=upsertDoc(emptyState(),makeDoc({id:'audit-person',name:'audit-person',kind,text}));
  const source={...raw,integration,age:'60',sex:'female'};
  const episode=episodePlanFacts(source);
  expect(source.age).toBe('60');expect(source.sex).toBe('female');
  expect(episode.calculationHolds).toEqual(expect.arrayContaining(['age','sex']));
  const context=contextForPlan(local,episode);
  expect(context.age).toBe('');expect(context.sex).toBe('');expect(context.weight).toBe('');
  const plan=verifiedFrequentPlan('migrana-aguda',context);
  // A fixed reference regimen may remain visible, but cannot be applicable without the held age.
  expect(plan.blocks.some(b=>b.targets.includes('sumatriptan')||b.targets.includes('treatments'))).toBe(true);
  expect(plan.runtimeAllowed).toBe(false);
 }
});
it('does not let cached FR/GCS feed numerical NIV assessment, with or without general review flags',()=>{
 const episode=episodePlanFacts({...raw,workspaceText:'FR 26 rpm. GCS 15.'});
 expect(episode.calculationHolds).toEqual(expect.arrayContaining(['respRate','gcs']));
 for(const reviewed of [false,true]){
  const context=contextForPlan({...local,reviewed,products:reviewed,criteria:reviewed,nivGuideline:'ers-ats',gasPh:'7.30',gasCo2:'55',gasCo2Unit:'mmhg',optimalTreatment:'yes',respRate:'26',gcs:'15',vomiting:'no',airway:'preserved',haemodynamic:'stable',arrest:'no',nivFailure:'no',expertTeam:'yes'},episode);
  expect(context.respRate).toBe('');expect(context.gcs).toBe('');
  const plan=verifiedFrequentPlan('epoc-agudizado',context);
  expect(plan.nivState).toBe('PENDIENTE_DE_DATOS');expect(plan.runtimeAllowed).toBe(false);
 }
});
it('holds a cached sex incompatible with the extracted fact instead of selecting the female UTI regimen',()=>{
 const episode=episodePlanFacts({...raw,workspaceText:'Varón. Disuria.'});
 const context=contextForPlan({...local,option:'fosfomycin',crcl:'60'},episode);
 expect(context.sex).toBe('');
 expect(verifiedFrequentPlan('cistitis-no-complicada',context).lines.some(l=>l.id==='fosfomycin')).toBe(false);
});
it('includes demographics introduced by a clinician override',()=>{
 const docs=upsertDoc(emptyState(),makeDoc({id:'edited-person',name:'edited-person',kind:'text',text:'Exploración: sin datos adicionales.'}));
 const item=integrate(docs).items[0]!;
 const integration={...docs,overrides:{[item.key]:{text:'Sexo masculino de 52 años.'}}};
 const episode=episodePlanFacts({...raw,integration});
 expect(episode.calculationHolds).toEqual(expect.arrayContaining(['age','sex']));
 expect(contextForPlan(local,episode).age).toBe('');
});
it('fails closed for an extracted fact with no consumer policy, including future cached inputs',()=>{
 for(const key of ['future_metric','constructor','__proto__','toString'])expect(calculationHolds([key])).toEqual(['unmapped']);
 const episode=episodePlanFacts({...raw,workspaceText:'Temperatura 38 °C.'});
 expect(episode.calculationHolds).toContain('unmapped');
 const context=contextForPlan({...local,futureDoseInput:'999'},episode);
 expect(context.futureDoseInput).toBe('');expect(context.weight).toBe('');expect(context.reviewed).toBe(false);
 expect(context.caseText).toBe('Temperatura 38 °C.');
});
