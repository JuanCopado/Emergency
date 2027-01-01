import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {clinicalNumber,numericText,numericTransport,type NumericEntry} from '../lib/clinicalNumber';
import {structuredAllergies} from '../clinical-note/allergyStatus';
import {parsePatientWeight} from '../lib/patientWeight';
import {createCandidateExportBridge} from '../treatment-plans/candidatePlanExport';
import {episodePlanDocumentsCurrent} from '../treatment-plans/episodePlanDocuments';
import {useGuideExpiry} from '../treatment-plans/guideValidity';
import {EpisodePlanExportNotice,EpisodePlanInNote,EpisodePlanDocumentsStatus} from '../treatment-plans/EpisodePlanConnection';
import QuickPlan from './QuickPlan';
import { LANGUAGES } from '../i18n';
import documentCopy from '../../../clinical/qa/document-labels.json';
import { documentLanguage } from '../clinical-note/documentLanguage';
import { useClinicalUi } from '../i18n/useClinicalUi';
import ModalityEntry from '../clinical-note/ModalityEntry';
import { r51PrototypeEnabled } from '../clinical-note/r51Prototype';
import { hasLocalIdentifierLabel } from '../clinical-note/privacy';
import { displayValue } from '../lib/displayDecimal';
import { useFormat } from '../lib/useFormat';
import MedicationReviewCard from '../clinical-note/MedicationReviewCard';
import TherapeuticPlanPanel from '../clinical-note/TherapeuticPlanPanel';
import GuidelineLifecycle from '../clinical-note/GuidelineLifecycle';
import { ReassessmentPanel } from '../clinical-note/ReassessmentPanel';
import { reassessmentLabels, useReassessmentCopy } from '../clinical-note/reassessmentCopy';
import { formatReassessmentLine } from '../clinical-note/reassessment';
import { clearCaseHandoff, clearCalculations, forgetCalculation, peekCaseHandoff, recallCalculations } from '../lib/caseMemory';
import { fastCalculationLine, fastFlowParameters } from '../clinical-note/fastCalculationFacts';
import FastCalculationsPanel from '../clinical-note/FastCalculationsPanel';
import { EMPTY_FLOW_PREP, flowPrepCheck, type FlowDiagnosisStatus, type FlowPrep, type FlowResult, type InfusionPatch, mergeInfusionPatch } from '../clinical-note/TherapeuticFlowPanel';
import type { TherapyPreview } from '../clinical-note/TherapeuticPlanPanel';
import TestsCalculationPanel, { type TestsCalcState } from '../clinical-note/TestsCalculationPanel';
import { testsFlowParameters } from '../clinical-note/testsFlowFacts';
import { applyFlowProposal, applyReviewedTestNote, flowRequestSnapshot, isCurrentFlowResponse, noteRequestSnapshot } from '../clinical-note/therapeuticFlow';
import FreeTextWorkspace from '../clinical-note/FreeTextWorkspace';
import FinalTextExportNotice from '../clinical-note/FinalTextExportNotice';
import FinalPlanTransferPanel from '../clinical-note/FinalPlanTransferPanel';
import { appendProposalCollections, createPlanTransfer, FINAL_EVOLUTION_SOURCE, getFinalPlanText, PROPOSAL_EVOLUTION_SOURCE, planTransferMatches, readFinalDocumentFields, rewriteFinalDocumentFields, snapshotFinalCollections, undoFinalDocumentFields, undoPlanTransfer, type FinalDocumentCollections, type PlanTransferState } from '../clinical-note/finalDocument';
import IntegrationPanel from '../clinical-note/IntegrationPanel';
import { useIntegrationCopy } from '../clinical-note/integrationCopy';
import ClinicalHistoryWorkspace from '../clinical-note/history/ClinicalHistoryWorkspace';
import EpisodeHistoryProjection, { useEpisodeHistory } from '../clinical-note/history/EpisodeHistoryProjection';
import { reviewHash } from '../clinical-note/history/contract';
import { addedLines, addendumConflicts, reviewedLineIndices } from '../clinical-note/history/addendumReview';
import { HC_SECTIONS } from '../clinical-note/history/clinicalHistory';
import { TEXT_WORKSPACE_COPY, useTextWorkspaceCopy } from '../clinical-note/textWorkspaceCopy';
import { NOTE_FIELDS, planApplication, planFinalUndo, snapshotWorkspaceFields, type FinalNoteField, type FinalNoteValues, type NoteField, type WorkspaceSection } from '../clinical-note/textStructuring';
import { useTherapyCopy } from '../clinical-note/therapyCopy';
import { buildDischargeReportDraft } from '../clinical-note/dischargeDraft';
import DischargeTemplates, { PLACEHOLDER, type InsertedLine } from '../clinical-note/DischargeTemplates';
import { hasTherapeuticReceipt, THERAPEUTIC_SECTION_KEYS, therapyContextSnapshot, therapyReviewSnapshot, therapySourceSnapshot } from '../clinical-note/therapeuticReview';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { connectionErrorMessage, effectiveCategoryLabel, excludedContainer, kindSourceMessage, mediaPrivacyMessages, mediaQualityMessages, reviewMessage, uploadError } from '../clinical-note/imageReview';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ClinicalNoteDraftScope, useClinicalNoteDraft, useFinalSourceChanged, useNoteDraftField, type NoteTab, type McdtCard } from '../clinical-note/draft';
import { useTranslation } from 'react-i18next';
import {
  acceptClinicalUpload,
  analyzeClinicalNote,
  downloadBlob,
  exportClinicalNote,
  type ExportDocument,
  interpretClinicalUpload,
  preflightClinicalNote,
  attestHistoryReview,
  prepareClinicalUpload,
  getTherapyCatalog,
  generateTherapeuticFlow,
  previewTherapeuticFlow,
  prepareTestCalculation,
  calculateReviewedTest,
  validateTherapeuticPlan,
  ClinicalApiResponseError,
} from '../clinical-note/api';
import { narrativeNumberMessage } from '../clinical-note/narrativeNumberError';
import { demographicsProvenanceFor, type DemographicFill } from '../clinical-note/integration/demographicFill';
import type {
  ClinicalAssessment,
  DiagnosticCandidate,
  ClinicalNotePayload,
  ReportItem,
  TherapeuticConfirmations,
  TherapeuticSections,
  TherapyCatalogEntry,
  TherapyContext,
  FlowDiagnosis,
  FlowFacts,
  ReviewedTestResult,
  ReviewedTestValues,
  TestReportReference,
  TestCalculatorId,
  TherapeuticFlowRequest,
  TherapySelection,
} from '../clinical-note/types';

// Build-time override of the modality entry for non-production experiments. The condition is folded by Vite, so a production build drops it.
const EntryOverride = (!import.meta.env.PROD && import.meta.env.VITE_R51_PROTOTYPE === '1' && import.meta.env.VITE_LAB_LAYER7 === '1')
  ? lazy(() => import('@r51-entry-override')) : null;

function CandidateHeading({ candidate }: { candidate: DiagnosticCandidate }) {
  const ui = useClinicalUi();
  const basis = candidate.score_basis;
  const qualifier = basis?.category_depends_on_unconfirmed
    ? ui('nível dependente de confirmação')
    : ui('inclui menções por confirmar');
  return <>
    <div className="flex items-center gap-2"><strong>{candidate.diagnosis}</strong>
      <span className="chip ms-auto">{candidate.confidence}{candidate.weighted_uncertainty?.length ? ' · ' + qualifier : ''}</span>
    </div>
    {basis && <p className="mt-1 text-sm">{ui('Pontos da regra: {{uncertain}} de menções por confirmar e {{remaining}} dos restantes achados.', {
      uncertain: basis.unconfirmed_points, remaining: basis.remaining_points,
    })}</p>}
  </>;
}

const tabs:[NoteTab,string][]=[
 ['text','Texto livre'],['history','História'],['exam','Exame'],['mcdt','MCDT'],['problems','Problemas'],
 ['diagnostic','Apoio diagnóstico'],['plan','Plano'],['discharge','Alta'],['export','Exportar'],
];
// Stored value stays as-is (it travels with the card); only its display is localised.
const MANUAL_PROVENANCE='entrada manual → revisão médica';
const mcdtKinds=['Analítica','Gasometria','ECG','Rx','TC/RM','Ecografia/POCUS','Microbiologia','Pele/ferida','Outro'];
const kindMap:Record<string,string>={
  'Analítica':'laboratory_report','Gasometria':'blood_gas','ECG':'ecg','Rx':'xray',
  'TC/RM':'ct','Ecografia/POCUS':'pocus','Microbiologia':'microbiology','Pele/ferida':'skin_wound','Outro':'other_image',
};
const sectionForKind:Record<string,keyof ClinicalNotePayload['complementary_tests']>={
  laboratory_report:'laboratory',blood_gas:'blood_gas',ecg:'ecg',xray:'imaging',ct:'imaging',
  pocus:'imaging',microbiology:'microbiology',skin_wound:'imaging',other_image:'other',pdf_document:'other',
};
const emptyAssessment:ClinicalAssessment={
  problem_representation:null,active_problems:[],likely_diagnoses:[],differential_diagnoses:[],
  must_not_miss:[],suggested_tests:[],treatment_suggestions:[],disposition:[],reassessment:[],
  contradictions_to_clarify:[],limitations:[],
};
const emptyReports=():ClinicalNotePayload['complementary_tests']=>({
  laboratory:[],blood_gas:[],ecg:[],imaging:[],microbiology:[],other:[],
});
const lines=(value:string)=>value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
// A line of bare drug/substance names ("enalapril, metformina.") is several entries; any line with a digit, dose or
// free wording stays as written, so no dose or schedule is ever split.
const listLines=(value:string)=>lines(value).flatMap(line=>{
  const bare=line.replace(/[.;]+$/,'');
  const parts=bare.split(/\s*[,;]\s*/).filter(Boolean);
  return parts.length>1&&parts.every(part=>/^[\p{L}][\p{L}\- /+]*$/u.test(part))?parts:[line];
});
// "penicilina (rash)": the substance and the written reaction are separate fields; nothing is inferred.
const allergyEntry=(text:string)=>{
  const match=/^(.+?)\s*\(([^()]+)\)\s*\.?$/.exec(text);
  return match?{substance:match[1]!.trim(),reaction:match[2]!.trim()}:{substance:text,reaction:null};
};


type PreviewRequest = { revision: number; snapshot: string };
// UX-PR220-01: wording of the collapsed classical note tools under the single episode history entry.
const CLASSIC_ENTRY_COPY = {
  es: { title: 'Nota clásica (opcional): documentos, OCR y extracción a los apartados', intro: 'La entrada del episodio es la historia clínica de arriba. Estas herramientas rellenan los apartados de la nota clásica y no modifican esa historia.' },
  pt: { title: 'Nota clássica (opcional): documentos, OCR e extração para as secções', intro: 'A entrada do episódio é a história clínica acima. Estas ferramentas preenchem as secções da nota clássica e não alteram essa história.' },
  en: { title: 'Classical note (optional): documents, OCR and extraction into sections', intro: 'The episode entry is the clinical history above. These tools fill the classical note sections and do not change that history.' },
  zh: { title: '经典病历（可选）：文档、OCR 与分栏提取', intro: '本次就诊的主入口是上方的临床病史。这些工具仅填充经典病历分栏，不会修改上方病史。' },
} as const;

/** Lines of the newer history document that were not in the one the report came from (shown, never applied). */
function historyChanges(before:string,after:string):string[]{
  const old=new Set(before.split('\n').map(line=>line.trim()).filter(Boolean));
  return after.split('\n').map(line=>line.trim()).filter(line=>line&&!old.has(line));
}

export default function ClinicalNote(){
  return <ClinicalNoteDraftScope><ClinicalNoteEditor /></ClinicalNoteDraftScope>;
}

function ClinicalNoteEditor(){
  const draftSession = useClinicalNoteDraft();
  const { t, i18n } = useTranslation();
  const ui = useClinicalUi();
  const f = useFormat();
  const therapyCopy = useTherapyCopy();
  const location = useLocation();
  const [outputLanguage,setOutputLanguage]=useNoteDraftField('outputLanguage');
 // Output language of the note is its own choice; by default it follows the interface language.
 const noteLanguage = outputLanguage!=='ui' ? outputLanguage : documentLanguage(i18n.resolvedLanguage);
 const [tab,setTab]=useNoteDraftField('tab');
 const [advancedTextOpen,setAdvancedTextOpen]=useState(false);
 // UX-PR220-01: classical note tools start collapsed unless this episode already uses them.
 const [classicEntryOpen,setClassicEntryOpen]=useState(()=>draftSession.draft.integration.docs.length>0||draftSession.draft.integration.manual.length>0);
 const classicEntryCopy=CLASSIC_ENTRY_COPY[(i18n.resolvedLanguage??'es').startsWith('pt')?'pt':(i18n.resolvedLanguage??'es').startsWith('en')?'en':(i18n.resolvedLanguage??'es').startsWith('zh')?'zh':'es'];
 const workspaceRoot=useRef<HTMLDivElement>(null);
 const finalReviewRequested=useRef(false);
 const finalPlanReviewRequested=useRef(false);
 const treatmentEntry = useRef<string|null>(null);
 useEffect(()=>{
   if(location.hash!=='#treatment'||treatmentEntry.current===location.key) return;
   treatmentEntry.current=location.key;
   setTab('plan');
 },[location.hash,location.key,setTab]);
 const tabsNav=useRef<HTMLElement>(null);
 // Keep the active tab visible in the horizontally scrollable bar (small screens, deep links).
 useEffect(()=>{const active=tabsNav.current?.querySelector('[aria-current="page"]') as HTMLElement|null;active?.scrollIntoView?.({inline:'center',block:'nearest'});},[tab]);
 // Run after the tab-bar scroll so the requested editor remains in view.
 useEffect(()=>{
   if(tab==='plan'&&finalPlanReviewRequested.current){
     finalPlanReviewRequested.current=false;
     const target=workspaceRoot.current?.querySelector<HTMLElement>('[data-testid="final-plan-undo"]')??workspaceRoot.current?.querySelector<HTMLElement>('[data-testid="final-plan-target"]');
     target?.focus();
   }
   if(tab!=='text'||!finalReviewRequested.current) return;
   finalReviewRequested.current=false;
   const editor=workspaceRoot.current?.querySelector<HTMLTextAreaElement>('[data-testid="free-text-final"]');
   const details=editor?.closest('details');
   if(details) details.open=true;
   editor?.focus();
 },[tab]);
 const [searchParams,setSearchParams]=useSearchParams();
 // Deep link from the home (?tab=mcdt): opens the requested tab once, only for known tabs.
 useEffect(()=>{const wanted=searchParams.get('tab');if(wanted&&tabs.some(([id])=>id===wanted)) setTab(wanted as NoteTab);},[]); // eslint-disable-line react-hooks/exhaustive-deps
 // FAST hand-off (?fast=): only pre-fills the editable request; it never runs the flow or sets a diagnosis.
 useEffect(()=>{
   // Written in FAST: arrives through memory, fills only empty fields; allergens stay marked as unconfirmed and the
   // allergy review stays with the physician. Nothing patient-related is read from, or left in, the address bar.
   const handoff=peekCaseHandoff('note');
   if(handoff){
     changeFlowQuery(handoff.query.slice(0,400));
     if(handoff.age&&!age.trim()){setAgeUnit(handoff.age.unit);setNoteNumber('age',handoff.numericEntries?.age??String(handoff.age.value),handoff.age.unit);setAgeFromText('fast');}
     if(handoff.weightKg!==undefined&&!therapyWeight.trim()) setNoteNumber('therapyWeight',handoff.numericEntries?.weight??String(handoff.weightKg),'kg');
     if(handoff.allergens.length&&!allergies.trim()) setAllergies(handoff.allergens.map((allergen:string)=>`${allergen} [?]`).join('\n'));
     clearCaseHandoff();
   }
   // An old link that still carries case data is neutralised: only the tab is kept.
   if([...searchParams.keys()].some(key=>key!=='tab')){const tab=searchParams.get('tab');setSearchParams(tab?{tab}:{},{replace:true});}
 },[]); // eslint-disable-line react-hooks/exhaustive-deps
 const workspaceCopy=useTextWorkspaceCopy();
 const integrationCopy=useIntegrationCopy();
 const [workspaceText]=useNoteDraftField('workspaceText'); const [workspaceFinal]=useNoteDraftField('workspaceFinal');
 const finalSourceChanged=useFinalSourceChanged();
 const [workspacePlanTransfer,setWorkspacePlanTransfer]=useNoteDraftField('workspacePlanTransfer');
 const [workspaceCollectionsUndo,setWorkspaceCollectionsUndo]=useNoteDraftField('workspaceCollectionsUndo');
 const [,setWorkspaceUndo]=useNoteDraftField('workspaceUndo');
 const [fastCalcs,setFastCalcs]=useState(()=>recallCalculations());
 const previousFastLanguage=useRef(i18n.resolvedLanguage);
 useEffect(()=>{if(previousFastLanguage.current!==i18n.resolvedLanguage){previousFastLanguage.current=i18n.resolvedLanguage;clearCalculations();setFastCalcs([]);dropFlowDose();}},[i18n.resolvedLanguage]);
 const [age,setAge]=useNoteDraftField('age'); const [ageFromText,setAgeFromText]=useNoteDraftField('ageFromText'); const [sex,setSex]=useNoteDraftField('sex');
 const [ageUnit,setAgeUnit]=useNoteDraftField('ageUnit');
 const [demographicsProvenance,setDemographicsProvenance]=useNoteDraftField('demographicsProvenance');
 const [origin,setOrigin]=useNoteDraftField('origin'); const [chief,setChief]=useNoteDraftField('chief'); const [hpi,setHpi]=useNoteDraftField('hpi');
 const [pmh,setPmh]=useNoteDraftField('pmh'); const [meds,setMeds]=useNoteDraftField('meds'); const [allergies,setAllergies]=useNoteDraftField('allergies');
 const [exam,setExam]=useNoteDraftField('exam'); const [problems,setProblems]=useNoteDraftField('problems'); const [plan,setPlan]=useNoteDraftField('plan');
 const [vitalDraft,setVitalDraft]=useNoteDraftField('vitalDraft');
 const [vitalSets,setVitalSets]=useNoteDraftField('vitalSets');
 const [timeline,setTimeline]=useNoteDraftField('timeline');
 const [reassessments]=useNoteDraftField('reassessments');
 const reassessmentCopy=useReassessmentCopy();
 const [reports,setReports]=useNoteDraftField('reports');
 const [assessment,setAssessment]=useNoteDraftField('assessment');
 const [assessmentLanguage,setAssessmentLanguage]=useNoteDraftField('assessmentLanguage');
 const [diagnosticAlerts,setDiagnosticAlerts]=useNoteDraftField('diagnosticAlerts');
 const [medicationGate,setMedicationGate]=useNoteDraftField('medicationGate');
 const [diagnosticStale,setDiagnosticStale]=useNoteDraftField('diagnosticStale');
 const [clinicianReviewed,setClinicianReviewed]=useNoteDraftField('clinicianReviewed');
 const [draftLanguage,setDraftLanguage]=useNoteDraftField('language');
 const [therapySelection,setTherapySelection]=useNoteDraftField('therapySelection');
 const [therapyWeight]=useNoteDraftField('therapyWeight');
 const noteEntries=draftSession.draft.noteNumericEntries??{};
 const noteEntry=(field:string,raw:string,unit:string):NumericEntry=>noteEntries[field]?.unit===unit&&numericText(noteEntries[field]!)===raw?noteEntries[field]!:raw;
 const setNoteNumber=(field:string,value:NumericEntry,unit:string)=>{
   draftSession.setDraft(current=>{
     const entries={...current.noteNumericEntries},entry=numericTransport(value,{unit});
     if(entry)entries[field]=entry;else delete entries[field];
     const raw=numericText(value);
     return field.startsWith('vital.')?{...current,noteNumericEntries:entries,vitalDraft:{...current.vitalDraft,[field.slice(6)]:raw}}:{...current,noteNumericEntries:entries,[field]:raw};
   });touch();
 };
 const ageNumber=clinicalNumber(noteEntry('age',age,ageUnit),{unit:ageUnit,minimum:'0'});
 const vitalUnits:Record<string,string>={hr:'bpm',rr:'breaths/min',spo2:'%',temp:'°C',gcs:''};
 const vitalContract=(field:keyof typeof vitalDraft)=>({unit:vitalUnits[field]??'',...(field==='gcs'?{integer:true,minimum:'3',maximum:'15'}:{})});
 const vitalNumber=(field:keyof typeof vitalDraft)=>clinicalNumber(noteEntry('vital.'+field,vitalDraft[field],vitalUnits[field]??''),vitalContract(field));

 const [therapyAllergiesReviewed,setTherapyAllergiesReviewed]=useNoteDraftField('therapyAllergiesReviewed');
 const [therapeuticPlan,setTherapeuticPlan]=useNoteDraftField('therapeuticPlan');
 const [therapeuticReview,setTherapeuticReview]=useNoteDraftField('therapeuticReview');
 const [therapyGeneratedContext,setTherapyGeneratedContext]=useNoteDraftField('therapyGeneratedContext');
 const [therapyGeneratedFromQuery,setTherapyGeneratedFromQuery]=useNoteDraftField('therapyGeneratedFromQuery');
 const [therapyValidatedSnapshot,setTherapyValidatedSnapshot]=useNoteDraftField('therapyValidatedSnapshot');
 const [therapyOriginalSections,setTherapyOriginalSections]=useNoteDraftField('therapyOriginalSections');
 const [therapyOriginalMetadata,setTherapyOriginalMetadata]=useNoteDraftField('therapyOriginalMetadata');
 const [therapyConfirmations,setTherapyConfirmations]=useNoteDraftField('therapyConfirmations');
 const [therapyEditing,setTherapyEditing]=useNoteDraftField('therapyEditing');
 const [therapyIncludePrevious,setTherapyIncludePrevious]=useNoteDraftField('therapyIncludePrevious');
 const [therapyBusy,setTherapyBusy]=useState<'suggest'|'validate'|null>(null);
 // Transient: the FAST query and the diagnosis status are part of each request, not of the saved draft.
 const [flowQuery,setFlowQuery]=useState('');
 const latestFlowQuery=useRef('');
 function changeFlowQuery(value:string){
   // A dose confirmed for one request is never carried to another.
   if(latestFlowQuery.current!==value.trim()){dropFlowDose();if(ageFromText==='fast')setNoteNumber('age','',ageUnit);}
   latestFlowQuery.current=value.trim();
   setFlowQuery(value);
 }
 function dropFlowDose(){setInfusionInputs(current=>{const next={...current};delete next.dose_mcg_min;return next;});}
 const [flowCoexisting,setFlowCoexisting]=useState('');
 const [flowDiagnosisStatus,setFlowDiagnosisStatus]=useState<FlowDiagnosisStatus>('hypothesis');
 const [flowResult,setFlowResult]=useState<FlowResult|null>(null);
 const latestFlowRequest=useRef<(query:string)=>TherapeuticFlowRequest|null>(()=>null);
 const [flowPrep,setFlowPrep]=useState<FlowPrep>(EMPTY_FLOW_PREP);
 // Structured isoprenaline inputs the physician changed (dose, amount, volume). The service derives every other number.
 const [infusionInputs,setInfusionInputs]=useState<InfusionPatch>({});
 // The server preview is bound to the note snapshot it was requested for; it is kept, marked obsolete, after edits.
 const [therapyPreview,setTherapyPreview]=useState<TherapyPreview|null>(null);
 const previewRequest=useRef<PreviewRequest|null>(null);
 const [previewPending,setPreviewPending]=useState<PreviewRequest|null>(null);
 const [previewFailure,setPreviewFailure]=useState<{revision:number;snapshot:string|null;message:string}|null>(null);
 const latestPreviewSnapshot=useRef<()=>string|null>(()=>null);
 // TESTS → anion-gap state. Transient: a prepared candidate is bound to the note snapshot it came from.
 const [testsSelected,setTestsSelected]=useState<TestReportReference|null>(null);
 const [testsCalculator,setTestsCalculator]=useState<TestCalculatorId>('anion-gap');
 const [testsCandidate,setTestsCandidate]=useState<TestsCalcState|null>(null);
 const [testsResult,setTestsResult]=useState<ReviewedTestResult|null>(null);
 // Only a content edit expires the recorded result. Checking a review box is not an edit.
 const [testsResultFresh,setTestsResultFresh]=useState(false);
 const [testsIssues,setTestsIssues]=useState<string[]>([]);
 const [testsError,setTestsError]=useState<string|null>(null);
 const [testsBusy,setTestsBusy]=useState(false);
 const testsRequestId=useRef(0);
 const latestNoteSnapshot=useRef<()=>string|null>(()=>null);
 const [therapyCatalog,setTherapyCatalog]=useState<TherapyCatalogEntry[]>([]);
 const [therapyCatalogRequested,setTherapyCatalogRequested]=useState(false);
 const [therapyCatalogError,setTherapyCatalogError]=useState(false);
 const [diagnosticBusy,setDiagnosticBusy]=useState(false);
 const noteRevision=useRef(0);
 // An edit to discharge or reassessment supersedes in-flight files, even if reverted.
 const documentRevision=useRef(0);
 const diagnosticRequestId=useRef(0);
 const therapyRequestId=useRef(0);
 const apiRequestId=useRef(0);
 function beginApiRequest(){
   const request=++apiRequestId.current;
   const revision=noteRevision.current, documentVersion=documentRevision.current;
   const owns=()=>active.current&&request===apiRequestId.current;
   setApiBusy(true);
   return {
     current:()=>owns()&&revision===noteRevision.current&&documentVersion===documentRevision.current,
     finish:()=>{if(owns()) setApiBusy(false);},
   };
 }
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{
   if(draftLanguage===noteLanguage) return;
   setDraftLanguage(noteLanguage);
   setTestsResultFresh(false);
   noteRevision.current+=1;
   setDiagnosticBusy(false);
   setClinicianReviewed(false);
   setDiagnosticStale(true);
   therapyRequestId.current+=1;
   setTherapyBusy(null);
   setTherapeuticReview(null);
   setTherapyValidatedSnapshot(null);
   setTherapyConfirmations({individualized:false,medication_safety_reviewed:false});
 },[draftLanguage,noteLanguage,setDraftLanguage,setClinicianReviewed,setDiagnosticStale,setTherapeuticReview,setTherapyValidatedSnapshot,setTherapyConfirmations]);
 useEffect(()=>{
   if(tab!=='plan'||therapyCatalogRequested) return;
   setTherapyCatalogRequested(true);
   void getTherapyCatalog().then(result=>{
     if(!active.current) return;
     if(Array.isArray(result.modules)) setTherapyCatalog(result.modules);
     else setTherapyCatalogError(true);
   }).catch(()=>{if(active.current) setTherapyCatalogError(true);});
 },[tab,therapyCatalogRequested]);
 const [mcdt,setMcdt]=useNoteDraftField('mcdt'); const [privacyAck,setPrivacyAck]=useNoteDraftField('privacyAck');
 const [discharge,setDischarge]=useNoteDraftField('discharge');
 const [hcReport,setHcReport]=useNoteDraftField('hcReport');
 const episodeHistory=useEpisodeHistory();
 const episodeHistoryValue=episodeHistory?.history;
 const historyHash=useMemo(()=>episodeHistoryValue?reviewHash(episodeHistoryValue):null,[episodeHistoryValue]);
 // Work 07/12: a report taken from the history is current only for the reviewed version it came from.
 const hcReportLinked=Boolean(episodeHistory&&hcReport&&discharge.report.trim());
 const hcReportCurrent=hcReportLinked&&episodeHistory?.review==='reviewed'&&hcReport?.version===episodeHistory.history.version&&hcReport?.hash===historyHash;
 // Work 07/12 (2e6fbe9c): no global confirmation; text appended after the history is kept by «Usar como informe», an edit
 // inside the history text keeps export blocked until the clinician redoes the report.
 const hcReportStale:'inserted'|'appended'|'edited'|null=hcReportLinked&&!hcReportCurrent?(discharge.report===hcReport?.text?'inserted':discharge.report.startsWith(hcReport?.text??'\u0000')?'appended':'edited'):null;
 // Work 07/12 (d8bbf696): text appended against an older history and kept by «Usar como informe» may contradict the new
 // facts. It is never altered; it blocks export until the clinician reviews it specifically or removes it from the report.
 const hcReportTail=hcReport&&discharge.report.startsWith(hcReport.text)?discharge.report.slice(hcReport.text.length):null;
 const hcAddendumLines=hcReportCurrent&&hcReport?addedLines(discharge.report,hcReport.text):[];
 // Work 07/12 (70721ee4): the review is bound to the exact report text and history version/hash; any later edit asks again,
 // and the alert always shows the current text, never a stale snapshot.
 const hcAddendumReviewed=Boolean(hcReport?.addendum?.reviewed&&hcReport.addendum.reviewed.report===discharge.report&&hcReport.addendum.reviewed.version===hcReport.version&&hcReport.addendum.reviewed.hash===hcReport.hash);
 const hcAddendumPending=hcReportCurrent&&hcReport?.addendum&&!(hcReportTail!==null&&!hcReportTail.trim())&&!hcAddendumReviewed?{...hcReport.addendum,text:hcAddendumLines.join('\n')}:null;
 // A line the clinician added that states a reconciled-away critical value without labelling it blocks export by itself:
 // the clinician corrects it or labels it as not current. Nothing is corrected automatically.
 const hcAddendumConflicts=hcReportCurrent&&episodeHistory?addendumConflicts(hcAddendumLines,episodeHistory.history.reconciliation,discharge.report,hcReport?.text):[];
 const [draftKind,setDraftKind]=useNoteDraftField('draftKind'); const [draftName,setDraftName]=useNoteDraftField('draftName');
 const [draftOfficial,setDraftOfficial]=useNoteDraftField('draftOfficial'); const [draftAi,setDraftAi]=useNoteDraftField('draftAi');
 const [uploadName,setUploadName]=useNoteDraftField('uploadName'); const [apiBusy,setApiBusy]=useState(false);
 const [apiError,setApiError]=useState('');
 const [reviewFocus,setReviewFocus]=useState<{id:string}|null>(null);
 const reviewElements=useRef(new Map<string,HTMLElement>());
 const errorElement=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   if (!reviewFocus || tab!=='mcdt') return;
   const target=reviewFocus.id==='error' ? errorElement.current : reviewElements.current.get(reviewFocus.id);
   target?.focus();
   // The message can be far above the button that caused it: bring it into view.
   if(typeof target?.scrollIntoView==='function') target.scrollIntoView({block:'center'});
   setReviewFocus(null);
 },[reviewFocus,tab]);
 const encounter=draftSession.draft.encounter;
 const allAccepted=Object.values(reports).flat();
 const therapySourceUnchanged=Boolean(therapeuticPlan&&therapyOriginalMetadata===therapySourceSnapshot(therapeuticPlan));
 // Only exact source strings returned by the service avoid the local free-text
 // heuristic. Edits are scanned normally; the server re-verifies source/token.
 const therapyTextToScreen=therapeuticPlan?THERAPEUTIC_SECTION_KEYS.filter(key=>!therapySourceUnchanged||therapeuticPlan.sections[key]!==therapyOriginalSections?.[key]).map(key=>therapeuticPlan.sections[key]):[];
 const freeText=[origin,chief,hpi,pmh,meds,allergies,exam,problems,plan,...Object.values(discharge),therapySelection.label,workspaceText,workspaceFinal,
   ...timeline.map(item=>item.event),
   ...therapyTextToScreen,
   ...allAccepted.flatMap(x=>[x.official_report||'',x.ai_interpretation||'',x.findings||'',x.impression||'']),
   ...mcdt.flatMap(x=>[x.official,x.ai,x.findings,x.impression])].join('\n');
 const privacyStop=hasLocalIdentifierLabel(freeText);
 const pending=mcdt.filter(x=>x.state==='pending').length;
 const busy=apiBusy||diagnosticBusy||therapyBusy!==null;
 const numericStop=Boolean(age.trim()) && (ageNumber===null || (ageNumber ?? 0)<0);
 const assessmentLanguageChanged=Boolean(assessment&&assessmentLanguage!==noteLanguage);
 const hcReconOpen=episodeHistory?Object.values(episodeHistory.history.reconciliation).filter(field=>field.needsReview).length:0;
 // HC-EXPORT-SERVER (Work retest C1): once the report is the reviewed history with no open reconciliation and no pending or
 // conflicting addendum, the server attests that exact text, the history version/hash and the text appended after it. Any
 // later edit changes the request and needs a new attestation, which is only requested in this same reviewed state.
 const hcAttestKey=hcReportCurrent&&hcReport&&!hcAddendumPending&&hcAddendumConflicts.length===0&&hcReconOpen===0
   ?JSON.stringify({reviewed_text:hcReport.text,version:hcReport.version,hash:hcReport.hash,report:discharge.report}):null;
 // A → B → A still requires a fresh server reply, even for identical report text.
 const hcRequest=useMemo(()=>hcAttestKey?{key:hcAttestKey}:null,[hcAttestKey]);
 const [hcAttestation,setHcAttestation]=useState<{request:{key:string};token:string|null}|null>(null);
 useEffect(()=>{
   if(!hcRequest) return;
   let current=true;
   attestHistoryReview(JSON.parse(hcRequest.key)).then(result=>{
     if(current&&active.current) setHcAttestation({request:hcRequest,token:result.attestation});
   }).catch(()=>{
     if(current&&active.current) setHcAttestation({request:hcRequest,token:null});
   });
   return()=>{current=false;};
 },[hcRequest]);
 const currentAttestation=hcAttestation?.request===hcRequest?hcAttestation:null;
 const hcAttestationToken=currentAttestation?.token??null;
 const baseExportBlocked=hcReconOpen>0||Boolean(hcReportStale)||Boolean(hcAddendumPending)||hcAddendumConflicts.length>0||numericStop||privacyStop||!privacyAck||!clinicianReviewed||pending>0||busy||assessmentLanguageChanged||Boolean(hcAttestKey&&!hcAttestationToken);
 const weightNumber=parsePatientWeight(noteEntry('therapyWeight',therapyWeight,'kg'));
 const therapyWeightInvalid=Boolean(therapyWeight.trim())&&(weightNumber===null||weightNumber<=0);
 const therapyContext:TherapyContext={weight_kg:weightNumber,...(weightNumber!==null?{numeric_provenance:{weight_kg:numericTransport(noteEntry('therapyWeight',therapyWeight,'kg'),{unit:'kg',minimum:'1',maximum:'180'})!}}:{}),allergies_reviewed:therapyAllergiesReviewed};
 const therapyCaseSnapshot=therapeuticPlan&&!numericStop?therapyContextSnapshot(buildNote(),therapySelection,therapyContext,lines(flowCoexisting).map(x=>x.slice(0,200)).slice(0,20)):null;
 const therapyCaseCurrent=therapyCaseSnapshot!==null&&therapyGeneratedContext===therapyCaseSnapshot;
 const therapyReviewValid=Boolean(therapyCaseCurrent&&hasTherapeuticReceipt(therapeuticReview)&&therapyValidatedSnapshot===therapyReviewSnapshot(buildNote()));
 const therapyRequired=Boolean(therapeuticPlan||plan.trim()||assessment?.treatment_suggestions.length);
 const linkedGuideExpired=useGuideExpiry(draftSession.draft.adultPlanReview?.condition);
 const linkedPlanPending=Boolean(draftSession.draft.adultPlanReview)&&(linkedGuideExpired||!episodePlanDocumentsCurrent(draftSession.draft));
 const canPrepareLinkedExport=Boolean(!therapeuticPlan&&episodePlanDocumentsCurrent(draftSession.draft)&&!finalSourceChanged);
 const exportBlocked=baseExportBlocked||linkedPlanPending||(therapyRequired&&!therapyReviewValid&&!canPrepareLinkedExport);
 const linkedExportBridge=useRef(createCandidateExportBridge());
 const linkedRevisionRef=useRef(draftSession.draft.adultPlanRevision);linkedRevisionRef.current=draftSession.draft.adultPlanRevision;
 const linkedReviewRef=useRef(draftSession.draft.adultPlanReview);linkedReviewRef.current=draftSession.draft.adultPlanReview;
 const canSuggestTherapy=Boolean(age.trim()&&!numericStop&&!therapyWeightInvalid&&!privacyStop&&privacyAck&&!busy);
 const canValidateTherapy=Boolean(therapeuticPlan&&privacyAck&&therapyCaseCurrent&&!privacyStop&&!numericStop&&!therapyWeightInvalid&&
   THERAPEUTIC_SECTION_KEYS.every(key=>therapeuticPlan.sections[key].trim())&&
   therapyConfirmations.individualized&&therapyConfirmations.medication_safety_reviewed&&!busy);
 const noteLanguageKey=noteLanguage==='es-ES'?'es':noteLanguage==='pt-PT'?'pt':noteLanguage;
 const finalPlanSource=getFinalPlanText(workspaceFinal,workspaceCopy.labels,TEXT_WORKSPACE_COPY[noteLanguageKey].labels);
 const finalPlanText=finalPlanSource.text;
 const finalPlanTransferred=planTransferMatches(workspacePlanTransfer,therapeuticPlan,finalPlanText);
 const structuredPlanTransferState:PlanTransferState=!therapeuticPlan||!finalPlanText?'none':!finalPlanTransferred?'pending':therapyReviewValid?'reviewed':'review_required';
 const noteFields:Record<NoteField,string>={chief,hpi,pmh,meds,allergies,exam,problems,plan};
 const workspaceCollections=readFinalDocumentFields({reports,timeline});
 const finalCurrent:FinalNoteValues={...noteFields,...workspaceCollections,
   plan:therapeuticPlan?(finalPlanTransferred?finalPlanSource.plan:''):plan,
   evolution:finalPlanTransferred?finalPlanSource.evolution.join('\n'):workspaceCollections.evolution};
 function reviewFinalText(){finalReviewRequested.current=true;setAdvancedTextOpen(true);setTab('text');}
 function reviewStructuredPlan(){finalPlanReviewRequested.current=true;setTab('plan');}

 function clearTherapyReview(){
   therapyRequestId.current+=1;
   setTherapyBusy(null);
   setTherapeuticReview(null);
   setTherapyValidatedSnapshot(null);
   setTherapyConfirmations({individualized:false,medication_safety_reviewed:false});
 }
 function revokeTherapyAuthorization(){
   if(!therapeuticPlan) return;
   clearTherapyReview();
   setTherapyGeneratedContext(null);
   setClinicianReviewed(false);
 }

 // F4: fills only fields that are still empty, with the literal quote kept as provenance; never overwrites.
 function applyDemographics(fill:DemographicFill){
   const next={age:demographicsProvenance?.age??null,sex:demographicsProvenance?.sex??null};
   if(fill.age&&!age.trim()){setAgeUnit('years');setAge(String(fill.age.value));setAgeFromText('text');next.age=fill.age;}
   if(fill.sex&&(sex==='unknown'||!sex)){setSex(fill.sex.value);next.sex=fill.sex;}
   if(next.age!==(demographicsProvenance?.age??null)||next.sex!==(demographicsProvenance?.sex??null)){setDemographicsProvenance(next);touch();}
 }

 function applyWorkspace(next:Record<NoteField,string>,changed:NoteField[],collections?:FinalDocumentCollections){
   const setters:Record<NoteField,(value:string)=>void>={chief:setChief,hpi:setHpi,pmh:setPmh,meds:setMeds,allergies:setAllergies,exam:setExam,problems:setProblems,plan:setPlan};
   const applicable=changed.filter(field=>field!=='plan'||!therapeuticPlan);
   applicable.forEach(field=>setters[field](next[field]));
   if(collections && collections.reports!==reports) setReports(collections.reports);
   if(collections && collections.timeline!==timeline) setTimeline(collections.timeline);
   if(applicable.length||collections) touch();
 }
 function applyProposalWorkspace(sections:WorkspaceSection[]){
   const basic=planApplication(sections.filter(section=>section.field!=='tests'&&section.field!=='evolution'),noteFields);
   const changed=NOTE_FIELDS.filter(field=>basic.next[field]!==noteFields[field]);
   const before={reports,timeline};
   const collections=appendProposalCollections(before,sections);
   if(changed.length||collections.changed.length){
     setWorkspaceUndo({action:'proposal',fields:snapshotWorkspaceFields(noteFields,basic.next,changed)});
     setWorkspaceCollectionsUndo(snapshotFinalCollections(before,collections.next,collections.changed));
     applyWorkspace(basic.next,changed,collections.changed.length?collections.next:undefined);
   }
   return {
     appliedIds:[...basic.appliedIds,...collections.appliedIds],
     alreadyPresentIds:[...basic.alreadyPresentIds,...collections.alreadyPresentIds],
     noTargetIds:basic.noTargetIds,
   };
 }
 function applyFinalWorkspace(next:FinalNoteValues,changed:FinalNoteField[]){
   const basic=changed.filter((field):field is NoteField=>field!=='tests'&&field!=='evolution');
   applyWorkspace(next,basic);
   const collections=rewriteFinalDocumentFields({reports,timeline},next,changed);
   setWorkspaceCollectionsUndo(snapshotFinalCollections({reports,timeline},collections,changed));
   if(changed.includes('tests')) setReports(collections.reports);
   if(changed.includes('evolution')) setTimeline(collections.timeline);
   if(changed.some(field=>field==='tests'||field==='evolution')) touch();
 }
 function undoWorkspace(){
   const snapshot=draftSession.draft.workspaceUndo?.fields;
   if(!snapshot) return {restored:[],preserved:[]};
   const basic=planFinalUndo(snapshot,finalCurrent);
   const restored=basic.restored.filter((field):field is NoteField=>field!=='tests'&&field!=='evolution'&&(field!=='plan'||!therapeuticPlan));
   const preserved:FinalNoteField[]=basic.preserved.filter(field=>field!=='tests'&&field!=='evolution');
   if(therapeuticPlan&&basic.restored.includes('plan')) preserved.push('plan');
   applyWorkspace(basic.next,restored);
   const collections=undoFinalDocumentFields({reports,timeline},workspaceCollectionsUndo??{});
   if(collections.restored.includes('tests')) setReports(collections.next.reports);
   if(collections.restored.includes('evolution')) setTimeline(collections.next.timeline);
   if(collections.restored.length) touch();
   setWorkspaceCollectionsUndo(null);
   return {restored:[...restored,...collections.restored],preserved:[...preserved,...collections.preserved]};
 }
 // Discharge documents are written after the plan: they need a new note review but do not change the clinical case.
 function touchDischarge(){setPrivacyAck(false);documentRevision.current+=1;setClinicianReviewed(false);}
 // Work 07/12 (70721ee4): explicit, clinician-initiated label after a line the clinician added; the statement itself is kept verbatim.
 // Work 07/12 (391f94f7): the label is inserted right after the stale value it resolves (`at`, an offset in the trimmed line),
 // so it cannot be read as a label for another field of the same line. The clinician's words are kept as written.
 // Gemini 07/12 (DUP-07): with `row` (the conflict's position among the non-empty report lines) the label goes on that exact
 // copy; a copy with the same text that is not in conflict is left untouched.
 function labelAddendumLine(line:string,at:number,label:string,row?:number){
   if(!hcReport) return;
   const historyText=hcReport.text;
   setDischarge(current=>{
     const lines=current.report.split('\n');
     // Work 07/12 (retest 2c9eae94): the line is found among the positions addendumConflicts reviewed (ordered diff),
     // never by excluding every string present in the history, so a repeated or moved history line can be labelled.
     const rows:number[]=[];lines.forEach((item,position)=>{if(item.trim())rows.push(position);});
     const reviewed=reviewedLineIndices(current.report,historyText);
     const index=row!==undefined?(reviewed.includes(row)&&lines[rows[row]??-1]?.trim()===line?rows[row]!:-1):reviewed.map(position=>rows[position]??-1).find(position=>position>=0&&lines[position]?.trim()===line)??-1;
     if(index<0) return current;
     const raw=lines[index]??'';
     const offset=raw.indexOf(line)+at;
     lines[index]=`${raw.slice(0,offset)} ${label}${raw.slice(offset)}`;
     return {...current,report:lines.join('\n')};
   });
   touchDischarge();
 }
 // The integrated report only fills an EMPTY professional report: an existing one is never overwritten. Work 07/12: a report
 // taken from the history is replaced by a newer reviewed version; text the clinician APPENDED after it is kept verbatim at the
 // end. A report edited inside the history text, or written by hand, is never overwritten.
 function useIntegratedReport(text:string,source?:{version:string;hash:string}):'added'|'updated'|'updatedKept'|'exists'{
   const appended=source&&hcReport&&discharge.report.trim()&&discharge.report.startsWith(hcReport.text)?discharge.report.slice(hcReport.text.length):null;
   if(discharge.report.trim()&&appended===null) return 'exists';
   if(appended!==null&&hcReport?.version===source?.version&&hcReport?.hash===source?.hash&&hcReport?.text===text) return 'exists';
   setDischarge(current=>({...current,report:text+(appended??'')}));
   // Work 07/12 (d8bbf696): kept text written against the previous history is flagged with the lines that changed since.
   const previous=hcReport;
   const keptAddendum=appended&&appended.trim()&&previous?{
     text:appended.replace(/^\n+/,''),
     fromVersion:previous.addendum?.fromVersion??previous.version,
     changes:[...new Set([...(previous.addendum?.changes??[]),...historyChanges(previous.text,text)])].slice(0,12),
   }:null;
   setHcReport(source?{...source,text,addendum:keptAddendum}:null);
   touchDischarge();
   return appended===null?'added':appended?'updatedKept':'updated';
 }
 function touch(){
   setTestsResultFresh(false);
   setPrivacyAck(false);
   invalidateReview();
 }
 function invalidateReview(){
   noteRevision.current+=1;
   // The previous request is obsolete; allow analysis of the edited note.
   setDiagnosticBusy(false);
   setClinicianReviewed(false);
   setDiagnosticStale(true);
   clearTherapyReview();
 }
 function buildNote(exportAllowed=false):ClinicalNotePayload{
   if(numericStop) throw new Error(ui('{{label}}: introduce un número finito con punto decimal.', {label:ui('Idade')}));
   const baseAssessment:ClinicalAssessment=assessment?{
     ...assessment,
     active_problems:lines(problems).length?lines(problems):assessment.active_problems,
     disposition:therapeuticPlan?[]:assessment.disposition,
     reassessment:therapeuticPlan?[]:assessment.reassessment,
     treatment_suggestions:therapeuticPlan?[]:[
       ...assessment.treatment_suggestions,
       ...(plan.trim()?[{action:plan.trim(),priority:'routine' as const,rationale:'Plano introduzido pelo médico.',source_modules:['clinician-entry']}]:[]),
     ],
   }:{
     ...emptyAssessment,
     active_problems:lines(problems),
     treatment_suggestions:!therapeuticPlan&&plan.trim()?[{action:plan.trim(),priority:'routine',rationale:'Plano introduzido pelo médico.',source_modules:['clinician-entry']}]:[],
   };
   const years=ageNumber;
   return {
     schema_version:'1.0',language:noteLanguage,
     // F2: canonical source identifiers of the current reviewed plan; the server resolves and renders the citations.
     ...(draftSession.draft.adultPlanReview&&!draftSession.draft.adultPlanReview.stale&&draftSession.draft.adultPlanReview.evidenceRefs?.length?{evidence_refs:draftSession.draft.adultPlanReview.evidenceRefs}:{}),
     ...(Object.values(discharge).some(value=>value.trim())?{discharge:{report:discharge.report,instructions:discharge.instructions,treatment:discharge.treatment,follow_up:discharge.followUp,warning_signs:discharge.warningSigns}}:{}),
     encounter:{encounter_id:encounter,age:{years:ageUnit==='years'?years:null,months:ageUnit==='months'?years:null},...(years!==null?{numeric_provenance:{[ageUnit]:numericTransport(noteEntry('age',age,ageUnit),{unit:ageUnit,minimum:'0'})!}}:{}),sex,origin:origin||null,transfer_status:null,functional_status:null,cognitive_status:null,living_context:null,...demographicsProvenanceFor(demographicsProvenance,ageUnit==='years'?years:null,sex)},
     history:{
       chief_complaint:chief||null,present_illness:hpi||null,past_medical_history:lines(pmh),past_surgical_history:[],
       chronic_medications:listLines(meds).map(name=>({name,dose:null,schedule:null,source:'clinician_entry'})),
       medication_discrepancies:[],...structuredAllergies(listLines(allergies),line=>{const {substance,reaction}=allergyEntry(line);return {substance,class:null,reaction,severity:null,confirmed:null};}),
       social_history:null,baseline_status:null,source_reliability:null,
     },
     timeline,
     exam:{
       vitals:vitalSets,general:exam||null,neurologic:null,respiratory:null,cardiovascular:null,
       abdominal:null,skin_wounds:null,extremities:null,other:null,
     },
     complementary_tests:reports,
     assessment:baseAssessment,
     ...(therapeuticPlan?{therapeutic_plan:therapeuticPlan}:{}),
     ...(therapeuticReview?{therapeutic_review:therapeuticReview}:{}),
     // HC-EXPORT-SERVER: the same clinical-history gate the interface applies, for the server to check again before export.
     ...(episodeHistory||hcReport?{history_review:{schema:'hc-review/1',reconciliation_open:hcReconOpen,linked:hcReportLinked,reviewed:Boolean(hcReportCurrent),
       reviewed_text:hcReportLinked&&hcReport?hcReport.text:null,addendum_pending:Boolean(hcAddendumPending),addendum_conflicts:hcAddendumConflicts.length,
       version:hcReportLinked&&hcReport?hcReport.version:null,hash:hcReportLinked&&hcReport?hcReport.hash:null,attestation:hcAttestationToken}}:{}),
     clinician_validation:{
       reviewed:clinicianReviewed,reviewer_role:clinicianReviewed?'treating_clinician':null,
       reviewed_at:clinicianReviewed?new Date().toISOString():null,
       changes_made:clinicianReviewed?'Clinician reviewed current structured note.':null,
     },
     privacy:{
       mode:'clinical_pseudonymized',direct_identifiers_removed:privacyAck,free_text_screened:privacyAck,
       source_metadata_checked:privacyAck,burned_in_identifiers_checked:privacyAck,export_allowed:exportAllowed,privacy_notes:[],
     },
   };
 }

 // Lines are appended to the physician's own text and never repeated; nothing already written is overwritten.
 function insertDischargeLines(lines:InsertedLine[]){
   const key:Record<InsertedLine['field'],'instructions'|'followUp'|'warningSigns'>={instructions:'instructions',follow_up:'followUp',warning_signs:'warningSigns'};
   setDischarge(current=>{
     const next={...current};
     for(const line of lines){const field=key[line.field];if(!next[field].includes(line.text))next[field]=[next[field].trim(),line.text].filter(Boolean).join('\n');}
     return next;
   });
   touchDischarge();
 }
 const patientPlaceholders=[discharge.instructions,discharge.followUp,discharge.warningSigns,discharge.treatment].some(text=>PLACEHOLDER.test(text));
 function changeTherapySelection(selection:TherapySelection){setTherapySelection(selection);touch();}
 function changePrivacy(checked:boolean){
   // A discharge-only edit invalidates document review, not the separate, unchanged plan.
   if(checked){documentRevision.current+=1;setClinicianReviewed(false);}
   else invalidateReview();
   setPrivacyAck(checked);
 }
 function changeTherapySection(key:keyof TherapeuticSections,value:string){
   setTherapeuticPlan(current=>current?{...current,sections:{...current.sections,[key]:value}}:null);
   touch();
 }
 function transferFinalPlan(field:keyof TherapeuticSections){
   // Keep the previous destination recoverable until its explicit selective undo.
   if(!therapeuticPlan||!finalPlanText||finalSourceChanged||busy||workspacePlanTransfer) return;
   const transfer=createPlanTransfer(therapeuticPlan,field,finalPlanText);
   setTherapeuticPlan(transfer.plan);
   setWorkspacePlanTransfer(transfer.receipt);
   setTherapyEditing(true);
   touch();
 }
 function undoFinalPlan():boolean{
   if(!workspacePlanTransfer||busy) return false;
   const result=undoPlanTransfer(workspacePlanTransfer,therapeuticPlan);
   setWorkspacePlanTransfer(null);
   if(result.restored){setTherapeuticPlan(result.plan);setTherapyEditing(true);touch();}
   if(!finalPlanText) tabsNav.current?.querySelector<HTMLButtonElement>('[data-testid="note-tab-plan"]')?.focus();
   return result.restored;
 }
 function changeTherapyConfirmation(key:keyof TherapeuticConfirmations,checked:boolean){
   noteRevision.current+=1;
   therapyRequestId.current+=1;
   setTherapyBusy(null);
   setTherapeuticReview(null);
   setTherapyValidatedSnapshot(null);
   setTherapyConfirmations(current=>({...current,[key]:checked}));
   setClinicianReviewed(false);
 }
 function flowReady(query:string,selection:TherapySelection){
   return Boolean(privacyAck&&!numericStop&&!privacyStop&&!therapyWeightInvalid&&!busy&&(query.trim()||selection.label.trim()));
 }
 // The isoprenaline preparation form appears only for isoprenaline requests; its facts are sent only when complete.
 function prepVisibleFor(query:string){
   return /isoprenal/i.test(query)||flowResult?.response.flow.recognized.drug==='isoprenaline';
 }
 function buildFlowRequest(query:string,selection:TherapySelection=therapySelection,infusion:InfusionPatch=infusionInputs):TherapeuticFlowRequest{
   // A diagnosis is sent only with its catalogue module; a free label alone is not a referenced diagnosis.
   const diagnosis:FlowDiagnosis|undefined=selection.label.trim()&&selection.module_id?{label:selection.label.trim(),module_id:selection.module_id,status:flowDiagnosisStatus,origin:selection.selection==='diagnostic'?'episode':'direct'}:undefined;
   const checkedPrep=flowPrepCheck(flowPrep);
   if(prepVisibleFor(query)&&(checkedPrep.invalid.amount||checkedPrep.invalid.volume))throw new Error(therapyCopy.prepInvalid);
   const prepFacts=prepVisibleFor(query)?checkedPrep.facts:undefined;
   // A reviewed TESTS result of this note goes to the treatment flow as a confirmed, sourced parameter (no retyping).
   const testsParameters=testsFlowParameters(testsResult,Boolean(testsResult&&testsResultFresh));
   // Calculations the physician carried from FAST (values written and shown on screen) travel apart from TESTS results.
   const flowParameters={...(fastFlowParameters(fastCalcs)??{}),...(testsParameters??{})};
   // P1: the physician's explicit status and the entry origin are always sent; the module is resolved by the service.
   const diagnosisOrigin:'direct'|'episode'=selection.selection==='diagnostic'?'episode':'direct';
   // Only what the physician already recorded. An empty allergy list is "reviewed_none" only after the review checkbox.
   const coexistingDiagnoses=lines(flowCoexisting).map(x=>x.slice(0,200)).slice(0,20);
   const recordedFacts:FlowFacts={...(coexistingDiagnoses.length?{coexisting_diagnoses:coexistingDiagnoses}:{}),allergy_status:lines(allergies).length?'documented':therapyAllergiesReviewed?'reviewed_none':'unknown',medication_status:lines(meds).length?'documented':'unknown'};
   // A manual label without a catalogue module travels as the canonical query when no query was typed (no local parser, no guessed ID).
   const manualLabel=!selection.module_id&&selection.label.trim()?selection.label.trim():'';
   const queryText=query.trim()||manualLabel;
   // Structured infusion inputs are sent only in the isoprenaline context, and only the numbers the physician changed.
   const infusionContext=prepVisibleFor(query)||Boolean(therapeuticPlan?.flow?.infusion_proposal)||Boolean(flowResult?.response.flow.infusion_proposal);
   const infusionFacts=infusionContext&&Object.keys(infusion).length?{infusion_proposal:{...infusion}}:undefined;
   return {note:buildNote(),intent:{query:queryText||undefined,diagnosis,diagnosis_status:flowDiagnosisStatus,diagnosis_origin:diagnosisOrigin},context:therapyContext,facts:{...recordedFacts,...(prepFacts??{}),...(infusionFacts??{}),...(Object.keys(flowParameters).length?{parameters:flowParameters}:{})}};
 }
 // Responses are compared with the request as it is now, not with a closure captured when the request was sent.
 latestFlowRequest.current=(query:string)=>{try{return buildFlowRequest(query);}catch{return null;}};
 function flowIsCurrent(result:FlowResult){
   if(result.queryInput!==latestFlowQuery.current) return false;
   const now=latestFlowRequest.current(result.query);
   return Boolean(now&&isCurrentFlowResponse(now,result.snapshot));
 }
 const flowStale=Boolean(flowResult&&!flowIsCurrent(flowResult));
 const flowCanRun=flowReady(flowQuery,therapySelection);
 const flowCanApply=Boolean(flowResult&&!flowStale&&!flowResult.response.blocked&&flowResult.response.plan&&therapyBusy===null);
 // Alerts were computed for one case and one text: any later change makes them need re-evaluation.
 const therapyEdited=Boolean(therapeuticPlan&&THERAPEUTIC_SECTION_KEYS.some(key=>therapeuticPlan.sections[key]!==therapyOriginalSections?.[key]));
 // P2: alerts are stale only when the case/context changed. A free-text edit leaves them as computed for the generated text,
 // and a current manual review of this version is never presented as missing.
 const therapyAlertStaleness=therapeuticPlan&&!therapyCaseCurrent?(therapyGeneratedContext===null?'authorization-revoked':'case-change'):null;
 const regenerateFromFlowQuery=therapyAlertStaleness!==null&&therapyGeneratedFromQuery;
 const therapyAlertsEdited=Boolean(therapeuticPlan&&therapyCaseCurrent&&therapyEdited);
 latestNoteSnapshot.current=()=>{try{return noteRequestSnapshot(buildNote());}catch{return null;}};
 const testsCandidateCurrent=Boolean(testsCandidate&&testsCandidate.snapshot===latestNoteSnapshot.current());
 const testsResultCurrent=Boolean(testsResult&&testsResultFresh);
 // Prepare: the service reads the chosen report of this note; the result is bound to the note snapshot it came from.
 async function prepareTests(report:TestReportReference,calculator:TestCalculatorId=testsCalculator){
   const requestId=++testsRequestId.current;
   setTestsSelected(report);setTestsCandidate(null);setTestsResult(null);setTestsIssues([]);setTestsError(null);
   let note:ClinicalNotePayload;
   try{note=buildNote();}catch(error){setTestsError(error instanceof Error?error.message:therapyCopy.errorValidate);return;}
   const snapshot=noteRequestSnapshot(note);
   const stillCurrent=()=>active.current&&requestId===testsRequestId.current&&latestNoteSnapshot.current()===snapshot;
   setTestsBusy(true);
   try{
     const response=await prepareTestCalculation(note,report,calculator);
     if(!stillCurrent()) return;
     if(response.blocked||!response.candidate){setTestsIssues(response.issues.map(issue=>issue.message));return;}
     setTestsCandidate({report,candidate:response.candidate,snapshot});
   }catch(error){if(stillCurrent())setTestsError(connectionErrorMessage(error,ui)??(error instanceof Error?error.message:therapyCopy.errorValidate));}
   finally{if(requestId===testsRequestId.current)setTestsBusy(false);}
 }
 // Calculate: applied only if the note is still the one the candidate was prepared from. Only complementary_tests may change.
 async function calculateTests(values:ReviewedTestValues|undefined){
   const state=testsCandidate;
   if(!state) return;
   const requestId=++testsRequestId.current;
   let note:ClinicalNotePayload;
   try{note=buildNote();}catch(error){setTestsError(error instanceof Error?error.message:therapyCopy.errorValidate);return;}
   const snapshot=noteRequestSnapshot(note);
   if(snapshot!==state.snapshot){setTestsError(therapyCopy.testsCalcStale);return;}
   const stillCurrent=()=>active.current&&requestId===testsRequestId.current&&latestNoteSnapshot.current()===snapshot;
   setTestsBusy(true);setTestsError(null);setTestsIssues([]);
   try{
     const response=await calculateReviewedTest(note,state.candidate,{confirmed:true,...(values?{values}:{})});
     if(!stillCurrent()) return;
     if(response.blocked){setTestsIssues(response.issues.map(issue=>issue.message));return;}
     // Strict helper: only one derived report appended under `other`, the exact review revocation, everything else unchanged.
     // The server's own revocation of clinician_validation is expected here; no parallel comparison is made.
     const applied=applyReviewedTestNote(note,snapshot,response);
     if(!applied||!response.result){setTestsError(therapyCopy.flowIncompatible);return;}
     setReports(applied.complementary_tests);
     // The new report changes the context: the previous receipt is revoked; the edited treatment is kept.
     touch();
     setTestsResult(response.result);
     setTestsResultFresh(true);
     setTestsCandidate(null);
   }catch(error){if(stillCurrent())setTestsError(connectionErrorMessage(error,ui)??(error instanceof Error?error.message:therapyCopy.errorValidate));}
   finally{if(requestId===testsRequestId.current)setTestsBusy(false);}
 }
 function previewSnapshot(note:ClinicalNotePayload){
   // Include the complete payload and treatment context. Only the timestamp generated on each build is transient.
   const stableNote={...note,clinician_validation:{...note.clinician_validation,reviewed_at:null}};
   return JSON.stringify([therapyCaseSnapshot,noteRequestSnapshot(stableNote)]);
 }
 latestPreviewSnapshot.current=()=>numericStop?null:previewSnapshot(buildNote());
 const currentPreviewSnapshot=therapyPreview||previewPending||previewFailure?latestPreviewSnapshot.current():null;
 const previewCurrent=Boolean(therapyPreview&&therapyPreview.snapshot===currentPreviewSnapshot);
 const previewLoading=Boolean(previewPending&&previewPending.revision===noteRevision.current&&previewPending.snapshot===currentPreviewSnapshot);
 const previewError=previewFailure&&previewFailure.revision===noteRevision.current&&previewFailure.snapshot===currentPreviewSnapshot?previewFailure.message:null;
 // Server preview: the same note-to-sections source as Word/PDF. The client never composes or serialises the text.
 // The note is built without export_allowed; any response for a note that has since changed is discarded.
 async function previewExport(){
   const revision=noteRevision.current;
   let note:ClinicalNotePayload;
   try{note=buildNote();}catch(error){
     previewRequest.current=null;
     setPreviewPending(null);
     setPreviewFailure({revision,snapshot:null,message:error instanceof Error?error.message:therapyCopy.errorValidate});
     return;
   }
   const snapshot=previewSnapshot(note);
   if(previewRequest.current?.revision===revision&&previewRequest.current.snapshot===snapshot) return;
   const request={revision,snapshot};
   previewRequest.current=request;
   setPreviewPending(request);
   setPreviewFailure(null);
   const stillCurrent=()=>active.current&&previewRequest.current===request&&revision===noteRevision.current&&latestPreviewSnapshot.current()===snapshot;
   try{
     const result=await previewTherapeuticFlow(note);
     if(!stillCurrent()) return;
     setTherapyPreview({snapshot,text:result.text,reviewed:result.reviewed,blocked:result.blocked,issues:result.issues.map(issue=>issue.message)});
   }catch(error){
     if(stillCurrent()) setPreviewFailure({revision,snapshot,message:connectionErrorMessage(error,ui)??(error instanceof Error?error.message:therapyCopy.errorValidate)});
   }finally{
     if(active.current&&previewRequest.current===request){previewRequest.current=null;setPreviewPending(null);}
   }
 }
 async function runFlow(query:string,selection:TherapySelection=therapySelection,infusion:InfusionPatch=infusionInputs){
   setTab('plan');
   if(!flowReady(query,selection)) return;
   invalidateReview();
   const revision=noteRevision.current, documentVersion=documentRevision.current;
   const requestId=++therapyRequestId.current;
   const queryInput=latestFlowQuery.current;
   let request:TherapeuticFlowRequest;
   try{request=buildFlowRequest(query,selection,infusion);}catch(error){setApiError(error instanceof Error?error.message:therapyCopy.errorSuggest);return;}
   const snapshot=flowRequestSnapshot(request);
   const isCurrent=()=>active.current&&revision===noteRevision.current&&documentVersion===documentRevision.current&&requestId===therapyRequestId.current&&queryInput===latestFlowQuery.current;
   setApiError('');setTherapyBusy('suggest');
   try{
     const response=await generateTherapeuticFlow(request);
     if(!isCurrent()) return;
     const pending:FlowResult={query,queryInput,response,request,snapshot,selection};
     // Without an existing plan nothing is overwritten: the first complete proposal is shown as the plan at once.
     // With a plan, the proposal waits for an explicit «Usar esta propuesta» and shows its differences first.
     setFlowResult(pending);
     if(!therapeuticPlan&&!response.blocked&&response.plan) applyFlowResult(pending);
   }catch(error){if(isCurrent())setApiError(connectionErrorMessage(error,ui)??narrativeNumberMessage(error,i18n.resolvedLanguage)??(error instanceof Error?error.message:therapyCopy.errorSuggest));}
   finally{if(requestId===therapyRequestId.current)setTherapyBusy(null);}
 }
 function requestTherapy(selection:TherapySelection=therapySelection){return runFlow('',selection);}
 function applyFlowResult(result:FlowResult){
   if(!flowIsCurrent(result)) return;
   // The service returns the normalised note: nothing of the case may differ from what was sent, the age included.
   const applied=applyFlowProposal(result.request,result.snapshot,result.response);
   if(!applied){setApiError(therapyCopy.flowUnavailable);return;}
   const proposed=applied.therapeutic_plan;
   if(!proposed){setApiError(therapyCopy.errorSuggest);return;}
   const requestCoexisting=result.request.facts?.coexisting_diagnoses??[];
   if(therapyContextSnapshot(result.request.note,result.selection,result.request.context,requestCoexisting)!==therapyContextSnapshot(applied,result.selection,result.request.context,requestCoexisting)){
     setApiError(therapyCopy.flowIncompatible);return;
   }
   const includePrior=!therapeuticPlan&&therapyIncludePrevious&&Boolean(plan.trim());
   const next=includePrior?{...proposed,sections:{...proposed.sections,medications:[proposed.sections.medications,plan.trim()].filter(Boolean).join('\n\n')}}:proposed;
   // The generated context is taken from the applied note itself, so the age it carries matches the form.
   const contextSnapshot=therapyContextSnapshot(applied,result.selection,result.request.context,requestCoexisting);
   setTherapyOriginalSections({...proposed.sections});
   setTherapyOriginalMetadata(therapySourceSnapshot(proposed));
   setTherapeuticPlan(next);
   setTherapyGeneratedContext(contextSnapshot);
   setTherapyGeneratedFromQuery(Boolean(result.query.trim()));
   setTherapyEditing(includePrior);
   setTherapeuticReview(null);
   setTherapyValidatedSnapshot(null);
   setTherapyConfirmations({individualized:false,medication_safety_reviewed:false});
   setFlowResult(null);
 }
 async function validateTherapy(){
   if(!canValidateTherapy||!therapeuticPlan) return;
   const revision=noteRevision.current, documentVersion=documentRevision.current;
   const requestId=++therapyRequestId.current;
   const isCurrent=()=>active.current&&revision===noteRevision.current&&documentVersion===documentRevision.current&&requestId===therapyRequestId.current;
   const note=buildNote();
   const snapshot=therapyReviewSnapshot(note);
   setApiError('');setTherapyBusy('validate');
   try{
     const result=await validateTherapeuticPlan(note,therapyConfirmations);
     if(!isCurrent()) return;
     if(result.blocked||!hasTherapeuticReceipt(result.review)){setApiError(result.issues.map(issue=>issue.message).join(' · ')||therapyCopy.errorValidate);return;}
     setTherapeuticReview(result.review);
     setTherapyValidatedSnapshot(snapshot);
     setTherapyEditing(false);
     setClinicianReviewed(true);
   }catch(error){if(isCurrent())setApiError(connectionErrorMessage(error,ui)??(error instanceof Error?error.message:therapyCopy.errorValidate));}
   finally{if(requestId===therapyRequestId.current)setTherapyBusy(null);}
 }
 const draftSpo2=vitalNumber('spo2');
 const spo2OutOfRange=vitalDraft.spo2!==''&&(draftSpo2===null||draftSpo2<0||draftSpo2>100);
 function addVital(){
   if(spo2OutOfRange)return;
   for (const key of ['hr','rr','spo2','temp','gcs'] as const) {
     if (vitalDraft[key]!=='' && vitalNumber(key)===null) {
       setApiError(key==='gcs'?`GCS: ${t('scores.invalidNumber')} (3–15)`:ui('{{label}}: introduce un número finito con punto decimal.', {label:ui(({hr:'FC',rr:'FR',spo2:'SpO₂',temp:'T °C',gcs:'GCS'} as const)[key])}));
       return;
     }
   }
   if(!Object.values(vitalDraft).some(Boolean)) return;
   const item:ClinicalNotePayload['exam']['vitals'][number]={
     time_label:vitalDraft.time||null,bp:vitalDraft.bp||null,hr:vitalNumber('hr'),rr:vitalNumber('rr'),
     spo2:draftSpo2,oxygen:vitalDraft.oxygen||null,temperature_c:vitalNumber('temp'),
     gcs:vitalDraft.gcs===''?null:String(vitalNumber('gcs')),source:'clinician_entry',numeric_provenance:Object.fromEntries(Object.keys(vitalUnits).filter(key=>vitalDraft[key as keyof typeof vitalDraft]&&vitalNumber(key as keyof typeof vitalDraft)!==null).map(key=>[key==='temp'?'temperature_c':key,numericTransport(noteEntry('vital.'+key,vitalDraft[key as keyof typeof vitalDraft],vitalUnits[key]!),{unit:vitalUnits[key]!})!])),
   };
   setVitalSets(v=>[...v,item]);
   setTimeline(v=>[...v,{time_label:item.time_label||'Constantes',event:`Constantes: TA ${item.bp||'—'} · FC ${item.hr??'—'} · FR ${item.rr??'—'} · SpO₂ ${item.spo2??'—'}%`,source:'clinician_entry'}]);
   setVitalDraft({time:'',bp:'',hr:'',rr:'',spo2:'',oxygen:'',temp:'',gcs:''});
   draftSession.setDraft(current=>({...current,noteNumericEntries:Object.fromEntries(Object.entries(current.noteNumericEntries??{}).filter(([key])=>!key.startsWith('vital.')))}));
   touch();
 }
 function removePersisted(card:McdtCard){
   setReports(current=>{
     const next=emptyReports();
     for(const key of Object.keys(current) as (keyof typeof current)[]){
       next[key]=current[key].filter(r=>r.source_reference!==card.sourceReference);
     }
     return next;
   });
 }
 async function onUpload(file?:File,forcedKind?:string|null){
   if(!file) return;
   setUploadName(file.name); setDraftName(file.name);
   setApiError(''); const operation=beginApiRequest();
   try{
     const explicitKind=forcedKind===undefined?(draftKind==='Outro'?undefined:kindMap[draftKind]):(forcedKind??undefined);
     const prepared=await prepareClinicalUpload(file,explicitKind);
     if(!operation.current()) return;
     const selected=Object.keys(kindMap).find(label=>kindMap[label]===prepared.kind)??'Outro';
     const id=prepared.upload_id;
     setMcdt(v=>[...v,{
       id,kind:selected,name:file.name,official:prepared.extracted.official_report||'',ai:'',state:'pending',
       provenance:`${prepared.processing.modules.join(' · ')} · ${prepared.processing.status}`,prepared,sourceFile:file,
       privacyChecked:prepared.privacy.status==='PASS',burnedChecked:!prepared.privacy.burned_in_identifier_review_required,
       sourceReference:`sha256:${prepared.sha256}`,
     }]);
     setDraftOfficial('');setDraftAi('');touch();setReviewFocus({id});
   }catch(e){if(!operation.current()) return;setApiError(uploadError(e,"Falha ao preparar upload clínico.",ui));setReviewFocus({id:'error'});}
   finally{operation.finish();}
 }
 async function interpretCard(id:string){
   const card=mcdt.find(x=>x.id===id);
   if(!card?.prepared||!card.sourceFile) return;
   if(card.prepared.privacy.status==='STOP'){
     setApiError(ui("STOP de privacidade no ficheiro: remova os identificadores antes de interpretar."));
     return;
   }
   if(card.prepared.privacy.manual_file_privacy_review_required&&!card.privacyChecked){
     setApiError(ui("Reveja primeiro metadados/identificadores do ficheiro."));
     return;
   }
   if(card.prepared.privacy.burned_in_identifier_review_required&&!card.burnedChecked){
     setApiError(ui("Reveja primeiro identificadores visíveis/burned-in."));
     return;
   }
   setApiError('');const operation=beginApiRequest();
   try{
     const result=await interpretClinicalUpload(
       card.sourceFile,card.prepared,card.privacyChecked,card.burnedChecked
     );
     if(!operation.current()) return;
     const prepared=result.prepared;
     setMcdt(v=>v.map(x=>x.id===id?{
       ...x,
       prepared,
       official:prepared.extracted.official_report||x.official,
       ai:prepared.processing.status==='vision_abstained'?'':prepared.extracted.ai_interpretation||x.ai,
       provenance:`${prepared.processing.modules.join(' · ')} · ${prepared.processing.status} · ${prepared.processing.provider||'provider'} / ${prepared.processing.model||'model'}`,
       findings:prepared.processing.status==='vision_interpreted' ? prepared.processing.findings ?? '' : '',
       impression:prepared.processing.status==='vision_interpreted' ? prepared.processing.impression ?? '' : '',
       privacyChecked:true,
       burnedChecked:true,
       state:'pending',
     }:x));
     touch();setReviewFocus({id});
   }catch(e){if(!operation.current()) return;setApiError(uploadError(e,"Falha na interpretação clínica configurada.",ui,true));setReviewFocus({id:'error'});}
   finally{operation.finish();}
 }
 function addManualMcdt(){
   if(!draftName.trim()&&!draftOfficial.trim()&&!draftAi.trim()) return;
   const id=`${Date.now()}-${mcdt.length}`;
   setMcdt(x=>[...x,{id,kind:draftKind,name:draftName||draftKind,official:draftOfficial,ai:draftAi,state:'pending',
     provenance:MANUAL_PROVENANCE,privacyChecked:true,burnedChecked:true,sourceReference:`ui:${id}`}]);
   setDraftName('');setDraftOfficial('');setDraftAi('');touch();
   setReviewFocus({id}); // same focus path as uploaded files: the new card is announced and brought into view
 }
 async function acceptCard(id:string){
   if(numericStop){setApiError(ui('{{label}}: introduce un número finito con punto decimal.', {label:ui('Idade')}));return;}
   const card=mcdt.find(x=>x.id===id); if(!card) return;
   setApiError('');
   if(card.prepared){
     if(card.prepared.privacy.status==='STOP'){setApiError(ui("STOP de privacidade no ficheiro: remova os identificadores antes de aceitar."));return;}
     const operation=beginApiRequest();
     const isCurrent=operation.current;
     try{
       const result=await acceptClinicalUpload(buildNote(),card.prepared,
         {official_report:card.official||null,ai_interpretation:card.ai||null,
          ...(card.prepared.processing.status==='vision_interpreted' ? {findings:card.findings||null,impression:card.impression||null} : {})},
         card.privacyChecked,card.burnedChecked);
       // The response replaces both collections from the submitted note snapshot.
       // Any intervening edit/rejection, including another card, makes it obsolete.
       if(!isCurrent()) return;
       setReports(result.note.complementary_tests);
       setTimeline(result.note.timeline);
       setMcdt(v=>v.map(x=>x.id===id?{...x,state:'accepted'}:x));
       touch();setReviewFocus({id});
     }catch(e){if(isCurrent()){setApiError(uploadError(e,"Não foi possível aceitar o MCDT.",ui));setReviewFocus({id:'error'});}}
     finally{operation.finish();}
     return;
   }
   if(privacyStop){setApiError(ui("STOP de privacidade: resolva os identificadores antes de aceitar."));return;}
   const canonical=kindMap[card.kind]||'other_image';
   const section=sectionForKind[canonical]||'other';
   const report:ReportItem={kind:canonical,time_label:null,provenance:'clinician_entry',source_reference:card.sourceReference,
     official_report:card.official||null,ai_interpretation:card.ai||null,findings:null,impression:null,limitations:[],
     privacy_checked:true,burned_in_identifiers_checked:true,routed_modules:[]};
   setReports(current=>({...current,[section]:[...current[section],report]}));
   setTimeline(v=>[...v,{time_label:'MCDT',event:`Aceite: ${card.kind} · ${card.name}`,source:card.sourceReference}]);
   setMcdt(v=>v.map(x=>x.id===id?{...x,state:'accepted'}:x));touch();
 }
 function editCard(id:string,patch:Partial<McdtCard>){
   const existing=mcdt.find(x=>x.id===id);
   if(existing?.state==='accepted') removePersisted(existing);
   setMcdt(v=>v.map(x=>x.id===id?{...x,...patch,state:'pending'}:x));touch();
 }
 function rejectCard(id:string){
   const existing=mcdt.find(x=>x.id===id);
   if(existing?.state==='accepted') removePersisted(existing);
   setMcdt(v=>v.map(x=>x.id===id?{...x,state:'rejected'}:x));touch();
 }
 async function runDiagnostic(){
   if (numericStop) return;
   const revision=noteRevision.current;
   const requestId=++diagnosticRequestId.current;
   const isCurrent=()=>active.current&&requestId===diagnosticRequestId.current&&revision===noteRevision.current;
   const note=buildNote();
   setApiError('');setDiagnosticBusy(true);setDiagnosticStale(true);
   try{
     const result=await analyzeClinicalNote(note);
     if(!isCurrent()) return;
     if(result.blocked){setApiError(result.issues.map(x=>x.message).join(' · ')||ui("Análise bloqueada."));return;}
     setAssessment(result.assessment);setPrivacyAck(false);setTestsResultFresh(false);
     setAssessmentLanguage(note.language);
     setDiagnosticAlerts([
       ...(result.signals||[]).map(x=>({severity:x.weight>=2?'RED_FLAG':'ALERT',code:x.code,message:x.label})),
       ...result.issues.filter(x=>x.severity==='ALERT'||x.severity==='CAUTION').map(x=>({severity:x.severity,code:x.code,message:x.message})),
     ]);
     setMedicationGate(result.medication_safety_gate);setDiagnosticStale(false);setClinicianReviewed(false);
     noteRevision.current+=1;
     clearTherapyReview();
   }catch(e){
     if(isCurrent()) setApiError(connectionErrorMessage(e,ui)??(e instanceof Error?e.message:ui("Backend clínico indisponível.")));
   }finally{
     if(requestId===diagnosticRequestId.current) setDiagnosticBusy(false);
   }
 }
 async function doExport(format:'docx'|'pdf'|'json',part:ExportDocument='full'){
   if (exportBlocked) return;
   const planCourseTransfer=finalPlanTransferred&&workspacePlanTransfer&&finalPlanSource.evolution.length&&format!=='json'&&part!=='patient'
     ? {field:workspacePlanTransfer.field,source_text:workspacePlanTransfer.sourceText,evolution:finalPlanSource.evolution} : undefined;
   const linkedRevision=linkedRevisionRef.current,linkedReview=linkedReviewRef.current;
   setApiError('');const operation=beginApiRequest();
   const isCurrent=()=>operation.current()&&
     linkedRevision===linkedRevisionRef.current&&linkedReview===linkedReviewRef.current;
   try{
     let note=buildNote(true);
     if(canPrepareLinkedExport&&!therapyReviewValid){note=await linkedExportBridge.current.prepare(note,draftSession.draft,workspaceCopy.labels);if(!isCurrent())return;}
     const preflight=await preflightClinicalNote(note);
     if(!isCurrent()) return;
     if(preflight.blocked){linkedExportBridge.current.clear();revokeTherapyAuthorization();setApiError(preflight.findings.map(x=>x.message).join(' · '));return;}
     const out=await exportClinicalNote(note,format,part,planCourseTransfer);
     if(!isCurrent()) return;
     downloadBlob(out.filename,out.blob);
   }catch(e){
     if(isCurrent()){
       linkedExportBridge.current.clear();
       // A server rejection can revoke a previously valid source/receipt after a
       // backend restart or source change. Network failures do not claim that.
       if(e instanceof ClinicalApiResponseError&&((e.status>=400&&e.status<500)||/THERAPY_|RECEIPT|SOURCE/i.test(e.code??''))) revokeTherapyAuthorization();
       setApiError(connectionErrorMessage(e,ui)??(e instanceof Error?e.message:ui("Exportação bloqueada pelo backend.")));
     }
   }
   finally{operation.finish();}
 }
 const card='rounded-2xl border border-border bg-surface p-4 shadow-card';
 const timelineItems=timeline.slice().reverse();
 const workspaceEvolutionSources=new Map([
   [PROPOSAL_EVOLUTION_SOURCE,workspaceCopy.proposalEvolutionSource],
   [FINAL_EVOLUTION_SOURCE,workspaceCopy.finalLabel],
 ]);
 function timelineSourceLabel(source:string){
   if(!source.startsWith('integration:')) return workspaceEvolutionSources.get(source)??source;
   const [,docId]=source.split(':',2);
   if(docId==='manual') return integrationCopy.manualChip;
   return draftSession.draft.integration.docs.find(doc=>doc.id===docId)?.name.trim()||integrationCopy.notDocumented;
 }
 function tabLabel(id:NoteTab,label:string){
   if(id==='text') return integrationCopy.quickEntry.title;
   if(id==='plan') return therapyCopy.navigationTreatment;
   return ui(label);
 }

 const content=<>
   {tab==='text'&&<div className="space-y-4">
    {import.meta.env.DEV&&<EpisodePlanInNote/>}
    <ClinicalHistoryWorkspace onUseAsReport={useIntegratedReport} hasIdentifier={hasLocalIdentifierLabel}/>
    {/* UX-PR220-01: the episode history above is the single free-text entry. The classical note tools (documents, OCR and
        extraction into the note fields) stay available but collapsed and subordinate, so no second free-text box competes with it. */}
    <details className={card} data-testid="note-classic-entry" open={classicEntryOpen} onToggle={event=>setClassicEntryOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{classicEntryCopy.title}</summary>
      <p className="mb-3 text-sm text-muted">{classicEntryCopy.intro}</p>
      <IntegrationPanel quickEntry demographics={{age,ageUnit,sex}} onApplyDemographics={applyDemographics} current={noteFields} structuredPlanActive={Boolean(therapeuticPlan)} onApply={applyWorkspace} onDraftChange={touchDischarge} onUseAsReport={useIntegratedReport} hasIdentifier={hasLocalIdentifierLabel}/>
    </details>
    <details className={card} data-testid="note-advanced-text" open={advancedTextOpen} onToggle={event=>setAdvancedTextOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{integrationCopy.quickEntry.advanced}</summary>
      <FreeTextWorkspace sharedSource current={noteFields} finalCurrent={finalCurrent} onApply={applyWorkspace} onApplyProposal={applyProposalWorkspace} onApplyFinal={applyFinalWorkspace} onUndoWorkspace={undoWorkspace} structuredPlanActive={Boolean(therapeuticPlan)} structuredPlanTransferState={structuredPlanTransferState} onReviewStructuredPlan={reviewStructuredPlan} onGoExport={()=>setTab('export')} hasIdentifier={hasLocalIdentifierLabel}/>
    </details>
   </div>}
   {tab==='history'&&<section className={card}><h2 className="text-lg font-bold">{ui("História clínica")}</h2><div className="mt-4 grid gap-4">
    <EpisodeHistoryProjection sections={['identification','chief','hpi','background','allergies_meds']} onOpenHistory={()=>setTab('text')}/>
    <label><span className="label">{ui("Motivo de consulta")}</span><textarea className="input min-h-20" value={chief} onChange={e=>{setChief(e.target.value);touch()}}/></label>
    <label><span className="label">{ui("História da doença atual")}</span><textarea className="input min-h-32" value={hpi} onChange={e=>{setHpi(e.target.value);touch()}}/></label>
    <div className="grid gap-4 md:grid-cols-3"><label><span className="label">{ui("Antecedentes · um por linha")}</span><textarea className="input min-h-24" value={pmh} onChange={e=>{setPmh(e.target.value);touch()}}/></label><label><span className="label">{ui("Medicação habitual · um por linha")}</span><textarea className="input min-h-24" value={meds} onChange={e=>{setMeds(e.target.value);touch()}}/></label><label><span className="label">{ui("Alergias · uma por linha")}</span><textarea className="input min-h-24" value={allergies} onChange={e=>{setAllergies(e.target.value);touch()}} placeholder={ui("Fármaco + reação; ou desconhecido")}/></label></div>
   </div></section>}

   {tab==='exam'&&<section className="space-y-4">
    <EpisodeHistoryProjection sections={['exam']} onOpenHistory={()=>setTab('text')}/>
    <div className={card}><h2 className="text-lg font-bold">{ui("Constantes seriadas")}</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {([['time',ui("Hora")],['bp',ui("TA")],['hr',ui("FC")],['rr',ui("FR")],['spo2','SpO₂'],['oxygen',ui("O₂ / dispositivo")],['temp',ui("T °C")],['gcs','GCS']] as const).map(([key,label])=><label key={key}><span className="label">{label}</span>{key in vitalUnits?<ClinicalNumericInput className="input" aria-label={label} scope={`note:${encounter}:vital:${key}`} contract={vitalContract(key)} value={noteEntry('vital.'+key,vitalDraft[key],vitalUnits[key]??'')} onChange={value=>setNoteNumber('vital.'+key,value,vitalUnits[key]??'')}/>:<input className="input" value={vitalDraft[key]} onChange={e=>setVitalDraft(v=>({...v,[key]:e.target.value}))}/>}</label>)}
    </div>
    {spo2OutOfRange&&<p role="alert" className="text-danger">SpO₂: 0–100 %</p>}
    <button type="button" className="btn-primary mt-3" disabled={spo2OutOfRange} onClick={addVital}>{ui("Adicionar constantes")}</button>
    {vitalSets.length>0&&<div className="mt-4 space-y-2 text-sm">{vitalSets.map((v,i)=><div key={i} className="rounded-xl border border-border p-3">{v.time_label||'—'} · {ui("TA")} {v.bp||'—'} · {ui("FC")} {v.hr == null ? '—' : displayValue(v.hr, f.locale)} · {ui("FR")} {v.rr == null ? '—' : displayValue(v.rr, f.locale)} · SpO₂ {v.spo2 == null ? '—' : displayValue(v.spo2, f.locale)}% · {v.oxygen||ui("sem O₂ registado")}{v.numeric_review_pending&&<div role="alert">{ui("Revisar")}: {Object.entries(v.numeric_provenance??{}).map(([field,entry])=>`${field}: ${entry.origin.kind==='decimal_control'?numericText(entry):entry.origin.raw} ${entry.unit}`).join(' · ')}<button type="button" className="btn-ghost" onClick={()=>{
      const raw=(field:string)=>{const entry=v.numeric_provenance?.[field];return entry?entry.origin.kind==='decimal_control'?numericText(entry):entry.origin.raw:'';};
      setVitalDraft({time:v.time_label??'',bp:v.bp??'',hr:raw('hr'),rr:raw('rr'),spo2:raw('spo2'),temp:raw('temperature_c'),gcs:raw('gcs'),oxygen:v.oxygen??''});
      setVitalSets(rows=>rows.filter((_,index)=>index!==i));touch();
    }}>{ui("Revisar")}</button></div>}</div>)}</div>}
    </div>
    <div className={card}><h2 className="text-lg font-bold">{ui("Exploração")}</h2><p className="mt-1 text-sm text-muted">{ui("Registe nova observação sem apagar a avaliação inicial.")}</p><textarea className="input mt-4 min-h-40" aria-label={ui("Exploração")} value={exam} onChange={e=>{setExam(e.target.value);touch()}} placeholder={ui("Geral · Neuro · Respiratório · CV · Abdómen · Pele · Extremidades")}/></div>
   </section>}

   {tab==='mcdt'&&<section className="space-y-4">
    <EpisodeHistoryProjection sections={['tests']} onOpenHistory={()=>setTab('text')}/>

    <FastCalculationsPanel calculations={fastCalcs} onRemove={item=>{forgetCalculation(item.source,item.id);setFastCalcs(recallCalculations());}}/>
    <TestsCalculationPanel reports={reports} selected={testsSelected} onSelect={report=>void prepareTests(report)} calculator={testsCalculator}
      onCalculatorChange={id=>{setTestsCalculator(id);setTestsCandidate(null);setTestsResult(null);setTestsIssues([]);setTestsError(null);if(testsSelected)void prepareTests(testsSelected,id);}}
      state={testsCandidate} stateCurrent={testsCandidateCurrent} busy={testsBusy} issues={testsIssues} error={testsError}
      onNumericEdit={touch} onCalculate={values=>void calculateTests(values)} result={testsResult} resultCurrent={testsResultCurrent}/>
    <div className={card}><h2 className="font-bold">{ui("Pruebas desde documento")}</h2><p className="mt-1 text-sm text-muted">{ui("Entrada textual PDF/TXT existente en Escalas. Los valores extraídos son candidatos que debe revisar antes de usarlos.")}</p><Link className="btn-ghost mt-3 inline-flex" to="/scores?mode=document">{ui("Abrir entrada de documento")}</Link></div>
    <div className={card}><h2 className="text-lg font-bold">{ui("Adicionar MCDT")}</h2><div className="mt-3 flex flex-wrap gap-2">{mcdtKinds.map(k=><button key={k} aria-pressed={draftKind===k} className={`btn ${draftKind===k?'btn-primary':'btn-ghost'}`} onClick={()=>setDraftKind(k)}>+ {ui(k)}</button>)}</div>
      <div className="mt-4 grid gap-3">
      {r51PrototypeEnabled()?(EntryOverride?<Suspense fallback={null}><EntryOverride busy={busy} ui={ui} language={i18n.resolvedLanguage ?? 'es'} onConfirm={(file,kind)=>void onUpload(file,kind)}/></Suspense>:<ModalityEntry busy={busy} ui={ui} language={i18n.resolvedLanguage ?? 'es'} onConfirm={(file,kind)=>void onUpload(file,kind)}/>):<label className="min-w-0 rounded-xl border border-dashed border-border p-4"><span className="label">{ui("Upload clínico")}</span><input aria-label={ui("Upload clínico")} className="w-full max-w-full" type="file" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json,.xml,.dcm" onChange={e=>void onUpload(e.target.files?.[0])}/><span className="mt-2 block text-xs text-muted">{uploadName?ui("Ficheiro selecionado: ")+uploadName:ui("O original não é guardado nem incorporado no relatório por defeito.")}</span></label>}
      <input aria-label={ui("Nome do exame")} className="input" value={draftName} onChange={e=>setDraftName(e.target.value)} placeholder={ui("Entrada manual, ex.: TC crânio 18:20")}/><label><span className="label">{ui("Informe oficial / dados extraídos")}</span><textarea className="input min-h-24" value={draftOfficial} onChange={e=>setDraftOfficial(e.target.value)}/></label><label><span className="label">{ui("Interpretação IA proposta")}</span><textarea className="input min-h-24" value={draftAi} onChange={e=>setDraftAi(e.target.value)} placeholder={ui("Mantida separada do informe oficial")}/></label><button className="btn-primary justify-self-start" onClick={addManualMcdt}>{ui("Criar cartão para revisão")}</button></div>
    </div>
    {mcdt.map(x=>{
      const qualityMessages = [
        ...mediaQualityMessages(x.prepared?.media?.quality_flags, ui),
        ...mediaPrivacyMessages(x.prepared?.media?.issues, x.prepared?.media?.metadata_present, ui),
      ];
      return <article key={x.id} tabIndex={-1} aria-label={ui(x.kind)+' · '+x.name} ref={element=>{
      if(element) reviewElements.current.set(x.id,element); else reviewElements.current.delete(x.id);
    }} className={card} data-testid="mcdt-review-card"><div className="flex flex-wrap items-center gap-2"><strong>{ui(x.kind)} · {x.name}</strong><span className="chip ms-auto">{x.state==='pending'?ui("Pendente"):x.state==='accepted'?ui("Aceite"):ui("Rejeitado")}</span></div>
      {x.prepared&&<div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="chip">{ui("Privacidade:")} {x.prepared.privacy.status}</span><span className="chip">{ui("Rota:")} {x.prepared.processing.modules.join(' · ')}</span><span className="chip">{ui("Original não retido")}</span></div>}
      {x.prepared&&kindSourceMessage(x.prepared.kind_source,ui)&&<p className="mt-1 text-xs text-muted">{ui("Categoria efetiva:")} {ui(effectiveCategoryLabel(x.prepared.kind,x.kind))} — {kindSourceMessage(x.prepared.kind_source,ui)}</p>}
      {qualityMessages.length > 0 && <p role="status" className="mt-2 rounded-xl border border-warn p-3 text-sm">{qualityMessages.join(' · ')}</p>}
      <p className="mt-3 text-xs font-semibold uppercase text-muted">{ui("Informe oficial / extraído")}</p><textarea aria-label={`${ui("Informe oficial / extraído")} ${x.name}`} className="input mt-1 min-h-20" value={x.official} onChange={e=>editCard(x.id,{official:e.target.value})}/>
      <p className="mt-3 text-xs font-semibold uppercase text-primary">{ui("Interpretação IA")}</p><textarea aria-label={`${ui("Interpretação IA")} ${x.name}`} className="input mt-1 min-h-20" value={x.ai} onChange={e=>editCard(x.id,{ai:e.target.value})}/><p className="mt-2 text-xs text-muted">{ui("Proveniência:")} {x.provenance===MANUAL_PROVENANCE?ui(MANUAL_PROVENANCE):x.provenance}</p>
      {x.prepared?.privacy.manual_file_privacy_review_required&&<label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={x.privacyChecked} onChange={e=>editCard(x.id,{privacyChecked:e.target.checked})}/>{ui("Metadados/identificadores do ficheiro revistos.")}</label>}
      {x.prepared?.privacy.burned_in_identifier_review_required&&<label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={x.burnedChecked} onChange={e=>editCard(x.id,{burnedChecked:e.target.checked})}/>{ui("Identificadores visíveis/burned-in revistos.")}</label>}
      {x.prepared?.privacy.status==='STOP'&&<p className="mt-2 text-sm font-semibold text-danger">{ui("STOP: o backend detetou possível identificador direto no conteúdo.")}</p>}
      {excludedContainer(x.prepared)&&<p className="mt-2 rounded-xl border border-warn p-3 text-sm">{ui("PDF e DICOM ficam excluídos do envio ao serviço de interpretação. Reveja o documento manualmente.")}</p>}
      {x.prepared?.processing.status==='vision_abstained'&&!excludedContainer(x.prepared)&&<div role="alert" className="mt-2 rounded-xl border border-warn p-3 text-sm">
        <strong>{ui("Sem interpretação IA — obter nova imagem ou examinar presencialmente.")}</strong>
      </div>}
      {x.prepared?.processing.status==='vision_interpreted'&&<div className="mt-2 rounded-xl border border-warn p-3 text-sm">
        <strong>{ui("Interpretação IA proposta — requer revisão médica.")}</strong>
        <p className="mt-1 text-xs text-muted">{ui("Provider:")} {x.prepared.processing.provider||'—'}{ui("· Modelo:")} {x.prepared.processing.model||'—'}{ui("· Confiança:")} {x.prepared.processing.confidence||'—'}</p>
        <label className="mt-2 block">{ui("Achados da proposta")}<textarea className="input mt-1" value={x.findings??''} onChange={e=>editCard(x.id,{findings:e.target.value})}/></label>
        <label className="mt-2 block">{ui("Impressão:")}<textarea className="input mt-1" value={x.impression??''} onChange={e=>editCard(x.id,{impression:e.target.value})}/></label>
      </div>}
      {x.prepared?.processing.limitations?.length ? <p className="mt-1 text-xs text-muted">{ui("Limitações:")} {x.prepared.processing.limitations.map(value=>reviewMessage(value,ui)).join(' · ')}</p> : null}
      {x.prepared?.processing.safety_flags?.length ? <p role="alert" className="mt-1 text-xs">{ui("Alertas de segurança:")} {x.prepared.processing.safety_flags.map(value=>reviewMessage(value,ui)).join(' · ')}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">{x.prepared?.processing.status==='routed_external'&&!excludedContainer(x.prepared)&&<button className="btn-ghost" disabled={busy||x.prepared.privacy.status==='STOP'||(x.prepared.privacy.manual_file_privacy_review_required&&!x.privacyChecked)||(x.prepared.privacy.burned_in_identifier_review_required&&!x.burnedChecked)} onClick={()=>void interpretCard(x.id)}>{ui("Interpretar com módulo IA")}</button>}<button className="btn-primary" disabled={busy||numericStop||x.prepared?.privacy.status==='STOP'} onClick={()=>void acceptCard(x.id)}>{ui("Aceitar")}</button><button className="btn-ghost" onClick={()=>editCard(x.id,{})}>{ui("Editar")}</button><button className="btn-ghost text-danger" onClick={()=>rejectCard(x.id)}>{ui("Rejeitar")}</button></div></article>;
    })}
   </section>}

   {tab==='problems'&&<section className={card}><h2 className="text-lg font-bold">{ui("Problemas")}</h2><p className="mt-1 text-sm text-muted">{ui("Lista numerada editável: ativo · a melhorar · resolvido · por esclarecer.")}</p><div className="mt-3"><EpisodeHistoryProjection sections={['assessment','plan']} onOpenHistory={()=>setTab('text')}/></div><textarea className="input mt-4 min-h-56" aria-label={ui("Problemas")} value={problems} onChange={e=>{setProblems(e.target.value);touch()}} placeholder={ui("1. [ativo] …\n2. [por esclarecer] …")}/>{assessment?.active_problems.length? <div className="mt-4 rounded-xl border border-border p-3"><p className="text-xs font-bold uppercase text-muted">{ui("Problemas sugeridos pelo motor · requer revisão")}</p><ul className="mt-2 space-y-1 text-sm">{assessment.active_problems.map((x,i)=><li key={i}>• {x}</li>)}</ul></div>:null}</section>}

   {tab==='diagnostic'&&<section className="space-y-4">
    <div className={card}><div className="flex flex-wrap items-center gap-3"><div><h2 className="text-lg font-bold">{ui("Apoio diagnóstico")}</h2><p className="text-sm text-muted">{ui("Executado apenas sobre dados aceites e após preflight de privacidade.")}</p></div><button className="btn-primary ms-auto" disabled={busy||privacyStop||numericStop} onClick={()=>void runDiagnostic()}>{busy?ui("A processar…"):ui("Atualizar apoio diagnóstico")}</button></div>{diagnosticStale&&assessment&&<p className="mt-3 text-sm font-semibold text-warn">{ui("Os dados mudaram desde a última análise; resultado marcado como desatualizado.")}</p>}</div>
    {assessment?.limitations?.length ? <div className={card}><h2 className="font-bold">{ui("Limitações:")}</h2><ul className="mt-2 space-y-2 text-sm">{assessment.limitations.map(line=><li key={line}>{line}</li>)}</ul></div> : null}
    {diagnosticAlerts.length>0&&<div className={card}><h2 className="font-bold text-danger">{ui("Alertas / red flags")}</h2><div className="mt-3 grid gap-2 md:grid-cols-2">{diagnosticAlerts.map((x,i)=><div key={`${x.code}-${i}`} className="rounded-xl border border-danger p-3 text-sm"><div className="font-bold">{x.severity} · {x.code}</div><p className="mt-1">{x.message}</p></div>)}</div></div>}
    <div className="grid gap-4 lg:grid-cols-2">
      {([
        [ui("Mais provável"),assessment?.likely_diagnoses||[]],
        [ui("Diferencial"),assessment?.differential_diagnoses||[]],
        [ui("Must not miss"),assessment?.must_not_miss||[]],
      ] as const).map(([h,items])=><div className={card} key={h}>
        <h2 className="font-bold">{h}</h2>
        {items.length ? <div className="mt-3 space-y-3">{items.map((d,i)=><div key={i} className="rounded-xl border border-border p-3">
          <CandidateHeading candidate={d}/>
          {d.weighted_uncertainty?.length ? <p className="mt-1 font-semibold text-warn">{ui("Classificação inclui menções não confirmadas:")} {d.weighted_uncertainty.join(' · ')}</p> : null}
          {d.evidence_for.length>0&&<p className="mt-2 text-sm">{ui("A favor:")} {d.evidence_for.join(' · ')}</p>}
          {d.evidence_against?.length>0&&<p className="mt-1 text-sm">{ui("Achados negados:")} {d.evidence_against.join(' · ')}</p>}
          {d.missing_discriminating_data.length>0&&<p className="mt-1 text-xs text-muted">{ui("Falta:")} {d.missing_discriminating_data.join(' · ')}</p>}
          <p className="mt-1 text-xs text-muted">{ui("Módulos:")} {d.source_modules.join(' · ')}</p>
          <button type="button" className="btn-ghost mt-3" disabled={busy} onClick={()=>{
            const selection:TherapySelection={label:d.diagnosis,module_id:d.source_modules[0]??null,selection:'diagnostic'};
            setTherapySelection(selection);invalidateReview();void requestTherapy(selection);
          }}>{therapyCopy.suggest}</button>
        </div>)}</div> : <p className="mt-3 text-sm text-muted">{ui("Sem resultado executado/aceite.")}</p>}
      </div>)}
      <div className={card}><h2 className="font-bold">{ui("Dados em falta / contradições")}</h2><div className="mt-3 space-y-2 text-sm">{(assessment?.contradictions_to_clarify||[]).map((x,i)=><p key={i} className="rounded-xl border border-warn p-3">{x}</p>)}{!(assessment?.contradictions_to_clarify.length)&&<p className="text-muted">{ui("Sem contradições estruturadas neste momento.")}</p>}</div></div>
    </div>
   </section>}

   {tab==='plan'&&<section className="space-y-4">
    {import.meta.env.DEV && (chief.trim()||hpi.trim()) && <QuickPlan key={JSON.stringify([chief,hpi,age,ageUnit,therapyWeight,meds,allergies])} text={[chief,hpi,age?age+(ageUnit==='years'?' años':' meses'):'',therapyWeight?therapyWeight+' kg':'',meds,allergies].join(' ')} lang={i18n.resolvedLanguage??'es'} weight={therapyWeight||null}/>}
    {therapeuticPlan&&(finalPlanText||workspacePlanTransfer)&&<FinalPlanTransferPanel text={finalPlanText} ignoredFields={finalPlanSource.ignoredFields} sectionLabels={workspaceCopy.labels} state={structuredPlanTransferState} copy={workspaceCopy} labels={therapyCopy} current={therapeuticPlan.sections} busy={busy} canUndo={Boolean(workspacePlanTransfer)} transferredTarget={workspacePlanTransfer?.field??null} onReviewSource={finalSourceChanged ? reviewFinalText : undefined} onApply={transferFinalPlan} onUndo={undoFinalPlan}/>}
    <MedicationReviewCard allergies={allergies} meds={meds} plan={therapeuticPlan ? THERAPEUTIC_SECTION_KEYS.map(key => therapeuticPlan.sections[key]).join('\n\n') : plan} planState={!therapeuticPlan?'free':!therapyCaseCurrent?'stale':therapyReviewValid?'structured_reviewed':'structured_pending'}/>
    {!flowQuery.trim()&&problems.trim()!==''&&<div className={card} data-testid="diagnosis-to-treatment"><p className="text-sm text-muted">{ui('Los problemas activos que escribió están disponibles para el tratamiento. Se copian solo si usted lo indica y puede editarlos.')}</p><button type="button" className="btn-ghost mt-2 min-h-[44px]" onClick={()=>changeFlowQuery((problems.trim().split(/\r?\n/)[0]??'').slice(0,400))}>{ui('Usar el primer problema activo como consulta de tratamiento')}</button></div>}
    <TherapeuticPlanPanel
      flow={{testsFacts:testsResult&&testsResultCurrent?[`${testsResult.calculator}: ${testsResult.value} ${testsResult.unit}`]:[],query:flowQuery,onQuery:changeFlowQuery,coexisting:flowCoexisting,onCoexisting:value=>{setFlowCoexisting(value);touch();},canRun:flowCanRun,busy:therapyBusy!==null,onRun:()=>void runFlow(flowQuery),
        diagnosisStatus:flowDiagnosisStatus,onDiagnosisStatus:status=>{setFlowDiagnosisStatus(status);setPrivacyAck(false);invalidateReview();},
        onNumericEdit:touch,prep:flowPrep,onPrep:next=>{setFlowPrep(next);touch();},prepVisible:prepVisibleFor(flowQuery),
        onInfusion:patch=>{const next=mergeInfusionPatch(infusionInputs,patch);setInfusionInputs(next);void runFlow(flowQuery,therapySelection,next);},
        result:flowResult,stale:flowStale,currentPlan:therapeuticPlan,canApply:flowCanApply,applyReplaces:Boolean(therapeuticPlan),
        onApply:()=>{if(flowResult)applyFlowResult(flowResult);}}}
      contractPrefill={{...(weightNumber!==null&&!therapyWeightInvalid?{weight_kg:String(weightNumber)}:{}),...(ageNumber!==null?(ageUnit==='years'?{age_years:String(ageNumber)}:{age_months:String(ageNumber)}):{})}}
      alertStaleness={therapyAlertStaleness} alertsEdited={therapyAlertsEdited}
      preview={therapyPreview} previewCurrent={previewCurrent} previewLoading={previewLoading} previewError={previewError} onPreview={()=>void previewExport()}
      selection={therapySelection} catalog={therapyCatalog} catalogError={therapyCatalogError}
      onSelection={changeTherapySelection} weight={noteEntry('therapyWeight',therapyWeight,'kg')} weightInvalid={therapyWeightInvalid}
      onWeight={value=>setNoteNumber('therapyWeight',value,'kg')} allergiesReviewed={therapyAllergiesReviewed}
      onAllergiesReviewed={checked=>{setTherapyAllergiesReviewed(checked);setPrivacyAck(false);invalidateReview();}} recordedAllergies={allergies}
      privacyReviewed={privacyAck} onPrivacyReviewed={changePrivacy}
      canSuggest={regenerateFromFlowQuery?flowCanRun&&Boolean(flowQuery.trim()):canSuggestTherapy&&Boolean(therapySelection.label.trim())}
      busy={therapyBusy} onSuggest={()=>void (regenerateFromFlowQuery?runFlow(flowQuery):requestTherapy())}
      plan={therapeuticPlan} reviewValid={therapyReviewValid}
      editing={therapyEditing} onEdit={()=>{setTherapyEditing(true);touch();}} onSection={changeTherapySection}
      confirmations={therapyConfirmations} onConfirmation={changeTherapyConfirmation}
      canValidate={canValidateTherapy} onValidate={()=>void validateTherapy()}
      previousPlan={plan} includePrevious={therapyIncludePrevious} onIncludePrevious={setTherapyIncludePrevious}/>
    <GuidelineLifecycle/>
    <ReassessmentPanel onChange={touchDischarge}/>
    {!therapeuticPlan&&<div className={card}><h2 className="text-lg font-bold">{ui("Plano médico")}</h2><textarea className="input mt-4 min-h-40" aria-label={ui("Plano médico")} value={plan} onChange={e=>{setPlan(e.target.value);touch()}} placeholder={ui("Plano introduzido/revisto pelo médico")}/></div>}
    <div className={card}><h2 className="font-bold">{ui("Pruebas sugeridas")}</h2>{assessment?.suggested_tests.length?<ul className="mt-3 space-y-2 text-sm">{assessment.suggested_tests.map((x,i)=><li key={i} className="rounded-xl border border-border p-3">{x.action}</li>)}</ul>:<p className="mt-2 text-sm text-muted">{ui("Sem sugestões executadas.")}</p>}</div>
    {!therapeuticPlan&&<div className={card}><h2 className="font-bold">{ui("Tratamento sugerido")}</h2>{medicationGate&&<div className={`mt-3 rounded-xl border p-3 text-sm ${medicationGate.actionable?'border-ok text-ok':'border-warn bg-warn-bg text-warn'}`}>{medicationGate.message}</div>}{assessment?.treatment_suggestions.length?<ul className="mt-3 space-y-2 text-sm">{assessment.treatment_suggestions.map((x,i)=><li key={i} className="rounded-xl border border-border p-3"><strong>{x.priority||'routine'}</strong> · {x.action}</li>)}</ul>:<p className="mt-2 text-sm text-muted">{ui("Sem tratamento gerado.")}</p>}</div>}
    {!therapeuticPlan&&<div className="grid gap-4 md:grid-cols-2"><div className={card}><h2 className="font-bold">{ui("Destino")}</h2>{assessment?.disposition.map((x,i)=><p className="mt-2 text-sm" key={i}>{x.action}</p>)}</div><div className={card}><h2 className="font-bold">{ui("Reavaliação")}</h2>{assessment?.reassessment.map((x,i)=><p className="mt-2 text-sm" key={i}>{x.action}</p>)}</div></div>}
   </section>}

   {tab==='discharge'&&<section className={card} data-testid="discharge-editor"><h2 className="text-lg font-bold">{ui('Informe de alta')}</h2>
    <EpisodePlanDocumentsStatus/>
    <p className="mt-2 text-sm text-muted">{ui('Documentación profesional de esta nota. Las instrucciones para el paciente se revisan aparte; el módulo pediátrico existente está disponible como herramienta independiente.')}</p>
    <Link className="btn-ghost mt-2 inline-flex" to="/pediatrics">{ui('Abrir módulo pediátrico ambulatorio')}</Link>
    <p className="mt-2 text-sm text-muted">{ui('Revise el destino, el tratamiento y las instrucciones para este paciente. No se generan recomendaciones automáticamente.')}</p>
    <p className="mt-2 text-sm font-semibold" role="note" data-testid="discharge-no-promotion">{ui('El plan revisado se incorpora al informe como propuesta del episodio, sin acreditar administración. Una perfusión intravenosa no se convierte en tratamiento domiciliario: indique el tratamiento al alta de forma explícita.')}</p>
    <DischargeTemplates moduleId={therapeuticPlan?.diagnosis.module_id??null} onInsert={insertDischargeLines}/>
    <div className="mt-4 grid gap-3">{([
      ['report','Informe de alta'],['instructions','Instrucciones para el paciente'],
      ['treatment','Tratamiento al alta'],['followUp','Seguimiento'],['warningSigns','Signos de alarma'],
    ] as const).map(([key,label])=><label key={key}><span className="label">{ui(label)}</span><textarea className="input min-h-24" value={discharge[key]} onChange={event=>{setDischarge(current=>({...current,[key]:event.target.value}));if(key==='report'&&!event.target.value.trim())setHcReport(null);touchDischarge()}}/></label>)}</div>
    <button className="btn-ghost mt-4" disabled={!clinicianReviewed} onClick={()=>{setDischarge(current=>({...current,report:current.report||buildDischargeReportDraft({chief,hpi,pmh,allergies,chronicMedications:meds,exam,problems,episodeTreatment:therapeuticPlan&&therapyReviewValid?THERAPEUTIC_SECTION_KEYS.filter(key=>key!=='disposition').map(key=>({title:therapyCopy[key],text:therapeuticPlan.sections[key]})):[],planDisposition:therapeuticPlan&&therapyReviewValid?therapeuticPlan.sections.disposition:'',reviewedTests:[...(testsResult&&testsResultCurrent?[`${testsResult.calculator}: ${testsResult.value} ${testsResult.unit}`]:[]),...fastCalcs.map(fastCalculationLine)],reassessments:reassessments.map(entry=>formatReassessmentLine(entry,reassessmentLabels(reassessmentCopy)))},{chief:ui('Motivo de consulta'),hpi:ui('Enfermedad actual'),pmh:ui('Antecedentes'),allergies:ui('Alergias'),chronicMedications:ui('Medicación crónica'),exam:ui('Exploración'),problems:ui('Problemas activos'),episodeTreatment:ui('Tratamiento durante el episodio (no se traslada al alta)'),planDisposition:ui('Destino y seguimiento del plan validado (revise antes de usarlo en el alta)'),reviewedTests:ui('Resultados revisados de TESTS (cálculos sobre datos revisados)'),reassessments:reassessmentCopy.title})}));touchDischarge()}}>{ui('Copiar datos revisados de la nota')}</button>
    <button className="btn-primary ms-2 mt-4" onClick={()=>setTab('export')}>{ui('Revisar y exportar')}</button>
   </section>}
   {tab==='export'&&<section className={card}><h2 className="text-lg font-bold">{ui("Revisão e exportação")}</h2>
    <div className="mt-3"><EpisodeHistoryProjection sections={HC_SECTIONS} testId="hc-projection-export" notInExport={!hcReportCurrent} staleReport={hcReportStale} pendingAddendum={hcAddendumPending} addendumConflicts={hcAddendumConflicts} onAckAddendum={()=>setHcReport(current=>current?.addendum?{...current,addendum:{...current.addendum,reviewed:{report:discharge.report,version:current.version,hash:current.hash}}}:current)} onLabelConflict={labelAddendumLine} onOpenHistory={()=>setTab('text')}/></div>
    <FinalTextExportNotice current={{chief,hpi,pmh,meds,allergies,exam,problems,plan}} finalCurrent={finalCurrent} structuredPlanActive={Boolean(therapeuticPlan)} structuredPlanTransferState={structuredPlanTransferState} onReviewStructuredPlan={reviewStructuredPlan} onReview={reviewFinalText}/>
    <div className="mt-4 grid gap-2 text-sm">
    <label className="flex items-center gap-2"><input type="checkbox" checked={privacyAck} onChange={e=>changePrivacy(e.target.checked)}/>{ui("Identificadores diretos removidos; texto livre, metadados e privacidade revistos.")}</label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={clinicianReviewed} onChange={e=>{setClinicianReviewed(e.target.checked);noteRevision.current+=1;}}/>{ui("Médico reviu e valida o conteúdo clínico atual.")}</label>
    <EpisodePlanExportNotice pending={linkedPlanPending} ready={canPrepareLinkedExport}/>
    {therapyRequired&&!therapyReviewValid&&!canPrepareLinkedExport&&<div role="status" className="rounded-xl border border-danger p-3 text-danger"><p>{therapyCopy.reviewNeeded}</p><button type="button" className="btn-ghost mt-2" onClick={()=>setTab('plan')}>{therapyCopy.reviewPlan}</button></div>}
    <p>{pending===0?ui("✓ Sem cartões MCDT pendentes"):ui("STOP: {{count}} MCDT pendente(s) de aceitar/editar/rejeitar.", {count:pending})}</p>
    {assessmentLanguageChanged&&<p className="text-warn">{ui("O idioma mudou; atualize o apoio diagnóstico antes de exportar.")}</p>}
    {diagnosticStale&&assessment&&!assessmentLanguageChanged&&<p className="text-warn">{ui("A análise diagnóstica está desatualizada; pode exportar apenas se o médico aceitar explicitamente o estado atual.")}</p>}
   </div><div className="mt-4 flex flex-wrap gap-2"><button disabled={exportBlocked} className="btn-primary" onClick={()=>void doExport('docx')}>Word (.docx)</button><button disabled={exportBlocked} className="btn-primary" onClick={()=>void doExport('pdf')}>PDF</button><button disabled={exportBlocked} className="btn-ghost" onClick={()=>void doExport('json')}>JSON</button></div>
    <div className="mt-4 space-y-2" role="group" aria-label={ui('Documentos de alta (se exportan por separado)')} data-testid="discharge-documents"><p className="text-sm font-semibold">{ui('Documentos de alta (se exportan por separado)')}</p>
     <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm">{ui('Informe profesional')}</span>
      <button disabled={exportBlocked} className="btn-ghost" data-testid="export-professional-docx" aria-label={`${ui('Informe profesional')} · Word (.docx)`} onClick={()=>void doExport('docx','professional')}>Word (.docx)</button>
      <button disabled={exportBlocked} className="btn-ghost" data-testid="export-professional-pdf" onClick={()=>void doExport('pdf','professional')}>{ui('PDF de la nota y el informe')}</button>
      {discharge.report.trim()&&<button disabled={exportBlocked} className="btn-ghost" data-testid="export-professional-report-docx" onClick={()=>void doExport('docx','professional-report')}>Word solo del informe</button>}
      {discharge.report.trim()&&<button disabled={exportBlocked} className="btn-ghost" data-testid="export-professional-report-pdf" aria-describedby="professional-report-pdf-scope" onClick={()=>void doExport('pdf','professional-report')}>{ui('PDF solo del informe')}</button>}
     </div>
     {discharge.report.trim()&&<p id="professional-report-pdf-scope" className="text-xs text-muted">{ui('Incluye el texto revisado del informe. Para incluir los campos de la nota, elija el PDF de la nota y el informe.')}</p>}
     <div className="flex flex-wrap items-center gap-2"><span className="text-sm">{ui('Instrucciones para el paciente (documento aparte)')}</span><button disabled={exportBlocked||!discharge.instructions.trim()||patientPlaceholders} className="btn-ghost" data-testid="export-patient-docx" aria-label={`${ui('Instrucciones para el paciente (documento aparte)')} · Word (.docx)`} onClick={()=>void doExport('docx','patient')}>Word (.docx)</button><button disabled={exportBlocked||!discharge.instructions.trim()||patientPlaceholders} className="btn-ghost" data-testid="export-patient-pdf" aria-label={`${ui('Instrucciones para el paciente (documento aparte)')} · PDF`} onClick={()=>void doExport('pdf','patient')}>PDF</button></div>
     <p className="text-xs text-muted">{ui('El documento del paciente contiene solo el texto que usted escribió en Alta; no se genera ningún contenido clínico.')}</p>{patientPlaceholders&&<p role="alert" className="text-xs font-semibold text-danger" data-testid="patient-placeholders">{ui('Hay textos entre corchetes [ ] sin completar en el documento del paciente: complételos o elimínelos para exportarlo.')}</p>}{!discharge.instructions.trim()&&<p className="text-xs text-muted" data-testid="patient-document-hint">{ui('Escriba las instrucciones en Alta para habilitar el documento del paciente.')}</p>}</div>{exportBlocked&&<p role="status" className="mt-3 text-sm font-semibold text-danger">{ui("Exportação bloqueada até cumprir privacidade, revisão médica e resolução dos MCDT pendentes.")}</p>}</section>}
 </>;

 const encounterFields=<div className="mt-4 grid gap-3 sm:grid-cols-3">
      <div className="grid grid-cols-2 gap-2"><label><span className="label">{ui("Idade")}</span><ClinicalNumericInput aria-label={ui("Idade")} className="input" scope={`note:${encounter}:age`} contract={{unit:ageUnit,minimum:'0'}} aria-invalid={numericStop || undefined} aria-describedby="note-number-policy" value={noteEntry('age',age,ageUnit)} onChange={value=>setNoteNumber('age',value,ageUnit)} placeholder={ageUnit==='years'?therapyCopy.years:therapyCopy.months}/></label><label><span className="label">{therapyCopy.ageUnit}</span><select className="input" value={ageUnit} onChange={e=>{setAgeUnit(e.target.value as 'years'|'months');setAge('');touch();}}><option value="years">{therapyCopy.years}</option><option value="months">{therapyCopy.months}</option></select></label></div>
      <label><span className="label">{ui("Sexo")}</span><select aria-label={ui("Sexo")} className="input" value={sex} onChange={e=>{setSex(e.target.value as ClinicalNotePayload['encounter']['sex']);touch()}}><option value="unknown">{ui("Não registado")}</option><option value="female">{ui("Feminino")}</option><option value="male">{ui("Masculino")}</option><option value="intersex">{ui("Intersexo")}</option></select></label>
      <label><span className="label">{ui("Origem / transferência")}</span><input data-testid="note-origin" aria-label={ui("Origem")} className="input" value={origin} onChange={e=>{setOrigin(e.target.value);touch()}} placeholder={ui("Sem identificadores diretos")}/></label>
 </div>;

 return <div ref={workspaceRoot} className="ux-note space-y-4" data-testid="clinical-note-workspace">
   <section className={`${card} ux-note-header`}>
    <div className="ux-note-title-row flex flex-wrap items-center gap-2">
      <h1 className="me-auto min-w-0 text-xl font-extrabold">{t('nav.clinicalNote')}</h1>
      <button type="button" className="btn-ghost !px-3" onClick={()=>{
        if(!draftSession.hasContent || window.confirm(t('noteDraft.discardConfirm'))){
          apiRequestId.current+=1;
          noteRevision.current+=1;
          setApiBusy(false);
          setTestsResult(null);setTestsResultFresh(false);
          draftSession.reset();
        }
      }}>{t('noteDraft.new')}</button>
    </div>
    <div className="mt-2 flex flex-wrap gap-1.5 text-xs" data-testid="note-status">
      <span className={`chip !min-h-0 !px-2.5 !py-0.5 !text-xs ${privacyStop?'border-danger text-danger':'text-muted'}`}>{privacyStop?ui("STOP privacidade"):ui("Sem identificadores detetados localmente")}</span>
      <span className="chip !min-h-0 !px-2.5 !py-0.5 !text-xs">{clinicianReviewed?ui("Revisto pelo médico"):ui("Revisão pendente")}</span>
      <span className="chip !min-h-0 !px-2.5 !py-0.5 !text-xs">{assessment&&!diagnosticStale?ui("Apoio atualizado"):ui("Apoio pendente")}</span>
    </div>
    <p id="note-number-policy" className="ux-note-help mt-2 text-xs text-muted">{ui("Entrada numérica: usa punto decimal (0.1), sin separadores de miles. La salida sigue el idioma seleccionado.")}</p>
    <p className="ux-note-help mt-1 text-xs font-semibold text-muted">{ui("A verificação automática é limitada. Reveja o texto e os ficheiros antes de aceitar ou exportar.")}</p>
    <details className="mt-1" data-testid="note-details">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary">{t('noteDraft.detailsTitle')}</summary>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">{ui("Nota clínica · episódio seudónimo")}</p>
      <p data-testid="note-encounter" className="break-all text-xs text-muted">{encounter}</p>
      <Link to="/blood-gas" className="btn-ghost mt-2 !px-3">{t('home.bloodGasReview')}</Link>
      <label className="mt-2 block text-sm font-semibold">{t('noteLanguage.label')}
        <select className="input mt-1 font-normal" data-testid="note-output-language" value={outputLanguage} onChange={event=>setOutputLanguage(event.target.value as typeof outputLanguage)}>
          <option value="ui">{t('noteLanguage.sameAsUi')}</option>
          {LANGUAGES.map(({code,label})=><option key={code} value={documentLanguage(code)}>{t(`noteLanguage.names.${documentLanguage(code)}`,{defaultValue:label})}</option>)}
        </select>
      </label>
      <p className="mt-1 text-xs text-muted">{t('noteLanguage.help')}</p>
      {(documentCopy[noteLanguageKey].review !== 'maintained' || 'draft' in documentCopy[noteLanguageKey]) && <p lang={noteLanguageKey} dir="auto" data-translation-status="pending" className="text-warn">{documentCopy[noteLanguageKey].warning}</p>}
      <p className="mt-2 text-sm text-muted">{t('noteDraft.memoryOnly')}</p>
      <p className="mt-1 text-sm text-muted">{ui("Contenido clínico y exportaciones canónicas en el idioma de la fuente; traducción clínica integral pendiente.")}</p>
      {tab==='text'&&encounterFields}
      <div className="mt-3"><EpisodeHistoryProjection sections={['identification']} testId="hc-projection-details"/></div>
    </details>
    {tab!=='text'&&encounterFields}
   </section>

   {numericStop&&<p role="alert" className="text-danger">{ui('{{label}}: introduce un número finito con punto decimal.', {label:ui('Idade')})}</p>}
   {privacyStop&&<div role="alert" className="rounded-xl border border-danger bg-surface p-4 text-sm font-semibold text-danger">{ui("STOP: possível identificador direto no texto. Remova-o antes de análise/exportação.")}</div>}
   {currentAttestation?.token===null&&<div role="alert" data-testid="hc-attestation-error" className="rounded-xl border border-danger bg-surface p-4 text-sm text-danger">{ui("Exportação bloqueada pelo backend.")}</div>}
   {apiError&&<div ref={errorElement} tabIndex={-1} role="alert" className="rounded-xl border border-danger bg-surface p-4 text-sm text-danger">{apiError}</div>}

   <nav ref={tabsNav} className="ux-note-tabs overflow-x-auto" aria-label={ui("Secções da nota")}><div className="ux-note-tablist flex min-w-max gap-1 rounded-xl border border-border bg-surface p-1">
    {tabs.map(([id,label])=><button key={id} data-testid={`note-tab-${id}`} onClick={()=>setTab(id)} className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold ${tab===id?'bg-primary text-primary-fg':'text-muted hover:bg-surface-2'}`} aria-current={tab===id?'page':undefined}>{tabLabel(id,label)}{id==='mcdt'&&pending>0?` (${pending})`:''}</button>)}
   </div></nav>

   <div className="ux-note-layout grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
     <div className="ux-note-main min-w-0">{content}</div>
     <aside className={`${card} ux-note-timeline h-fit lg:sticky lg:top-24`} aria-label={ui("Timeline clínica")}>
       <div className="flex items-center gap-2"><h2 className="font-bold">{ui("Timeline")}</h2><span className="chip ms-auto">{timeline.length}</span></div>
       <div className="mt-4 space-y-3 border-s border-border ps-4">
         {timelineItems.length?timelineItems.map((x,i)=><div key={i} className="relative text-sm"><span className="absolute -start-[21px] top-1.5 h-2 w-2 rounded-full bg-primary"/>{x.time_label&&<p className="text-xs font-semibold text-muted">{x.time_label}</p>}<p className="whitespace-pre-wrap break-words">{x.event}</p>{x.source&&<p className="mt-1 text-[11px] text-muted [overflow-wrap:anywhere]">{ui("Proveniência:")} {timelineSourceLabel(x.source)}</p>}</div>):<p className="text-sm text-muted">{ui("Sem eventos aceites ainda.")}</p>}
       </div>
       <div className="mt-4"><EpisodeHistoryProjection sections={['evolution']} testId="hc-projection-timeline" onOpenHistory={()=>setTab('text')}/></div>
     </aside>
   </div>
 </div>
}
