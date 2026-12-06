import type {ActionBlock} from './actionReview';
import {integrate, makeDoc, upsertDoc, type IntegratedNote, type IntegrationState} from '../clinical-note/integration/engine';
import type {ClinicalNotePayload} from '../clinical-note/types';
import {reviewNoteMedication} from '../clinical-note/medicationReview';
import {resolveFast} from '../lib/fastResolver';
import {reconcile, type ReconField, type ReconFieldState, type ReconReceipt, type ReconSource} from '../clinical-note/factReconciliation';

type Field = 'age'|'weight'|'sbp'|'dbp'|'spo2'|'glucose'|'glucoseUnit'|'crcl'|'onsetMinutes'|'nihss'|'careSetting'|'allergy';
type Provenance = {value:string; literal:string; document:string; date:string|null; time:string|null};
export type EpisodePlanFacts = {
  caseText:string;
  values:Partial<Record<Field,string>>;
  facts:Partial<Record<Field,Provenance[]>>;
  conflicts:Field[];
  blocking:boolean;
  allergies:string;
  meds:string;
  /** HC-PLAN-01: written corrections and incompatible values per critical field (never resolved automatically). */
  reconciliation:Partial<Record<ReconField,ReconFieldState>>;
  /** Fields whose value is withheld until a clinician confirms it (receipt bound to the exact fingerprint). */
  needsReview:ReconField[];
};

const names:Record<Field,string>={
  age:'Edad',weight:'Peso real',sbp:'PAS',dbp:'PAD',spo2:'SpO₂',glucose:'Glucemia',glucoseUnit:'Unidad de glucemia',
  crcl:'ClCr',onsetMinutes:'Última vez bien (min)',nihss:'NIHSS',careSetting:'Entorno',allergy:'Alergias',
};
export {names as episodeFactNames};

type ContextSource = {
  workspaceText:string;
  integration:IntegrationState;
  age:string;
  ageUnit:'years'|'months';
  therapyWeight:string;
  allergies:string;
  meds:string;
  vitalSets?:ClinicalNotePayload['exam']['vitals'];
  /** Clinician confirmations of a corrected value; invalid as soon as the underlying facts change. */
  reconciliationReceipts?:ReconReceipt[];
};

// Plan fields that depend on each reconciled critical field.
const RECON_TO_FIELDS:Partial<Record<ReconField,Field[]>>={weight:['weight'],age:['age'],bp:['sbp','dbp'],glucose:['glucose','glucoseUnit'],crcl:['crcl'],onsetMinutes:['onsetMinutes'],allergy:['allergy']};
const none=/^(?:sin alergias(?: medicamentosas)?(?: conocidas)?|niega alergias(?: medicamentosas)?|sem alergias(?: medicamentosas)?(?: conhecidas)?|nega alergias(?: medicamentosas)?)[.!]?$/iu;

const recent = /\b(?:previa|previo|anterior|habitual|basal|ontem|ayer|estimad[oa]|peso seco|ideal|ajustad[oa]|objetivo)\b/iu;
const uncertain = /\b(?:posible|poss[ií]vel|desconocid[oa]|incertidumbre|pendiente|no consta|sin confirmar|n[aã]o confirmad[oa])\b/iu;
const explicit = {
  nihss:/\bNIHSS\s*[:=]?\s*(\d{1,2})(?!\d|[.,]\d)/giu,
  onsetMinutes:/(?<![\p{L}\p{N}])(?:[úu]ltima\s+vez\s+bien|[úu]ltima\s+vez\s+(?:visto|visto em|vista)\s+bem|last known well)\s*(?::|=|hace|h[aá])?\s*(\d{1,4})\s*(?:min(?:utos?)?)\b/giu,
  crcl:/\b(?:clcr|crcl|aclaramiento de creatinina|depura[cç][aã]o de creatinina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*mL\s*\/\s*min\b(?!\s*(?:\/|por)\s*1)/giu,
} as const;

function projectedNote(source:ContextSource):IntegratedNote {
  const saved=source.integration.docs.find(doc=>doc.id==='paste');
  const same=source.workspaceText===saved?.text;
  if(same||!source.workspaceText.trim()||source.workspaceText===source.integration.excludedPaste){
    const state=saved&&!same?{...source.integration,docs:source.integration.docs.filter(doc=>doc.id!=='paste')}:source.integration;
    return integrate(state,{quickPasteId:'paste'});
  }
  // An unsynchronised paste is only a transient local projection. Do not reuse an
  // old paste's clinician corrections, acknowledgement or patient confirmation.
  const quick=makeDoc({id:'plan-paste',name:'Texto original del episodio',kind:'paste',text:source.workspaceText,scope:saved?.scope??'current'});
  const state={...source.integration,docs:source.integration.docs.filter(doc=>doc.id!=='paste'),acknowledged:[],
    referenceDocId:source.integration.referenceDocId==='paste'?null:source.integration.referenceDocId};
  return integrate(upsertDoc(state,quick),{quickPasteId:quick.id});
}

export function episodePlanFacts(source:ContextSource):EpisodePlanFacts {
  const note=projectedNote(source);
  const blocking=note.blocking||note.needsReference||Boolean(source.integration.inputLanguage&&note.unsupported)||note.quarantined.length>0;
  const facts:EpisodePlanFacts['facts']={};
  const add=(key:Field,value:string,provenance:Omit<Provenance,'value'>)=>{
    (facts[key]??=[]).push({value,...provenance});
  };
  const current=note.items.filter(item=>item.scope==='current'&&!item.superseded&&!item.resolved);
  const replaced=new Set(note.replaced.map(r=>[r.itemKey,r.factKey].join('/')));
  const episodeField={document:'Dato revisado en el episodio',date:null,time:null};
  const age=Number(source.age.replace(',','.'))/(source.ageUnit==='months'?12:1);
  if(/^\d+(?:[.,]\d+)?$/u.test(source.age)&&age>=0&&age<=120)add('age',String(age),{...episodeField,literal:source.age});
  if(/^\d+(?:[.,]\d+)?$/u.test(source.therapyWeight))add('weight',String(Number(source.therapyWeight.replace(',','.'))),{...episodeField,literal:source.therapyWeight});
  for(const vital of source.vitalSets??[]){
    const pressure=/^(\d{2,3})\s*\/\s*(\d{2,3})(?:\s*mmHg)?$/iu.exec(vital.bp?.trim()??'');
    const provenance={document:vital.source||'Constantes del episodio',date:null,time:vital.time_label};
    if(pressure?.[1]&&pressure[2]){
      add('sbp',pressure[1],{...provenance,literal:vital.bp??''});
      add('dbp',pressure[2],{...provenance,literal:vital.bp??''});
    }
    if(vital.spo2!==null&&Number.isFinite(vital.spo2))add('spo2',String(vital.spo2),{...provenance,literal:vital.spo2+' %'});
  }
  const allergyConflict=note.flags.some(flag=>flag.code==='allergy_contradiction');
  // HC-PT-01: a specific denial («Nega alergia à dipirona») is not an allergy and is never passed as one; a general
  // denial keeps its literal so that the explicit «none» rule below still applies.
  const structuredAllergy=current.flatMap(item=>item.allergy&&(!(item.negated||item.allergy.polarity==='none')||none.test(item.text.trim()))?[item.text]:[]);
  const allergies=[...new Set([source.allergies,...structuredAllergy].filter(Boolean))].join('\n');
  const meds=[...new Set([source.meds,...current.filter(item=>item.med&&item.med.status==='habitual').map(item=>item.text)].filter(Boolean))].join('\n');

  for(const item of current){
    if(item.negated||recent.test(item.text)||uncertain.test(item.text))continue;
    if(note.referenceDate&&item.date&&item.date!==note.referenceDate)continue;
    const provenance={literal:item.raw||item.text,document:source.integration.docs.find(doc=>doc.id===item.docId)?.name??'Texto del episodio',date:item.date,time:item.time};
    if(/^\s*(?:edad|idade|paciente|doente|var[oó]n|hombre|homem|mujer|mulher)\b/iu.test(item.text)){
      const identity=resolveFast(item.text);
      if(!identity.ambiguities.includes('age')&&identity.ageYears!==null)add('age',String(identity.ageYears),provenance);
    }
    for(const fact of item.edited?[]:item.facts){
      if(replaced.has([item.key,fact.key].join('/'))||note.referenceDate&&fact.date&&fact.date!==note.referenceDate)continue;
      const measured={...provenance,date:fact.date,time:fact.time};
      if(fact.key==='bp'&&/^\d{2,3}\/\d{2,3}$/u.test(fact.value)&&(fact.unit??fact.unitImplied)==='mmHg'){
        const [sbp='',dbp='']=fact.value.split('/');
        add('sbp',sbp,measured);
        add('dbp',dbp,measured);
      }
      if(fact.numeric===null)continue;
      if(fact.key==='weight'&&fact.unit==='kg'&&!/\b(?:hace|havia|ha)\s+\d/iu.test(item.text))add('weight',String(fact.numeric),measured);
      if(fact.key==='spo2'&&(fact.unit??fact.unitImplied)==='%')add('spo2',String(fact.numeric),measured);
      if(fact.key==='glu'&&['mg/dl','mmol/l'].includes(fact.unit?.toLowerCase()??'')&&/^\d+(?:[.,]\d+)?$/u.test(fact.value)){
        add('glucose',String(fact.numeric),measured);
        add('glucoseUnit',fact.unit?.toLowerCase()==='mg/dl'?'mgdl':'mmol',measured);
      }
    }
    // Canonical vital matching accepts plain SpO2. Recognize the typographic subscript without changing the literal.
    const subscript=/^\s*SpO₂\s*[:=]?\s*(\d{2,3})\s*%\s*\.?$/iu.exec(item.text);
    if(subscript?.[1])add('spo2',String(Number(subscript[1])),provenance);
    for(const [field,pattern] of Object.entries(explicit) as [keyof typeof explicit,RegExp][]){
      for(const match of item.text.matchAll(pattern)){
        if(match[1])add(field,String(Number(match[1].replace(',','.'))),provenance);
      }
    }
    if(/^\s*(?:entorno|contexto|servicio|contexto assistencial)\s*:/iu.test(item.text)){
      if(/\b(?:urgencias|urgências|emerg[eê]ncia)\b/iu.test(item.text))add('careSetting','ed',provenance);
      if(/\b(?:atenci[oó]n primaria|cuidados (?:de sa[uú]de )?prim[aá]rios)\b/iu.test(item.text))add('careSetting','primary',provenance);
    }
  }
  if(!allergyConflict&&allergies&&allergies.split('\n').every(text=>none.test(text.trim()))){
    add('allergy','none',{...episodeField,literal:allergies});
  }
  const values:EpisodePlanFacts['values']={},conflicts:Field[]=[];
  for(const key of Object.keys(facts) as Field[]){
    const unique=new Set(facts[key]?.map(item=>item.value));
    if(unique.size>1)conflicts.push(key);
    else if(!blocking)values[key]=facts[key]?.[0]?.value;
  }
  // HC-PLAN-01: reconcile written corrections across the form value and every current text item, in order. A corrected
  // or incompatible critical value is withheld (no calculation) until a clinician confirms it; only the confirmed value
  // is then used, and any later change invalidates the confirmation. The superseded value is never used.
  const reconSources:ReconSource[]=[];
  if(/^\d+(?:[.,]\d+)?$/u.test(source.therapyWeight))reconSources.push({id:'form-weight',text:source.therapyWeight,docId:'episode',order:0,field:'weight'});
  note.items.filter(item=>item.scope==='current'&&!item.resolved&&!item.superseded).forEach((item,index)=>reconSources.push({id:item.key,text:item.raw||item.text,docId:item.docId,order:index+1}));
  const reconciliation:EpisodePlanFacts['reconciliation']={};
  const needsReview:ReconField[]=[];
  for(const state of Object.values(reconcile(reconSources,source.reconciliationReceipts??[]))){
    if(state.status==='absent'||state.status==='single')continue;
    reconciliation[state.field]=state;
    const targets=RECON_TO_FIELDS[state.field]??[];
    if(state.needsReview){
      needsReview.push(state.field);
      for(const key of targets){delete values[key];if(!conflicts.includes(key))conflicts.push(key);}
      continue;
    }
    if(state.status==='reconciled'&&state.value){
      for(const key of targets){const at=conflicts.indexOf(key);if(at>=0)conflicts.splice(at,1);}
      if(state.field==='bp'){const [sbp,dbp]=state.value.split('/');if(!blocking&&sbp&&dbp){values.sbp=sbp;values.dbp=dbp;}}
      else if(state.field==='glucose'){const glucose=/^(\d+(?:\.\d+)?)\s*(mg\/dl|mmol\/l)$/u.exec(state.value);if(!blocking&&glucose?.[1]&&glucose[2]){values.glucose=glucose[1];values.glucoseUnit=glucose[2]==='mg/dl'?'mgdl':'mmol';}}
      else if(state.field!=='allergy'&&targets[0]&&!blocking&&/^\d+(?:\.\d+)?$/u.test(state.value))values[targets[0]]=state.value;
    }
  }
  if(conflicts.includes('glucoseUnit')||conflicts.includes('glucose')){
    delete values.glucose;
    delete values.glucoseUnit;
  }
  const usableText=source.workspaceText===source.integration.excludedPaste||source.integration.docs.some(doc=>doc.id==='paste'&&doc.scope==='prior')?'':source.workspaceText;
  return {caseText:usableText||current.map(item=>item.text).join('\n'),values,facts,conflicts,
    blocking:blocking||allergyConflict||needsReview.some(field=>field==='allergy'||field==='anticoagulation'),allergies,meds,reconciliation,needsReview};
}

export function isEpisodeField(facts:EpisodePlanFacts,key:string){
  return Object.hasOwn(facts.values,key)||facts.conflicts.includes(key as Field);
}


export function episodeActionBlocks(episode:EpisodePlanFacts, lines:{id:string;name:string;dose:string;route:string;timing:string}[]):ActionBlock[] {
  const blocked:ActionBlock[]=[];
  if(episode.blocking||episode.values.age!==undefined&&Number(episode.values.age)<18){
    blocked.push({targets:['*'],reason:'Conciliar datos de la historia y confirmar el alcance de adulto antes de validar.'});
  }
  if(episode.conflicts.length){
    blocked.push({targets:['plan'],reason:'Resolver datos discordantes en la historia antes de cerrar el conjunto.'});
  }
  if(episode.allergies||episode.meds){
    for(const line of lines){
      const plan='se pauta '+line.name.split('·')[0]?.trim()+' '+line.dose+' '+line.route+' '+line.timing;
      for(const finding of reviewNoteMedication({allergies:episode.allergies,meds:episode.meds,plan})){
        if(finding.severity==='alert'){
          blocked.push({targets:[line.id],reason:'Resolver alerta de alergia antes de validar: '+finding.drug+' / '+finding.allergen+'.'});
        }
      }
    }
  }
  return blocked;
}
