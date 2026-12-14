import {guideExpired} from './guideValidity';
import type {IntegrationState} from '../clinical-note/integration/engine';
import type {EpisodePlanReview,EpisodePlanSlot} from './episodePatient';

const BEGIN='Tratamiento del episodio · propuesta revisada en evaluación local';
const END='Fin de la propuesta terapéutica revisada.';
export type DocumentKey='plan'|'final'|'report';
type Part={base:string;segment:string;begin:string;active:boolean;seeded?:string};
export type EpisodePlanDocuments={parts:Record<DocumentKey,Part>;conflicts:DocumentKey[];withdrawn:{destination:DocumentKey;text:string}[]};
type State={
  adultPlanReview:EpisodePlanReview|null;adultPlanRevision:number;adultPlanDocuments:EpisodePlanDocuments|null;
  adultPlanDrafts:Record<string,EpisodePlanSlot>;workspaceText:string;workspaceFinal:string;
  workspaceFinalOrigin:{generatedFrom:string;reviewedAgainst?:string}|null;
  integration?:IntegrationState;
  workspaceFinalEdited:boolean;plan:string;chief:string;hpi:string;pmh:string;allergies:string;meds:string;exam:string;problems:string;
  discharge:{report:string};clinicianReviewed:boolean;therapeuticReview:unknown;therapyValidatedSnapshot:string|null;
};
const get=(s:State,key:DocumentKey)=>key==='final'?s.workspaceFinal:key==='report'?s.discharge.report:s.plan;
function put<T extends State>(s:T,key:DocumentKey,value:string):T{
  if(key==='final')return {...s,workspaceFinal:value};
  if(key==='report')return {...s,discharge:{...s.discharge,report:value}};
  return {...s,plan:value};
}
function one(text:string,needle:string){const at=text.indexOf(needle);return at>=0&&text.indexOf(needle,at+needle.length)<0?at:-1;}
function strip(text:string,part:Part){
  if(!part.active||text===part.base)return {text,removed:'',conflict:false};
  const exact=one(text,part.segment);
  if(exact>=0)return {text:text.slice(0,exact)+text.slice(exact+part.segment.length),removed:'',conflict:false};
  // A physician may edit inside the linked block. Withdraw only its unambiguous
  // bounded region and retain that edited draft in the local history, never as valid treatment.
  let start=one(text,part.begin);const end=one(text,END);
  if(start<0||end<start)return {text,removed:'',conflict:true};
  if(part.segment.startsWith('\n\n')&&text.slice(start-2,start)==='\n\n')start-=2;
  return {text:text.slice(0,start)+text.slice(end+END.length),removed:text.slice(start,end+END.length),conflict:false};
}
function noteBase(s:State){
  if(s.workspaceText.trim())return s.workspaceText;
  return ([['Motivo de consulta',s.chief],['Enfermedad actual',s.hpi],['Antecedentes',s.pmh],['Alergias',s.allergies],['Medicación habitual',s.meds],['Exploración',s.exam],['Problemas',s.problems]] as const).filter(([,text])=>text.trim()).map(([label,text])=>`${label}:\n${text}`).join('\n\n');
}

/** Atomic, in-memory document contribution; never fabricates a therapeutic backend receipt. */
export function synchronizeEpisodePlanDocuments<T extends State>(current:T,requested:T):T{
  let next=requested;
  const identityScope=(state?:IntegrationState)=>JSON.stringify({
    language:state?.inputLanguage??null, reference:state?.referenceDocId??null,
    confirmed:[...(state?.confirmedDocIds??[])].sort(),
  });
  if(current.adultPlanRevision===next.adultPlanRevision&&identityScope(current.integration)!==identityScope(next.integration)){
    const slots=Object.fromEntries(Object.entries(next.adultPlanDrafts).map(([id,slot])=>[id,{...slot,review:null,version:slot.version+1}]));
    next={...next,adultPlanRevision:current.adultPlanRevision+1,adultPlanDrafts:slots,
      adultPlanReview:next.adultPlanReview?{...next.adultPlanReview,stale:true}:null};
  }
  const fresh=!!next.adultPlanReview&&!next.adultPlanReview.stale&&next.adultPlanReview.revision===next.adultPlanRevision;
  if(fresh&&current.adultPlanReview===next.adultPlanReview)return next;
  const previous=current.adultPlanDocuments;
  let documents:EpisodePlanDocuments|null=previous?{parts:{...previous.parts},conflicts:[],withdrawn:[...(requested.adultPlanDocuments?.withdrawn??previous.withdrawn)]}:null;
  if(documents){
    for(const key of ['plan','final','report'] as const){
      const part=documents.parts[key],result=strip(get(next,key),part);
      if(result.conflict){documents.conflicts.push(key);continue;}
      if(result.removed)documents.withdrawn.push({destination:key,text:result.removed});
      next=put(next,key,result.text);
      documents.parts[key]={...part,base:result.text,active:false};
    }
  }
  if(!fresh){
    return {...next,adultPlanDocuments:documents,...(documents?{clinicianReviewed:false}:{} )};
  }
  const review=next.adultPlanReview!;
  if(documents?.conflicts.length||!review.text.trim()||review.text.includes(BEGIN)||review.text.includes(END)){
    const slots=Object.fromEntries(Object.entries(next.adultPlanDrafts).map(([id,slot])=>[id,{...slot,review:null}]));
    return {...next,adultPlanReview:{...review,stale:true},adultPlanDocuments:documents,adultPlanDrafts:slots,clinicianReviewed:false};
  }
  let finalBase=next.workspaceFinal;
  const finalSeed=previous?.parts.final.seeded;
  if(!finalBase.trim()||finalBase===finalSeed){finalBase=noteBase(next);next={...next,workspaceFinalOrigin:{generatedFrom:next.workspaceText},workspaceFinalEdited:false};}
  let reportBase=next.discharge.report;
  const reportSeed=previous?.parts.report.seeded;
  if(!reportBase.trim()||reportBase===reportSeed)reportBase=finalBase;
  const bases={plan:next.plan,final:finalBase,report:reportBase};
  const parts={} as Record<DocumentKey,Part>;
  for(const key of ['plan','final','report'] as const){
    const heading=key==='report'?'Plan revisado del episodio (no acredita administración ni pauta domiciliaria):\n':'Plan:\n';
    const begin=heading+BEGIN;
    const segment=(bases[key]?'\n\n':'')+begin+'\n'+review.text+'\n'+END;
    parts[key]={base:bases[key],segment,begin,active:true,...(key==='final'&&finalBase===noteBase(next)?{seeded:finalBase}:key==='report'&&reportBase===finalBase?{seeded:reportBase}:{})};
    next=put(next,key,bases[key]+segment);
  }
  documents={parts,conflicts:[],withdrawn:documents?.withdrawn??[]};
  // Clinical exports retain their existing signed review/privacy gates. The local
  // candidate transfer cannot carry an earlier authorization to the changed note.
  return {...next,adultPlanDocuments:documents,clinicianReviewed:false,therapeuticReview:null,therapyValidatedSnapshot:null};
}

export function episodePlanDocumentsCurrent(s:State){
  return !!s.adultPlanReview&&!guideExpired(s.adultPlanReview.condition)&&!s.adultPlanReview.stale&&s.adultPlanReview.revision===s.adultPlanRevision&&
    !!s.adultPlanDocuments&&!s.adultPlanDocuments.conflicts.length&&
    (['plan','final','report'] as const).every(key=>s.adultPlanDocuments!.parts[key].active&&one(get(s,key),s.adultPlanDocuments!.parts[key].segment)>=0);
}

/** Explicit user recovery only. The whole edited draft remains available in history. */
export function restoreLinkedDocumentBase<T extends State>(s:T,key:DocumentKey):T{
  const docs=s.adultPlanDocuments;if(!docs||!docs.conflicts.includes(key))return s;
  const withdrawn=[...docs.withdrawn,{destination:key,text:get(s,key)}];
  return {...put(s,key,docs.parts[key].base),adultPlanDocuments:{...docs,withdrawn},
    adultPlanReview:s.adultPlanReview?{...s.adultPlanReview,stale:true}:null,clinicianReviewed:false};
}
