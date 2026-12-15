import {isGuideKey} from '../clinical-guides/guidePlanKeys';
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
function hasBoundary(text:string){return text.includes(BEGIN)||text.includes(END);}
function contribution(base:string,begin:string,text:string){
  return (base?'\n\n':'')+begin+'\n'+text+'\n'+END;
}
function strip(text:string,part:Part){
  if(!part.active||text===part.base)return {text,removed:'',conflict:hasBoundary(text)};
  // An exact segment can coexist with an edited copy. Do not guess which to remove.
  if(one(text,BEGIN)<0||one(text,END)<0)return {text,removed:'',conflict:true};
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

function documentBases(s:State){
  const previous=s.adultPlanDocuments?.parts;
  const seedFinal=!s.workspaceFinal.trim()||s.workspaceFinal===previous?.final.seeded;
  const finalBase=seedFinal?noteBase(s):s.workspaceFinal;
  const report=s.discharge.report;
  const reportBase=!report.trim()||report===previous?.report.seeded?finalBase:report;
  return {seedFinal,bases:{plan:s.plan,final:finalBase,report:reportBase}};
}

// Before the first link (or after withdrawal) there is no active segment to strip.
export function hasUnlinkedProposal(s:State){
  return !s.adultPlanDocuments?.parts.final.active&&Object.values(documentBases(s).bases).some(hasBoundary);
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
  const {seedFinal,bases}=documentBases(next);
  if(documents?.conflicts.length||!review.text.trim()||hasBoundary(review.text)||Object.values(bases).some(hasBoundary)){
    const slots=Object.fromEntries(Object.entries(next.adultPlanDrafts).map(([id,slot])=>[id,{...slot,review:null}]));
    return {...next,adultPlanReview:{...review,stale:true},adultPlanDocuments:documents,adultPlanDrafts:slots,clinicianReviewed:false};
  }
  if(seedFinal)next={...next,workspaceFinalOrigin:{generatedFrom:next.workspaceText},workspaceFinalEdited:false};
  const {final:finalBase,report:reportBase}=bases;
  const reportLabel=isGuideKey(review.condition)?'Propuesta parcial revisada':'Plan revisado';
  const parts={} as Record<DocumentKey,Part>;
  for(const key of ['plan','final','report'] as const){
    const heading=key==='report'?reportLabel+' del episodio (no acredita administración ni pauta domiciliaria):\n':'Plan:\n';
    const begin=heading+BEGIN;
    const segment=contribution(bases[key],begin,review.text);
    parts[key]={base:bases[key],segment,begin,active:true,...(key==='final'&&finalBase===noteBase(next)?{seeded:finalBase}:key==='report'&&reportBase===finalBase?{seeded:reportBase}:{})};
    next=put(next,key,bases[key]+segment);
  }
  documents={parts,conflicts:[],withdrawn:documents?.withdrawn??[]};
  // Clinical exports retain their existing signed review/privacy gates. The local
  // candidate transfer cannot carry an earlier authorization to the changed note.
  return {...next,adultPlanDocuments:documents,clinicianReviewed:false,therapeuticReview:null,therapyValidatedSnapshot:null};
}

export function episodePlanDocumentsCurrent(s:State){
  const {adultPlanReview:review,adultPlanDocuments:docs}=s;
  return !!review&&!guideExpired(review.condition)&&!review.stale&&review.revision===s.adultPlanRevision&&
    !!docs&&!docs.conflicts.length&&
    (['plan','final','report'] as const).every(key=>{
      const part=docs.parts[key];
      return part.active&&!hasBoundary(part.base)&&get(s,key)===part.base+part.segment&&
        part.segment===contribution(part.base,part.begin,review.text);
    });
}

/** Explicit user recovery only. The whole edited draft remains available in history. */
export function restoreLinkedDocumentBase<T extends State>(s:T,key:DocumentKey):T{
  const docs=s.adultPlanDocuments;if(!docs||!docs.conflicts.includes(key))return s;
  const withdrawn=[...docs.withdrawn,{destination:key,text:get(s,key)}];
  return {...put(s,key,docs.parts[key].base),adultPlanDocuments:{...docs,withdrawn},
    adultPlanReview:s.adultPlanReview?{...s.adultPlanReview,stale:true}:null,clinicianReviewed:false};
}
