import {expect,it} from 'vitest';
import {applyFlowProposal,flowRequestSnapshot,isCurrentFlowResponse,noteRequestSnapshot,applyReviewedTestNote} from '../clinical-note/therapeuticFlow';
import type {ClinicalNotePayload,TherapeuticFlowRequest,TherapeuticFlowResponse} from '../clinical-note/types';
import {syntheticTherapeuticPlan,SYNTHETIC_THERAPY_SELECTION,syntheticTherapeuticReview} from './fixtures/therapeuticPlan';

function fixture(){
  const note={encounter:{encounter_id:'synthetic-episode',age:{years:80,months:null}},history:{chief_complaint:'SYNTHETIC_TEXT'},
    clinician_validation:{reviewed:true,reviewed_at:'synthetic-review'}} as unknown as ClinicalNotePayload;
  const request:TherapeuticFlowRequest={note,intent:{diagnosis:{label:'Synthetic diagnosis',module_id:'synthetic-module',status:'established',origin:'direct'}},context:{weight_kg:null,allergies_reviewed:true}};
  const plan=syntheticTherapeuticPlan(note,SYNTHETIC_THERAPY_SELECTION,request.context);
  const response:TherapeuticFlowResponse={blocked:false,issues:[],plan,flow:{recognized:{query:'',drug:null,age_years:80,weight_kg:null,diagnosis:null,unknown_drug_request:false},completeness:'partial_coverage'},context_note:note};
  return {request,response};
}

it('late response cannot overwrite another episode, revised clinical text or changed diagnosis',()=>{
  const {request,response}=fixture();const snapshot=flowRequestSnapshot(request);
  for(const mutate of [(r:TherapeuticFlowRequest)=>{r.note.encounter.encounter_id='other';},
    (r:TherapeuticFlowRequest)=>{r.note.history.chief_complaint='SYNTHETIC_EDIT';},
    (r:TherapeuticFlowRequest)=>{r.intent.diagnosis!.module_id='different';}]){
    const current=structuredClone(request);mutate(current);
    expect(isCurrentFlowResponse(current,snapshot)).toBe(false);
    expect(applyFlowProposal(current,snapshot,response)).toBeNull();
  }
});

it('applying current proposal preserves source note, uses one plan and clears prior reviews',()=>{
  const {request,response}=fixture();response.context_note!.therapeutic_review=syntheticTherapeuticReview();
  const result=applyFlowProposal(request,flowRequestSnapshot(request),response)!;
  expect(result.therapeutic_plan!.plan_id).toBe(response.plan!.plan_id);
  expect(result.therapeutic_review).toBeUndefined();expect(result.clinician_validation.reviewed).toBe(false);
  expect(request.note.clinician_validation.reviewed).toBe(true);
  result.therapeutic_plan!.sections.medications='SYNTHETIC_EDIT';
  expect(response.plan!.sections.medications).toBe('SYNTHETIC_MEDICATION_REGIMEN');
});

it('blocked or absent response preserves draft and does not manufacture a proposal',()=>{
  const {request,response}=fixture();expect(applyFlowProposal(request,flowRequestSnapshot(request),{...response,blocked:true})).toBeNull();
  expect(applyFlowProposal(request,flowRequestSnapshot(request),{...response,plan:null})).toBeNull();
});

it('a late reviewed calculation cannot overwrite a treatment edit or changed episode',()=>{
  const {request,response}=fixture();const original=request.note;
  original.therapeutic_plan=response.plan!;
  original.complementary_tests={laboratory:[],blood_gas:[],ecg:[],imaging:[],microbiology:[],other:[]};
  const snapshot=noteRequestSnapshot(original);
  const calculated=structuredClone(original);calculated.clinician_validation={...original.clinician_validation,reviewed:false,reviewed_at:null,
    changes_made:'Reviewed derived calculation added; prior therapeutic context requires review again.'};
  calculated.complementary_tests.other.push({kind:'calculated_result',time_label:null,provenance:'clinician_entry',source_reference:'synthetic-derived',official_report:null,
    ai_interpretation:null,findings:'DERIVED SYNTHETIC',impression:null,limitations:[],privacy_checked:false,burned_in_identifiers_checked:false});
  const edited=structuredClone(original);edited.therapeutic_plan!.sections.medications='SYNTHETIC_DOCTOR_EDIT';
  expect(applyReviewedTestNote(edited,snapshot,{blocked:false,note:calculated})).toBeNull();
  const moved=structuredClone(original);moved.encounter.encounter_id='OTHER_EPISODE';
  expect(applyReviewedTestNote(moved,snapshot,{blocked:false,note:calculated})).toBeNull();
  const accepted=applyReviewedTestNote(original,snapshot,{blocked:false,note:calculated})!;
  expect(accepted.clinician_validation.reviewed).toBe(false);
  expect(original.clinician_validation.reviewed).toBe(true);
  const wrong=structuredClone(calculated);wrong.history.chief_complaint='SYNTHETIC_UNRELATED_CHANGE';
  expect(applyReviewedTestNote(original,snapshot,{blocked:false,note:wrong})).toBeNull();
  const wrongReset=structuredClone(calculated);wrongReset.clinician_validation.changes_made='Unrelated reset';
  expect(applyReviewedTestNote(original,snapshot,{blocked:false,note:wrongReset})).toBeNull();
});
