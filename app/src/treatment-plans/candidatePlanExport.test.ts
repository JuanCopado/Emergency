import {emptyState} from '../clinical-note/integration/engine';
import {beforeEach,it,expect,vi} from 'vitest';
import rawNote from '../test/fixtures/candidate-export-note.json';
import type {ClinicalNotePayload} from '../clinical-note/types';
import type {Draft} from '../clinical-note/draft';
import {suggestTherapeuticPlan,validateTherapeuticPlan} from '../clinical-note/api';
import {syntheticTherapeuticPlan,syntheticTherapeuticReview} from '../test/fixtures/therapeuticPlan';
import {synchronizeEpisodePlanDocuments} from './episodePlanDocuments';
import {candidateExportProjection,createCandidateExportBridge} from './candidatePlanExport';
import {PARTIAL_LANGUAGE_NOTICE} from './partialLanguageNotice';
vi.mock('../clinical-note/api',()=>({suggestTherapeuticPlan:vi.fn(),validateTherapeuticPlan:vi.fn()}));
function fixture(allergyLine='Alergias: Penicilina',condition='synthetic'){
 const note=structuredClone(rawNote) as ClinicalNotePayload;
 note.privacy.direct_identifiers_removed=true;note.privacy.free_text_screened=true;
 note.clinician_validation.reviewed=true;
 const draft={adultPlanReview:null,adultPlanRevision:1,adultPlanDocuments:null,adultPlanDrafts:{},
  age:'35',ageUnit:'years',therapyWeight:'70',allergies:'',meds:'',integration:emptyState(),vitalSets:[],
  workspaceText:`Paciente de 35 años, 70 kg\nEnfermedad actual: HISTORIA SINTÉTICA\n${allergyLine}\nMedicación habitual: Metformina 500 mg cada 12 h`,
  workspaceFinal:'',workspaceFinalOrigin:null,workspaceFinalEdited:false,plan:'',chief:'',hpi:'',pmh:'',exam:'',problems:'',
  discharge:{report:'',instructions:'INSTRUCCIONES SINTÉTICAS',treatment:'',followUp:'',warningSigns:''},clinicianReviewed:false,therapeuticReview:null,therapyValidatedSnapshot:null} as unknown as Draft;
 const review={condition,title:'SYNTHETIC',text:'Tratamiento sintético\nDOSE_SYNTHETIC\nFuente: https://example.invalid/source',revision:1,stale:false,reviewedActionIds:['treatment:synthetic'],medicationSafetyReviewed:true as const};
 const d=synchronizeEpisodePlanDocuments(draft,{...draft,adultPlanReview:review});
 note.discharge={report:d.discharge.report,instructions:d.discharge.instructions,treatment:'',follow_up:'',warning_signs:''};
 return {note,draft:d};
}
beforeEach(()=>{
 vi.resetAllMocks();
 // Unit stubs are explicitly synthetic; the browser test obtains real signed receipts.
 vi.mocked(suggestTherapeuticPlan).mockImplementation(async(n,s,c)=>({blocked:false,issues:[],plan:syntheticTherapeuticPlan(n,s,c)}));
 vi.mocked(validateTherapeuticPlan).mockResolvedValue({blocked:false,issues:[],review:syntheticTherapeuticReview('edited')});
});
it('exports the authored final-note fields, exact complete treatment and sources as a manual plan, without inventing canonical source refs',()=>{
 const{note,draft}=fixture();const p=candidateExportProjection(note,draft,{});
 expect(p.note.encounter.age.years).toBe(35);expect(p.context.weight_kg).toBe(70);
 expect(p.note.history.present_illness).toContain('HISTORIA SINTÉTICA');expect(p.note.history.allergies[0]?.substance).toBe('Penicilina');expect(p.note.history.allergy_status).toBe('documented');
 expect(p.sections.medications).toContain('DOSE_SYNTHETIC');expect(p.sections.medications).toContain('https://example.invalid/source');
 expect(p.note.discharge?.report).toContain('DOSE_SYNTHETIC');expect(p.note.discharge?.instructions).toBe('INSTRUCCIONES SINTÉTICAS');expect(p.note.discharge?.treatment).toBe('');
 expect(p.selection.module_id).toBeNull();expect(p.selection.selection).toBe('manual');expect(p.note.discharge?.report).not.toContain('Fin de la propuesta terapéutica revisada.');
});
it('C47: «Alergias: no conocidas.» se proyecta como none_known con el literal, nunca como sustancia',()=>{
 const{note,draft}=fixture('Alergias: no conocidas.');
 const h=candidateExportProjection(note,draft,{}).note.history;
 expect(h.allergies).toEqual([]);expect(h.allergy_status).toBe('none_known');expect(h.allergy_statement).toBe('no conocidas.');
});
it('calls real-workflow APIs in order and reuses the receipt only for the same reviewed version',async()=>{
 const{note,draft}=fixture();const bridge=createCandidateExportBridge();
 const first=await bridge.prepare(note,draft,{});await bridge.prepare(note,draft,{});
 expect(suggestTherapeuticPlan).toHaveBeenCalledTimes(1);expect(validateTherapeuticPlan).toHaveBeenCalledTimes(1);
 expect(first.therapeutic_review?.mode).toBe('edited');
 const submitted=vi.mocked(validateTherapeuticPlan).mock.calls[0]![0];
 expect(vi.mocked(validateTherapeuticPlan).mock.calls[0]![1].medication_safety_reviewed).toBe(true);
 expect(submitted.therapeutic_plan?.generation_token).toBe('synthetic-generation-token');expect(submitted.therapeutic_plan?.sections.medications).toContain('DOSE_SYNTHETIC');
 const changed={...draft,adultPlanRevision:3,adultPlanReview:{...draft.adultPlanReview!,revision:3}};
 await bridge.prepare(note,changed,{});expect(validateTherapeuticPlan).toHaveBeenCalledTimes(2);
});
it('refuses stale records, unreviewed notes, uncleared privacy and an existing different structured plan',()=>{
 const{note,draft}=fixture();expect(()=>candidateExportProjection(note,{...draft,adultPlanReview:{...draft.adultPlanReview!,stale:true}},{})).toThrow();
 expect(()=>candidateExportProjection({...note,clinician_validation:{...note.clinician_validation,reviewed:false}},draft,{})).toThrow();
 expect(()=>candidateExportProjection({...note,privacy:{...note.privacy,free_text_screened:false}},draft,{})).toThrow();
 const p=syntheticTherapeuticPlan(note,{label:'OTHER',module_id:null,selection:'manual'},{weight_kg:70,allergies_reviewed:true});
 expect(()=>candidateExportProjection({...note,therapeutic_plan:p},draft,{})).toThrow();
});
it('does not issue an export-ready note after a service rejection or a receipt missing its token',async()=>{
 const{note,draft}=fixture();vi.mocked(suggestTherapeuticPlan).mockResolvedValueOnce({blocked:true,issues:[],plan:null});
 await expect(createCandidateExportBridge().prepare(note,draft,{})).rejects.toThrow();expect(validateTherapeuticPlan).not.toHaveBeenCalled();
 vi.mocked(validateTherapeuticPlan).mockResolvedValueOnce({blocked:false,issues:[],review:{...syntheticTherapeuticReview(),validation_token:''}});
 await expect(createCandidateExportBridge().prepare(note,draft,{})).rejects.toThrow();
});

it('refuses an old local receipt with no affirmative per-action medication review',async()=>{
 const{note,draft}=fixture();
 const incomplete={...draft,adultPlanReview:{...draft.adultPlanReview!,medicationSafetyReviewed:undefined}};
 await expect(createCandidateExportBridge().prepare(note,incomplete,{})).rejects.toThrow(/seguridad de la medicación/);
 expect(suggestTherapeuticPlan).not.toHaveBeenCalled();
});
it.each([['en','en'],['pt-PT','pt'],['zh','zh']] as const)('L1 · la propuesta parcial exportada en %s lleva el aviso de idioma sin alterar el texto revisado',(language,code)=>{
 const{note,draft}=fixture(undefined,'cns-infection');note.language=language;
 const p=candidateExportProjection(note,draft,{});const notice=PARTIAL_LANGUAGE_NOTICE[code];
 const review=draft.adultPlanReview!.text;
 for(const text of [p.sections.initial_actions,p.sections.medications,p.note.discharge!.report]){
  expect(text).toContain(notice);
 }
 expect(p.sections.medications).toContain(`${notice}\n${review}`);
 expect(p.note.discharge!.report).toContain(`${notice}\n${review}`);
 expect(draft.adultPlanReview!.text).toBe(review);
});
it('L1 · sin aviso en español ni en un plan conjunto que no es propuesta parcial',()=>{
 const notices=Object.values(PARTIAL_LANGUAGE_NOTICE);
 const spanish=fixture(undefined,'cns-infection');spanish.note.language='es-ES';
 const joint=fixture();joint.note.language='en';
 for(const{note,draft}of[spanish,joint]){
  const p=candidateExportProjection(note,draft,{});
  const all=[p.sections.initial_actions,p.sections.medications,p.note.discharge!.report].join('\n');
  for(const n of notices)expect(all).not.toContain(n);
 }
});
