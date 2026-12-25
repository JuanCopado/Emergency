import {episodeNumber} from './episodeNumeric';
import {languageNotice} from './partialLanguage';
import {isGuideKey} from '../clinical-guides/guidePlanKeys';
import type {Draft} from '../clinical-note/draft';
import type {ClinicalNotePayload,TherapeuticPlan,TherapeuticReview} from '../clinical-note/types';
import {structureFinalText,type SectionField} from '../clinical-note/textStructuring';
import {appendProposalCollections} from '../clinical-note/finalDocument';
import {suggestTherapeuticPlan,validateTherapeuticPlan} from '../clinical-note/api';
import {hasTherapeuticReceipt,therapyReviewSnapshot} from '../clinical-note/therapeuticReview';
import {episodePlanFacts} from './episodePlanFacts';
import {documentCopy,episodePlanDocumentsCurrent,reportHeading} from './episodePlanDocuments';
import {structuredAllergies} from '../clinical-note/allergyStatus';
import {clinicalNumber} from '../lib/clinicalNumber';

// Validate both inputs before replacing the report or looking up a cached receipt.
function matchesGuideReview(note:ClinicalNotePayload,draft:Draft){
  const {encounter,discharge,adultPlanReview}=draft;
  const output=note.discharge;
  const expected=adultPlanReview?.evidenceRefs;
  const refs=note.evidence_refs;
  return !!encounter&&note.encounter.encounter_id===encounter&&
    !!output&&output.report===discharge.report&&output.instructions===discharge.instructions&&
    output.treatment===discharge.treatment&&output.follow_up===discharge.followUp&&
    output.warning_signs===discharge.warningSigns&&
    !!expected?.length&&refs?.length===expected.length&&
    expected.every(({catalog,id},i)=>refs[i]?.catalog===catalog&&refs[i]?.id===id);
}

/** Physician-supplied manual plan, not a claim that the backend generated/verified these doses. */
export function candidateExportProjection(note:ClinicalNotePayload,draft:Draft,labels:Partial<Record<SectionField,string>>){
  if(!episodePlanDocumentsCurrent(draft)||note.therapeutic_plan)throw new Error('El plan conjunto necesita nueva revisión o ya existe otro plan estructurado.');
  if(!note.clinician_validation.reviewed||!note.privacy.direct_identifiers_removed||!note.privacy.free_text_screened)throw new Error('Completa revisión médica y privacidad antes de exportar.');
  // The same episode the clinician reviewed, with its confirmations: without them a confirmed weight would be lost here.
  const patient=episodePlanFacts({...draft,episodeId:draft.encounter,sourceRevision:draft.planFactSourceRevision,reconciliationReceipts:draft.planFactReceipts}),review=draft.adultPlanReview!,docs=draft.adultPlanDocuments!;
  const partial=isGuideKey(review.condition);
  if(partial&&!matchesGuideReview(note,draft))
    throw new Error('El episodio, el alta o las fuentes no coinciden con la revisión de la propuesta. Vuelve a revisar la nota.');
  if(!review.medicationSafetyReviewed||!review.reviewedActionIds?.length)throw new Error('Revisa las actuaciones y confirma la seguridad de la medicación del conjunto antes de exportar.');
  const ageYears=episodeNumber(patient,'age');
  if(!patient.values.age||!Number.isFinite(ageYears)||ageYears<18||patient.blocking||patient.conflicts.length)throw new Error('Datos del episodio sin aclarar.');
  // Preserve the original quantity and unit. The guide's derived years are not
  // a replacement for the months which were reviewed in the source episode.
  const ageMonths=patient.numericEntries?.ageMonths;
  const age=ageMonths?{years:null,months:clinicalNumber(ageMonths,{unit:'months',minimum:'0',maximum:'1440'})}:{years:ageYears,months:null};
  const {numeric_provenance:previousAgeProvenance,...encounter}=note.encounter;
  const ageProvenance=ageMonths?{months:ageMonths}:patient.numericEntries?.age?{years:patient.numericEntries.age}:
    note.encounter.age.years===ageYears&&note.encounter.age.months===null?previousAgeProvenance:undefined;
  const sections=structureFinalText(draft.workspaceFinal,labels);
  const text=(field:SectionField)=>sections.filter(s=>s.field===field).map(s=>s.body.trim()).filter(Boolean).join('\n');
  const copy=documentCopy(note.language);
  const unassigned=text('unassigned');
  const hpi=[text('hpi')||note.history.present_illness,unassigned?`${copy.projection.unassigned}:\n${unassigned}`:''].filter(Boolean).join('\n\n');
  const list=(s:string)=>s.split(/\r?\n/u).map(v=>v.trim()).filter(Boolean);
  const medications=text('meds')||patient.meds,allergies=text('allergies')||patient.allergies;
  const collections=appendProposalCollections({reports:note.complementary_tests,timeline:note.timeline},sections).next;

  // The export follows the note. The separate UI warning stays in the interface.
  const target=note.language.split('-')[0]??'en';
  const notice=languageNotice[target]??languageNotice.en;
  // Document label only. Keep the reviewed clinical content and its receipt intact.
  const origin=target==='es'?'Propuesta parcial original en español [es].':
    [notice,'Original: ES | Translation: pending | Target: '+target].filter(Boolean).join('\n');
  const documented=partial?origin+'\n'+review.text:review.text;
  const cleanPlan=[docs.parts.plan.base,documented].filter(Boolean).join('\n\n');
  const cleanReport=[docs.parts.report.base,reportHeading(note.language,partial)+'\n'+documented].filter(Boolean).join('\n\n');
  const projected:ClinicalNotePayload={...note,
    encounter:{...encounter,age,...(ageProvenance?{numeric_provenance:ageProvenance}:{})},
    history:{...note.history,chief_complaint:text('chief')||note.history.chief_complaint,present_illness:hpi||null,
      past_medical_history:text('pmh')?list(text('pmh')):note.history.past_medical_history,
      chronic_medications:medications?list(medications).map(name=>({name,dose:null,schedule:null,source:'clinician_entry'})):note.history.chronic_medications,
      ...(allergies?structuredAllergies(list(allergies),substance=>({substance,class:null,reaction:null,severity:null,confirmed:null})):{})},
    exam:{...note.exam,general:text('exam')||note.exam.general},
    complementary_tests:collections.reports,timeline:collections.timeline,
    assessment:{...note.assessment,active_problems:text('problems')?list(text('problems')):note.assessment.active_problems},
    ...(note.discharge?{discharge:{...note.discharge,report:cleanReport}}:{})};
  return {note:projected,selection:{label:`${partial?copy.partial:copy.reviewed} · ${review.title}`.slice(0,200),module_id:null,selection:'manual' as const},
    context:{...(patient.numericEntries?.weight?{numeric_provenance:{weight_kg:patient.numericEntries.weight}}:{}),weight_kg:patient.values.weight?episodeNumber(patient,'weight'):null,allergies_reviewed:review.medicationSafetyReviewed},
    confirmations:{individualized:true,medication_safety_reviewed:review.medicationSafetyReviewed},
    sections:{initial_actions:partial?origin+'\n'+copy.projection.simulation:copy.projection.combined,
      medications:cleanPlan,monitoring:copy.projection.monitoring,
      reassessment:copy.projection.reassessment,disposition:copy.projection.disposition}};
}

export function createCandidateExportBridge(){
  let cached:{key:string;plan:TherapeuticPlan;review:TherapeuticReview}|null=null;
  return {clear:()=>{cached=null;},prepare:async(note:ClinicalNotePayload,draft:Draft,labels:Partial<Record<SectionField,string>>)=>{
    const p=candidateExportProjection(note,draft,labels);
    const key=JSON.stringify({revision:draft.adultPlanRevision,case:therapyReviewSnapshot(p.note),selection:p.selection,context:p.context,sections:p.sections,actions:draft.adultPlanReview?.reviewedActionIds});
    if(cached?.key===key)return {...p.note,therapeutic_plan:cached.plan,therapeutic_review:cached.review};
    const suggested=await suggestTherapeuticPlan(p.note,p.selection,p.context);
    if(suggested.blocked||!suggested.plan)throw new Error(suggested.issues.map(i=>i.message).join(' · ')||'No se pudo preparar la revisión de esta versión.');
    const plan={...suggested.plan,sections:p.sections};
    // Reuse the real server workflow. Generation metadata/source refs remain untouched;
    // the receipt explicitly records an edited, physician-supplied manual plan.
    const candidate={...p.note,therapeutic_plan:plan};
    const checked=await validateTherapeuticPlan(candidate,p.confirmations);
    if(checked.blocked||!hasTherapeuticReceipt(checked.review))throw new Error(checked.issues.map(i=>i.message).join(' · ')||'Revisión terapéutica no confirmada por el servicio local.');
    cached={key,plan,review:checked.review};
    return {...candidate,therapeutic_review:checked.review};
  }};
}
