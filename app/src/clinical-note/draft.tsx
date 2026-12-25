import {clinicalNumber,numericText,type NumericEntry,type ClinicalDecimal} from '../lib/clinicalNumber';
import {useTranslation} from 'react-i18next';
import type {PlanFactReceipt} from '../treatment-plans/episodePlanFacts';
import type { OcrSession } from './ocr/session';
import { parsePatientWeight } from '../lib/patientWeight';
import { parseDecimal } from '../lib/format';
import type {EpisodePlanSlot,EpisodePlanReview} from '../treatment-plans/episodePatient';
import {synchronizeEpisodePlanDocuments,type EpisodePlanDocuments} from '../treatment-plans/episodePlanDocuments';
import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { ClinicalAssessment, ClinicalNotePayload, PreparedUpload, ReviewState, TherapeuticConfirmations, TherapeuticPlan, TherapeuticReview, TherapeuticSections, TherapySelection } from './types';

import type { WorkspaceSection, WorkspaceUndo } from './textStructuring';
import type { FinalCollectionsUndo, PlanTextTransfer } from './finalDocument';
import type { IntegrationCollectionSnapshot } from './integration/reports';
import type { Reassessment } from './reassessment';
import { emptyState as emptyIntegration, type IntegrationState, type SourceDoc } from './integration/engine';
import type { ReconReceipt } from './factReconciliation';
import type { HcSectionId } from './history/clinicalHistory';
import type { HcLanguage } from './history/historyDocument';

/**
 * HC-LIBRE-01: the free-text clinical history of the episode (batches, corrections, reconciliation receipts, final text and
 * review). Kept in the episode draft so that changing tab never loses it; «new episode» starts from an empty slot.
 */
export type HcLibreSlot = {
  draft: string; state: IntegrationState; withdrawn: SourceDoc[]; language: HcLanguage | null;
  finalText: string; finalSeed: { version: string; hashes: Record<HcSectionId, string> } | null;
  review: { stale?: boolean; version: string; hash: string; hashes: Record<HcSectionId, string> } | null;
  receipts: ReconReceipt[];
  /** HC-WITHDRAW-01: ids of the batches in the order they were added, so a restored batch returns to its place. */
  order?: string[];
};
// eslint-disable-next-line react-refresh/only-export-components
export const emptyHcLibreSlot = (): HcLibreSlot => ({ draft: '', state: emptyIntegration(), withdrawn: [], language: null, finalText: '', finalSeed: null, review: null, receipts: [], order: [] });

export type NoteTab = 'text'|'history'|'exam'|'mcdt'|'problems'|'diagnostic'|'plan'|'discharge'|'export';
export type McdtCard = {
  id:string;kind:string;name:string;official:string;ai:string;state:ReviewState;
  provenance:string;prepared?:PreparedUpload;sourceFile?:File;privacyChecked:boolean;burnedChecked:boolean;
  sourceReference:string;findings?:string;impression?:string;
};
export type OcrOriginal = { document: string; name: string; page: number; image: Blob };
/** Work 07/12 (d8bbf696): text the clinician appended, kept verbatim across a history change and awaiting its own review. */
export type HcReportAddendum = {
  text: string; fromVersion: string; changes: string[];
  /** Work 07/12 (70721ee4): the review holds only for the exact report text and history version/hash it was given for. */
  reviewed?: { report: string; version: string; hash: string } | null;
};
export type Draft = {
  noteNumericEntries?:Record<string,ClinicalDecimal>;
  planFactReceipts:PlanFactReceipt[];planFactSourceRevision:number;
  adultPlanCondition:string; adultPlanDrafts:Record<string,EpisodePlanSlot>;
  adultPlanRevision:number; adultPlanReview:EpisodePlanReview|null;
  adultPlanDocuments:EpisodePlanDocuments|null;
  encounter: string; tab: NoteTab; language:ClinicalNotePayload['language']|null; outputLanguage:ClinicalNotePayload['language']|'ui'; age: string; ageUnit: 'years'|'months'; sex: ClinicalNotePayload['encounter']['sex'];
  /** Where the note took its age from: its own text or the request confirmed in FAST. Absent for an age typed by hand. */
  ageFromText?: 'text'|'fast'|null;
  /** F4: quote and source of an age/sex completed from explicit text; dropped when the value is edited by hand. */
  demographicsProvenance: NonNullable<ClinicalNotePayload['encounter']['demographics_provenance']>|null;
  origin: string; chief: string; hpi: string; pmh: string; meds: string; allergies: string;
  exam: string; problems: string; plan: string;
  discharge: {report:string;instructions:string;treatment:string;followUp:string;warningSigns:string};
  vitalDraft: {time:string;bp:string;hr:string;rr:string;spo2:string;oxygen:string;temp:string;gcs:string};
  vitalSets: ClinicalNotePayload['exam']['vitals']; timeline: ClinicalNotePayload['timeline'];
  reports: ClinicalNotePayload['complementary_tests']; assessment: ClinicalAssessment|null;
  assessmentLanguage: ClinicalNotePayload['language']|null;
  diagnosticAlerts: {severity:string;code:string;message:string}[];
  medicationGate: {status:string;actionable:boolean;message:string}|null; diagnosticStale:boolean;
  mcdt: McdtCard[]; privacyAck:boolean; clinicianReviewed:boolean;
  draftKind:string; draftName:string; draftOfficial:string; draftAi:string; uploadName:string;
  therapySelection: TherapySelection; therapyWeight: string; therapyAllergiesReviewed: boolean;
  therapeuticPlan: TherapeuticPlan|null; therapeuticReview: TherapeuticReview|null;
  therapyGeneratedContext: string|null; therapyGeneratedFromQuery: boolean; therapyValidatedSnapshot: string|null;
  therapyOriginalSections: TherapeuticSections|null; therapyOriginalMetadata: string|null;
  therapyConfirmations: TherapeuticConfirmations; therapyEditing: boolean; therapyIncludePrevious: boolean;
  // Free-text workspace: original text, the text it was structured from, the proposal and the reviewed copy.
  reassessments: Reassessment[];
  workspaceText: string; workspaceSource: string|null; workspaceSections: WorkspaceSection[]|null;
  // Null for an independently written final. Corrections retain the generated source until the final is cleared.
  workspaceFinalOrigin: { generatedFrom: string; reviewedAgainst?: string } | null;
  workspaceFinal: string; workspaceFinalEdited: boolean; workspaceUndo: WorkspaceUndo|null;
  workspacePlanTransfer: PlanTextTransfer|null;
  workspaceCollectionsUndo: FinalCollectionsUndo|null;
  // Local, in-memory integration of several documents: sources, the clinician's corrections and acknowledgements.
  integration: IntegrationState;
  integratedCollectionSnapshot: IntegrationCollectionSnapshot;
  integratedTransferUndo: { fields: WorkspaceUndo['fields']; before: IntegrationCollectionSnapshot; applied: IntegrationCollectionSnapshot } | null;
  hcLibre: HcLibreSlot;
  // Work 07/12: the history version a discharge report was taken from (null for a report written by hand).
  hcReport: { version: string; hash: string; text: string; addendum?: HcReportAddendum | null } | null;
  ocrOriginals: Record<string, OcrOriginal>;
  /** C47 FID06-v2 · B1: OCR reading still under review (pages not yet applied, their images and reviews). */
  ocrSession: OcrSession | null;
};
let sequence = 0;
function emptyDraft(): Draft {
  return {
    planFactReceipts:[],planFactSourceRevision:0,adultPlanCondition:'',adultPlanDrafts:{},adultPlanRevision:0,adultPlanReview:null,adultPlanDocuments:null,
    encounter: globalThis.crypto.randomUUID?.() ?? `enc-${Date.now()}-${++sequence}`,
    tab:'text',language:null,outputLanguage:'ui',age:'',ageUnit:'years',sex:'unknown',demographicsProvenance:null,origin:'',chief:'',hpi:'',pmh:'',meds:'',allergies:'',exam:'',problems:'',plan:'',
    discharge:{report:'',instructions:'',treatment:'',followUp:'',warningSigns:''},
    vitalDraft:{time:'',bp:'',hr:'',rr:'',spo2:'',oxygen:'',temp:'',gcs:''},vitalSets:[],timeline:[],
    reports:{laboratory:[],blood_gas:[],ecg:[],imaging:[],microbiology:[],other:[]},assessment:null,
    assessmentLanguage:null,diagnosticAlerts:[],medicationGate:null,diagnosticStale:true,
    mcdt:[],privacyAck:false,clinicianReviewed:false,draftKind:'Outro',draftName:'',draftOfficial:'',draftAi:'',uploadName:'',
    therapySelection:{label:'',module_id:null,selection:'manual'},therapyWeight:'',therapyAllergiesReviewed:false,
    therapeuticPlan:null,therapeuticReview:null,therapyGeneratedContext:null,therapyGeneratedFromQuery:false,therapyValidatedSnapshot:null,
    therapyOriginalSections:null,therapyOriginalMetadata:null,
    therapyConfirmations:{individualized:false,medication_safety_reviewed:false},therapyEditing:false,therapyIncludePrevious:false,
    reassessments:[],
    workspaceText:'',workspaceSource:null,workspaceSections:null,workspaceFinal:'',workspaceFinalOrigin:null,workspaceFinalEdited:false,workspaceUndo:null,workspacePlanTransfer:null,workspaceCollectionsUndo:null,
    integration:emptyIntegration(),hcLibre:emptyHcLibreSlot(),hcReport:null,integratedCollectionSnapshot:{},integratedTransferUndo:null,ocrOriginals:{},ocrSession:null,
  };
}
function hasContent(draft: Draft) {
  return [draft.age,draft.origin,draft.chief,draft.hpi,draft.pmh,draft.meds,draft.allergies,draft.exam,
    draft.problems,draft.plan,...Object.values(draft.discharge),draft.draftName,draft.draftOfficial,draft.draftAi,draft.workspaceText,draft.workspaceFinal,...Object.values(draft.vitalDraft)]
    .some(Boolean) || draft.sex!=='unknown' || draft.vitalSets.length>0 || draft.mcdt.length>0 || draft.assessment!==null ||
    draft.timeline.length>0 || Object.values(draft.reports).some(items=>items.length>0) ||
    draft.therapySelection.label.trim()!=='' || draft.therapyWeight!=='' || draft.therapeuticPlan!==null || draft.reassessments.length>0 ||
    draft.integration.docs.length>0 || draft.integration.manual.length>0 || !!draft.adultPlanReview || Object.keys(draft.adultPlanDrafts).length>0 || draft.hcLibre.state.docs.length>0 || draft.hcLibre.draft.trim()!=='';
}
/** The age that came from a text is withdrawn with it: it waits for a new confirmation. */
const withoutTextAge = (draft:Draft):Draft => {
  const noteNumericEntries={...draft.noteNumericEntries};delete noteNumericEntries.age;
  return {...draft,noteNumericEntries,age:'',ageFromText:null,demographicsProvenance:draft.demographicsProvenance&&{...draft.demographicsProvenance,age:null}};
};
type ConfirmedField = 'weight'|'age';
/** Every value of the plan that came from a confirmation of what the text says; one typed by hand is not among them. */
const confirmedValues = (draft:Draft,field:ConfirmedField) => [...[...draft.planFactReceipts,...draft.hcLibre.receipts].filter(receipt=>receipt.field===field).map(receipt=>receipt.value),
  ...(field==='age'&&draft.ageFromText?[draft.age]:[])].map(parseDecimal).filter(value=>value!==null);
const cameFrom = (confirmed:number[],value:unknown) => {const read=typeof value==='string'?parseDecimal(value):null;return read!==null&&confirmed.includes(read);};
type Session = { draft:Draft; setDraft:Dispatch<SetStateAction<Draft>>; reset:()=>void; hasContent:boolean };
const DraftContext = createContext<Session|null>(null);

function treatmentSources(state:IntegrationState){
  // The pasted text is already tracked as workspaceText. Its delayed automatic
  // structuring must not invalidate a review merely because the note is reopened.
  return JSON.stringify({docs:state.docs.filter(d=>d.id!=='paste'),pasteScope:state.docs.find(d=>d.id==='paste')?.scope??'current',
    manual:state.manual,overrides:state.overrides,excludedPaste:state.excludedPaste,episodeDate:state.episodeDate});
}

// A single episode stays only in this mounted application tree. No browser storage,
// global patient store or server persistence is used; closing the page destroys it.
export function ClinicalNoteDraftProvider({children}:{children:ReactNode}) {
  const {i18n}=useTranslation();
  const numericLanguage=i18n.resolvedLanguage??'es';
  const previousNumericLanguage=useRef(numericLanguage);
  const [draft,storeDraft] = useState(emptyDraft);
  useEffect(()=>{
    if(previousNumericLanguage.current===numericLanguage)return;
    previousNumericLanguage.current=numericLanguage;
    storeDraft(current=>{
      const receipts=[...current.planFactReceipts,...current.hcLibre.receipts];
      // The confirmation of a weight or an age read from the text is withdrawn too: it was given to a sentence shown in the previous language.
      const withdrawn=(receipt:{field:string;numericChoices?:object})=>receipt.field==='weight'||receipt.field==='age'||Object.keys(receipt.numericChoices??{}).length>0;
      const numericReceipts=receipts.some(withdrawn)||Boolean(current.ageFromText),confirmed={weight:confirmedValues(current,'weight'),age:confirmedValues(current,'age')};
      const numericSlots=Object.entries(current.adultPlanDrafts).filter(([,slot])=>slot.context.numericEntries&&typeof slot.context.numericEntries==='object'&&Object.keys(slot.context.numericEntries).length>0).map(([id])=>id);
      const storedVitals=current.vitalSets.some(row=>Object.keys(row.numeric_provenance??{}).length>0);
      const hasNoteIntent=Object.keys(current.noteNumericEntries??{}).length>0||storedVitals;
      if(!numericReceipts&&!numericSlots.length&&!hasNoteIntent)return current;
      const slots=Object.fromEntries(Object.entries(current.adultPlanDrafts).map(([id,slot])=>{
        if(!numericReceipts&&!hasNoteIntent&&!numericSlots.includes(id))return [id,slot];
        const context={...slot.context},entries=context.numericEntries;
        if(entries&&typeof entries==='object')for(const [key,value]of Object.entries(entries))context[key]=value?.origin&&(value.origin.kind==='explicit_choice'||value.origin.kind==='validated_text')&&typeof value.origin.raw==='string'?value.origin.raw:'';
        if(entries)context.numericEntries={};
        // What was typed by hand in the plan stays; only what came from the withdrawn confirmation goes.
        for(const field of ['weight','age'] as const)if(cameFrom(confirmed[field],slot.context[field]))context[field]='';
        return [id,{...slot,context,review:null,version:slot.version+1}];
      }));
      const noteEntries=current.noteNumericEntries??{};
      const restored:Partial<Draft>={};const vitalDraft={...current.vitalDraft};
      for(const [key,value] of Object.entries(noteEntries)){
        const raw=value?.origin&&(value.origin.kind==='explicit_choice'||value.origin.kind==='validated_text')?value.origin.raw:'';
        if(key==='age'||key==='therapyWeight')restored[key]=raw;
        if(key.startsWith('vital.')){const field=key.slice(6) as keyof Draft['vitalDraft'];if(field in vitalDraft)vitalDraft[field]=raw;}
      }
      const vitalSets=current.vitalSets.map(row=>{
        if(!Object.keys(row.numeric_provenance??{}).length)return row;
        const next={...row,numeric_review_pending:true};
        for(const field of Object.keys(row.numeric_provenance??{}))if(field in next)(next as Record<string,unknown>)[field]=null;
        return next;
      });
      const next={...current,...restored,noteNumericEntries:{},vitalDraft,vitalSets,clinicianReviewed:false,therapeuticReview:null,adultPlanDrafts:slots,adultPlanRevision:current.adultPlanRevision+1,
        adultPlanReview:current.adultPlanReview?{...current.adultPlanReview,stale:true}:null,
        planFactReceipts:current.planFactReceipts.filter(receipt=>!withdrawn(receipt)),
        hcLibre:{...current.hcLibre,receipts:current.hcLibre.receipts.filter(receipt=>!withdrawn(receipt)),review:current.hcLibre.review?{...current.hcLibre.review,stale:true}:null}};
      return synchronizeEpisodePlanDocuments(current,current.ageFromText?withoutTextAge(next):next);
    });
  },[numericLanguage]);
  const setDraft:Dispatch<SetStateAction<Draft>>=useCallback(action=>storeDraft(current=>{
    let next=typeof action==='function'?action(current):action;
    if(next.encounter!==current.encounter)return next;
    // Every actual edit invalidates, including A -> B -> A. Reviews never revive by matching text.
    const relevant: (keyof Draft)[]=['noteNumericEntries','age','ageUnit','sex','therapyWeight','allergies','meds','chief','hpi','pmh','exam','problems','plan','therapeuticPlan','workspaceText','workspaceFinal','vitalDraft','vitalSets','reports','mcdt','hcLibre'];
    const sourceChanged=next.integration!==current.integration&&treatmentSources(next.integration)!==treatmentSources(current.integration);
    const textEdited=sourceChanged||next.workspaceText!==current.workspaceText;
    if(textEdited)next={...next,demographicsProvenance:null};
    // The same mark after the age changed, or after its text did, no longer describes the age.
    const sameAge=next.age===current.age&&next.ageUnit===current.ageUnit,sameMark=next.ageFromText===current.ageFromText;
    if(!sameAge&&sameMark)next={...next,ageFromText:null};
    else if(textEdited&&sameMark&&next.ageFromText==='text')next=withoutTextAge(next);
    const textAges=confirmedValues(next.ageFromText?{...current,ageFromText:null}:current,'age');
    const typedAge=(key:string,value:unknown)=>key==='age'&&textEdited&&sameAge&&!cameFrom(textAges,value);
    const reportChanged=next.discharge.report!==current.discharge.report;
    const sourceEdited=sourceChanged||reportChanged||relevant.some(key=>next[key]!==current[key]);
    if(!sourceEdited&&next.planFactReceipts===current.planFactReceipts)return synchronizeEpisodePlanDocuments(current,next);
    const slots=Object.fromEntries(Object.entries(next.adultPlanDrafts).map(([id,slot])=>[id,{...slot,review:null,version:slot.version+1,context:Object.fromEntries(Object.entries(slot.context).map(([key,value])=>[key,key==='numericEntries'?{}:['weight','age','sbp','dbp','spo2','glucose','glucoseUnit','crcl','egfr','onsetMinutes','nihss','allergy','recentAnticoagulant','priorIVTHours','priorDose','resuscitationWeight','nitrateHemodynamics',
      // Work 7667246111: an explicit allergy reconciliation belongs to the source revision it was made on.
      // allergyTextSeen is deliberately kept: allergens already seen in the episode stay remembered.
      'allergyTextResolution'].includes(key)&&!typedAge(key,value)?'':typeof value==='boolean'?false:value]))}]));
    next={...next,planFactReceipts:sourceEdited?[]:next.planFactReceipts,planFactSourceRevision:current.planFactSourceRevision+(sourceEdited?1:0),adultPlanRevision:current.adultPlanRevision+1,adultPlanDrafts:slots,adultPlanReview:next.adultPlanReview?{...next.adultPlanReview,stale:true}:null};
    return synchronizeEpisodePlanDocuments(current,next);
  }),[]);
  const dirty = hasContent(draft);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event:BeforeUnloadEvent) => {event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);
  return <DraftContext.Provider value={{draft,setDraft,reset:()=>setDraft(emptyDraft()),hasContent:dirty}}>{children}</DraftContext.Provider>;
}

// Standalone page renderers get the same isolation. In App the provider lives above
// the routes, while an explicit new episode remounts the form and its request refs.
export function ClinicalNoteDraftScope({children}:{children:ReactNode}) {
  const session = useContext(DraftContext);
  if (!session) return <ClinicalNoteDraftProvider><ClinicalNoteDraftScope>{children}</ClinicalNoteDraftScope></ClinicalNoteDraftProvider>;
  return <Fragment key={session.draft.encounter}>{children}</Fragment>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFinalSourceChanged(): boolean {
  const { draft } = useClinicalNoteDraft();
  const origin = draft.workspaceFinalOrigin;
  return Boolean(origin && draft.workspaceFinal.trim() && (origin.reviewedAgainst ?? origin.generatedFrom) !== draft.workspaceText);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useClinicalNoteDraft() {
  const session = useContext(DraftContext);
  if (!session) throw new Error('Clinical note draft requires its episode provider');
  return session;
}

/** Weight the physician already wrote in the current episode (null outside an episode or if invalid). Read-only: other tools never write into the episode. */
// eslint-disable-next-line react-refresh/only-export-components
export function useEpisodeWeight():NumericEntry|null {
  const session = useContext(DraftContext);
  const text = session?.draft.therapyWeight ?? '';
  const saved=session?.draft.noteNumericEntries?.therapyWeight;
  const value=saved&&numericText(saved)===text?saved:text;
  return parsePatientWeight(value)!==null?value:null;
}

/** Age (whole months) the physician already wrote in the current episode; null if absent or implausible. Read-only. */
// eslint-disable-next-line react-refresh/only-export-components
export function useEpisodeAgeMonths():string|null {
  const session = useContext(DraftContext);
  const raw = session?.draft.age ?? '';
  const saved=session?.draft.noteNumericEntries?.age;
  const value=clinicalNumber(saved&&numericText(saved)===raw?saved:raw,{unit:session?.draft.ageUnit??'years',minimum:'0'});if(value===null)return null;
  const months = Math.round(value * (session?.draft.ageUnit==='months' ? 1 : 12));
  return Number.isFinite(months) && months>=0 && months<=1440 ? String(months) : null;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNoteDraftField<K extends keyof Draft>(key:K):[Draft[K],Dispatch<SetStateAction<Draft[K]>>] {
  const {draft,setDraft} = useClinicalNoteDraft();
  const encounter = draft.encounter;
  const active = useRef(true);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const update = useCallback<Dispatch<SetStateAction<Draft[K]>>>(action => {
    if (!active.current) return;
    setDraft(current => {
      if (current.encounter!==encounter) return current;
      const value = typeof action==='function' ? (action as (previous:Draft[K])=>Draft[K])(current[key]) : action;
      return {...current,[key]:value};
    });
  },[encounter,key,setDraft]);
  return [draft[key],update];
}

/**
 * Same as useNoteDraftField inside an episode; a standalone render (tests, isolated tools) keeps the value locally.
 * Never touches browser storage or the network.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useOptionalNoteDraftField<K extends keyof Draft>(key:K, fallback:()=>Draft[K]):[Draft[K],Dispatch<SetStateAction<Draft[K]>>] {
  const session = useContext(DraftContext);
  const [local,setLocal] = useState<Draft[K]>(fallback);
  const encounter = session?.draft.encounter;
  const setDraft = session?.setDraft;
  const update = useCallback<Dispatch<SetStateAction<Draft[K]>>>(action => {
    if (!setDraft) { setLocal(action); return; }
    setDraft(current => {
      if (current.encounter!==encounter) return current;
      const value = typeof action==='function' ? (action as (previous:Draft[K])=>Draft[K])(current[key]) : action;
      return {...current,[key]:value};
    });
  },[encounter,key,setDraft]);
  return session ? [session.draft[key],update] : [local,update];
}
