import type {PlanContextValue} from './planNumeric';
import {guideExpired} from './guideValidity';
import type {Dispatch,SetStateAction} from 'react';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {allowActionReview,reviewedActionsText,sharedReasons,type ReviewAction} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';
import type {EpisodePlanSlot} from './episodePatient';
import {actionEvidenceRefs,type EvidenceCatalog} from './evidenceRefs';

type Metadata = {condition:string;title:string;revision:string;
  /** F2: canonical catalogs that hold this plan's sources, in lookup order. */
  catalogs:readonly EvidenceCatalog[]};

function planSlot(slot:EpisodePlanSlot|undefined):EpisodePlanSlot {
  return slot??{context:{},version:0,review:null};
}

export function usePlanContext<T extends Record<string,PlanContextValue>>(condition:string,initial:T):[T,Dispatch<SetStateAction<T>>] {
  const {draft,setDraft}=useClinicalNoteDraft();
  const slot=planSlot(draft.adultPlanDrafts[condition]);
  const context={...initial,...slot.context};
  const setContext:Dispatch<SetStateAction<T>>=action=>setDraft(current=>{
    if(current.encounter!==draft.encounter||current.adultPlanRevision!==draft.adultPlanRevision)return current;
    const prev=planSlot(current.adultPlanDrafts[condition]);
    const receipt=current.adultPlanReview;
    const next=typeof action==='function'?action({...initial,...prev.context}):action;
    return {...current,
      adultPlanDrafts:{...current.adultPlanDrafts,[condition]:{context:next,version:prev.version+1,review:null}},
      adultPlanReview:receipt?.condition===condition&&!receipt.stale?{...receipt,stale:true}:receipt,
    };
  });
  return [context,setContext];
}

export function usePlanReview(items: readonly ReviewAction[], missing: readonly string[], episode:EpisodePlanFacts,
  metadata:Metadata,sources:Record<string,{title:string;url:string}>) {
  const {draft,setDraft}=useClinicalNoteDraft();
  const {condition,title,revision,catalogs}=metadata;
  const slot=planSlot(draft.adultPlanDrafts[condition]);
  const snapshot=JSON.stringify({items,missing,revision,episode:draft.adultPlanRevision});
  const entry=slot.review?.snapshot===snapshot?slot.review:null;
  const reviewedIds=entry?.actionIds??[];
  const complete=entry?.complete===true;
  const canClose=(ids:readonly string[])=>!guideExpired(condition)&&items.length>0&&!missing.length&&!episode.conflicts.length&&new Set(items.map(action=>action.id)).size===items.length&&
    items.every(action=>allowActionReview(action)&&action.sources.every(id=>Boolean(sources[id]))&&ids.includes(action.id));
  const canTransfer=Boolean(episode.caseText)&&!draft.therapeuticPlan&&!draft.adultPlanDocuments?.conflicts.length;
  const transferred=complete&&draft.adultPlanReview?.condition===condition&&
    draft.adultPlanReview.revision===draft.adultPlanRevision&&!draft.adultPlanReview.stale;

  const register=(action?:ReviewAction)=>setDraft(current=>{
    const latest=planSlot(current.adultPlanDrafts[condition]);
    if(current.encounter!==draft.encounter||current.adultPlanRevision!==draft.adultPlanRevision||
      latest.version!==slot.version||latest.review?.complete&&latest.review.snapshot===snapshot)return current;
    const existing=latest.review?.snapshot===snapshot?latest.review.actionIds??[]:[];
    if(action?!allowActionReview(action):!canClose(existing))return current;
    const actionIds=action?[...new Set([...existing,action.id])]:existing;
    const review={snapshot,version:latest.version,actionIds,complete:!action};
    const next={...current,adultPlanDrafts:{...current.adultPlanDrafts,[condition]:{...latest,review}}};
    if(action||!canTransfer||current.therapeuticPlan||current.adultPlanDocuments?.conflicts.length)return next;
    const text=['Revisión de acciones · '+revision,reviewedActionsText(items,sources,catalogs)].join('\n\n');
    return {...next,adultPlanReview:{condition,title,text,revision:current.adultPlanRevision,stale:false,
      reviewedActionIds:actionIds,medicationSafetyReviewed:true,evidenceRefs:actionEvidenceRefs(items,catalogs)}};
  });

  return {reviewedIds,complete,allEligible:canClose(reviewedIds),sharedReasons:new Set([...sharedReasons(items)].filter(reason=>missing.includes(reason))),record:(action:ReviewAction)=>register(action),
    reviewComplete:()=>register(),transferred};
}
