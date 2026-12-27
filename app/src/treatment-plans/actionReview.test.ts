import {describe,expect,it} from 'vitest';
import frequentCases from '../test/fixtures/frequent-plan-cases.json';
import {actionChecks,allowActionReview,reviewProjection} from './actionReview';
import {acuteEvidence,emptyAcuteContext,nitrateConfirmation,verifiedAcutePlan,type AcuteContext} from './verifiedAcutePlan';
import {emptyFourContext,fourSources,verifiedFourPlan,type FourContext} from './verifiedFourPlan';
import {emptyFrequentContext,frequentEvidence,verifiedFrequentPlan,type FrequentContext} from './verifiedFrequentPlan';

const common:Partial<FourContext>={caseText:'CASO SINTÉTICO',weight:'70',crcl:'80',sbp:'120',spo2:'96',allergy:'none',scope:'standard',
  respiratoryRisk:'no',contextReviewed:true,preparationVerified:true,bleeding:'no',recentAnticoagulant:'no',hit:'no',riskReviewed:true};
const frequent:Partial<FrequentContext>={caseText:'CASO SINTÉTICO',age:'35',weight:'70',scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true};
const checks:Record<string,{patch:Partial<FrequentContext>;line:string;omitted?:[string,string]}> = {
  'asma-adulto':{patch:{swallow:'unsafe'},line:'prednisolone',omitted:['asthma-steroid-route','PENDIENTE DE DATOS']},
  'epoc-agudizado':{patch:{branch:'failure'},line:'salbutamol'},
  'nac-no-grave':{patch:{crcl:''},line:'amoxicillin'},
  'cistitis-no-complicada':{patch:{egfr:''},line:'nitrofurantoin'},
  'pielonefritis-estable':{patch:{crcl:''},line:'cefalexin'},
  'colico-renal':{patch:{nsaidSafe:'yes'},line:'ibuprofen'},
  'lumbalgia-aguda':{patch:{nsaidSafe:'yes'},line:'ibuprofen'},
  'migrana-aguda':{patch:{metoclopSafe:'yes'},line:'metoclopramide'},
  'urticaria-aguda':{patch:{egfr:''},line:'cetirizine'},
  'anafilaxia-adulto':{patch:{previousIM:'1',elapsedIM:'4'},line:'adrenaline-im'},
  'hipoglucemia-adulto':{patch:{swallow:'unsafe'},line:'oral-glucose',omitted:['hypo-oral-route','CONTRAINDICADO']},
  // C21 (MED-GASTRO-SEGURIDAD-FARMACOS-20261208 v2.2): sangre/fiebre/invasiva oculta la pauta y registra el bloqueo explícito.
  'gastroenteritis-adulto':{patch:{diarrheaRisk:'yes'},line:'loperamide',omitted:['gastro-loperamide','CONTRAINDICADO']},
};

function projected(plan:ReturnType<typeof verifiedFrequentPlan>){
  return reviewProjection({...plan,initial:plan.definition.initial,monitoring:[],destination:plan.definition.followUp,primarySource:plan.definition.sources[0]!});
}
function composition(plan:ReturnType<typeof verifiedAcutePlan>|ReturnType<typeof verifiedFourPlan>){
  return reviewProjection({...plan,primarySource:plan.sourceIds[0]!});
}
function verify(actions:ReturnType<typeof reviewProjection>, sources:Record<string,unknown>){
  expect(actions.length).toBeGreaterThan(3);
  expect(new Set(actions.map(action=>action.id)).size).toBe(actions.length);
  expect(actions.every(allowActionReview)).toBe(true);
  for(const action of actions){
    expect(action.sources.length).toBeGreaterThan(0);
    for(const source of action.sources)expect(sources).toHaveProperty(source);
  }
}

describe('action eligibility across the eighteen adult plans',()=>{
  it.each(frequentCases)('validates distinct actions and local prerequisites for $key',({key,patch,ids})=>{
    const plan=verifiedFrequentPlan(key,{...emptyFrequentContext,...frequent,...patch});
    expect(plan.missing).toEqual([]);
    const ready=projected(plan);
    verify(ready,frequentEvidence.sources);
    expect(ready.filter(action=>action.id.startsWith('treatment:')).map(action=>action.id.slice(10))).toEqual(ids);
    const neg=checks[key]!;
    const pending=projected(verifiedFrequentPlan(key,{...emptyFrequentContext,...frequent,...patch,...neg.patch}));
    if(neg.omitted){
      // PLAN-02: an unsafe oral route hides the oral dosing card and states the omission as an explicit decision.
      expect(pending.some(action=>action.id==='treatment:'+neg.line)).toBe(false);
      expect(pending.find(action=>action.id==='decision:'+neg.omitted![0])?.status).toBe(neg.omitted[1]);
    }else expect(pending.find(action=>action.id==='treatment:'+neg.line)?.status).toBe('PENDIENTE DE DATOS');
    expect(pending.some(action=>action.id.startsWith('initial:')&&allowActionReview(action))).toBe(true);
  });
  it('separates urgent sepsis actions from a weight-dependent load and validates the concordant EAP pathway',()=>{
    const sepsis=(patch:Partial<AcuteContext>)=>verifiedAcutePlan('sepsis-shock',{...emptyAcuteContext,...common,
      phenotype:'sepsis',focus:'urine',resistance:'low',mrsa:'yes',...patch});
    verify(composition(sepsis({})),acuteEvidence.sources);
    const pending=composition(sepsis({weight:''}));
    expect(pending.find(action=>action.id==='treatment:vancomycin')?.status).toBe('PENDIENTE DE DATOS');
    expect(pending.find(action=>action.id==='treatment:ceftriaxone')?.status).toBe('CONDICIONAL');
    const eap=(sbp:string)=>verifiedAcutePlan('edema-agudo-pulmon',{...emptyAcuteContext,...common,
      phenotype:'hypertensive',priorLoop:'no',furoDose:'20',sbp,nitrateContra:'no',nitrateHemodynamics:nitrateConfirmation(sbp)});
    verify(composition(eap('180')),acuteEvidence.sources);
    const discordant=composition(eap('100'));
    expect(discordant.find(action=>action.id==='decision:eap-nitrate')?.status).toBe('NO INDICADO');
    expect(discordant.find(action=>action.id==='treatment:furosemide')?.status).toBe('CONDICIONAL');
  });
  it.each([
    ['embolia-pulmonar',{branch:'intermediate',option:'enoxaparin'},{weight:''},'treatment:enoxaparin'],
    ['neumonia-grave',{branch:'severe',capConfirmed:true,resistance:'low',mrsa:'no',steroid:'include',steroidContra:'no'},{steroidContra:'yes'},'treatment:cap-hydrocortisone'],
    ['bradicardia',{branch:'unstable',framework:'erc',advancedBlock:'no',denervated:'no',asystoleRisk:'no',bradyCause:'unknown',atropineGiven:'0',secondary:'none'},{atropineGiven:'0.4'},'treatment:atropine'],
    ['ictus-isquemico',{branch:'ivt',option:'tenecteplase',imaging:'no-bleed',onsetMinutes:'120',dbp:'80',glucose:'100',glucoseUnit:'mgdl',nihss:'6',disabling:'yes',lyticClear:true},{weight:''},'decision:stroke-ivt'],
  ] as const)('enforces local prerequisites in %s without blocking the initial diagnostic circuit',(key,patch,negative,id)=>{
    const plan=(additional:Partial<FourContext>)=>verifiedFourPlan(key,{...emptyFourContext,...common,...patch,...additional});
    verify(composition(plan({})),fourSources);
    const actions=composition(plan(negative));
    const affected=actions.find(action=>action.id===id);
    expect(affected?.status).toBe('PENDIENTE DE DATOS');
    expect(actions.some(action=>action.id.startsWith('initial:')&&allowActionReview(action))).toBe(true);
  });
  it('records an exclusion without turning it into an approval, and rejects unknown patient context',()=>{
    const {blocks,hold}=actionChecks();
    const decision={id:'x',title:'A',detail:'Avoid',status:'CONTRAINDICADO' as const,source:'ref',treatment:'drug'};
    const plan={actions:[decision],lines:[],blocks,initial:[],monitoring:[],destination:[],warnings:[],primarySource:'ref'};
    hold('x','Drug blocked');
    expect(reviewProjection(plan)[0]?.status).toBe('CONTRAINDICADO');
    hold('treatments','Allergy unknown');
    const candidate={...plan,actions:[{...decision,status:'CONDICIONAL' as const}]};
    expect(reviewProjection(candidate)[0]?.reasons).toEqual(['Drug blocked','Allergy unknown']);
    hold('*','Case unknown');
    const entry=reviewProjection(plan)[0]!;
    expect(entry.status).toBe('PENDIENTE DE DATOS');
    expect(allowActionReview(entry)).toBe(false);
  });
});
