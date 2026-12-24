import {isGuideKey} from '../clinical-guides/guidePlanKeys';
import {guideExpired,guideExtensionNotice} from './guideValidity';
import type {IntegrationState} from '../clinical-note/integration/engine';
import type {EpisodePlanReview,EpisodePlanSlot} from './episodePatient';

import copy from '../../../clinical/qa/document-labels.json';
import type {DocumentLanguage} from '../clinical-note/documentLanguage';

export function documentCopy(language?:DocumentLanguage|null){
  return copy[language==='pt-PT'?'pt':language==='es-ES'||!language?'es':language];
}
export function reportHeading(language:DocumentLanguage|null|undefined,partial:boolean){
  const labels=documentCopy(language);
  return (partial?labels.partial:labels.reviewed)+' '+labels.scope+':';
}
const boundaries=Object.values(copy);
export type DocumentKey='plan'|'final'|'report';
type Part={base:string;segment:string;begin:string;active:boolean;seeded?:string};
export type EpisodePlanDocuments={parts:Record<DocumentKey,Part>;conflicts:DocumentKey[];withdrawn:{destination:DocumentKey;text:string}[]};
type State={
  language?:DocumentLanguage|null;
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
function hasBoundary(text:string){
  return boundaries.some(({begin,end})=>text.includes(begin)||text.includes(end));
}
function linkedPair(part:Part){
  return boundaries.find(({begin})=>part.begin.endsWith('\n'+begin));
}
function contribution(base:string,begin:string,text:string,end:string){
  return (base?'\n\n':'')+begin+'\n'+text+'\n'+end;
}
function strip(text:string,part:Part){
  if(!part.active||text===part.base)return {text,removed:'',conflict:hasBoundary(text)};
  // An exact segment can coexist with an edited copy. Do not guess which to remove.
  const pair=linkedPair(part);
  if(!pair||one(text,pair.begin)<0||one(text,pair.end)<0||
    boundaries.some(other=>other!==pair&&(text.includes(other.begin)||text.includes(other.end))))
    return {text,removed:'',conflict:true};
  const exact=one(text,part.segment);
  if(exact>=0)return {text:text.slice(0,exact)+text.slice(exact+part.segment.length),removed:'',conflict:false};
  // A physician may edit inside the linked block. Withdraw only its unambiguous
  // bounded region and retain that edited draft in the local history, never as valid treatment.
  let start=one(text,part.begin);const end=one(text,pair.end);
  if(start<0||end<start)return {text,removed:'',conflict:true};
  if(part.segment.startsWith('\n\n')&&text.slice(start-2,start)==='\n\n')start-=2;
  return {text:text.slice(0,start)+text.slice(end+pair.end.length),removed:text.slice(start,end+pair.end.length),conflict:false};
}
function noteBase(s:State){
  if(s.workspaceText.trim())return s.workspaceText;
  const labels=documentCopy(s.language);
  return (['chief','hpi','pmh','allergies','meds','exam','problems'] as const)
    .filter(field=>s[field].trim()).map(field=>labels[field]+':\n'+s[field]).join('\n\n');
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
  const labels=documentCopy(next.language);
  const parts={} as Record<DocumentKey,Part>;
  for(const key of ['plan','final','report'] as const){
    const heading=key==='report'?reportHeading(next.language,isGuideKey(review.condition)):labels.plan+':';
    const begin=heading+'\n'+labels.begin;
    const segment=contribution(bases[key],begin,review.text,labels.end);
    parts[key]={base:bases[key],segment,begin,active:true,...(key==='final'&&finalBase===noteBase(next)?{seeded:finalBase}:key==='report'&&reportBase===finalBase?{seeded:reportBase}:{})};
    next=put(next,key,bases[key]+segment);
  }
  documents={parts,conflicts:[],withdrawn:documents?.withdrawn??[]};
  // Clinical exports retain their existing signed review/privacy gates. The local
  // candidate transfer cannot carry an earlier authorization to the changed note.
  return {...next,adultPlanDocuments:documents,clinicianReviewed:false,therapeuticReview:null,therapyValidatedSnapshot:null};
}

/** A review closed before an owner extension began does not carry its notice: it has to be reviewed again. */
function guideReviewCurrent(review:EpisodePlanReview){
  const extension=guideExtensionNotice(review.condition,'es');
  return !guideExpired(review.condition)&&(!extension||review.text.includes(extension.text));
}

export function episodePlanDocumentsCurrent(s:State){
  const {adultPlanReview:review,adultPlanDocuments:docs}=s;
  return !!review&&guideReviewCurrent(review)&&!review.stale&&review.revision===s.adultPlanRevision&&
    !!docs&&!docs.conflicts.length&&
    (['plan','final','report'] as const).every(key=>{
      const part=docs.parts[key];
      const pair=linkedPair(part);
      return !!pair&&part.active&&!hasBoundary(part.base)&&get(s,key)===part.base+part.segment&&
        part.segment===contribution(part.base,part.begin,review.text,pair.end);
    });
}

/** Explicit user recovery only. The whole edited draft remains available in history. */
export function restoreLinkedDocumentBase<T extends State>(s:T,key:DocumentKey):T{
  const docs=s.adultPlanDocuments;if(!docs||!docs.conflicts.includes(key))return s;
  const withdrawn=[...docs.withdrawn,{destination:key,text:get(s,key)}];
  return {...put(s,key,docs.parts[key].base),adultPlanDocuments:{...docs,withdrawn},
    adultPlanReview:s.adultPlanReview?{...s.adultPlanReview,stale:true}:null,clinicianReviewed:false};
}
