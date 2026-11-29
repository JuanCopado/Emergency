import type {ClinicalNotePayload,TherapeuticFlowRequest,TherapeuticFlowResponse} from './types';

function stable(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;
  if(value&&typeof value==='object'){
    const record=value as Record<string,unknown>;
    return `{${Object.keys(record).filter(k=>record[k]!==undefined).sort((a,b)=>a<b?-1:a>b?1:0).map(k=>`${JSON.stringify(k)}:${stable(record[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Snapshot the actual request before awaiting. No response may replace edits. */
export function flowRequestSnapshot(request:TherapeuticFlowRequest):string{return stable(request);}

export function isCurrentFlowResponse(current:TherapeuticFlowRequest,snapshot:string):boolean{
  return flowRequestSnapshot(current)===snapshot;
}

/** Call only on deliberate apply; generation never writes over the doctor's edit. */
export function applyFlowProposal(current:TherapeuticFlowRequest,snapshot:string,response:TherapeuticFlowResponse):ClinicalNotePayload|null{
  if(response.blocked||!response.plan||!response.context_note||!isCurrentFlowResponse(current,snapshot))return null;
  const note=structuredClone(response.context_note);
  note.therapeutic_plan=structuredClone(response.plan);
  delete note.therapeutic_review;
  note.clinician_validation={...note.clinician_validation,reviewed:false,reviewed_at:null};
  return note;
}

export function flowAlertsText(response:TherapeuticFlowResponse):string{
  return (response.flow.alerts??[]).map(a=>`[${a.state}] ${a.code}: ${a.message} ${a.action}`).join('\n');
}

export function noteRequestSnapshot(note:ClinicalNotePayload):string{return stable(note);}

/** Includes treatment edits/reviews, not just report fields, to reject a late calculation. */
export function applyReviewedTestNote(current:ClinicalNotePayload,snapshot:string,response:{blocked:boolean;note:ClinicalNotePayload|null}):ClinicalNotePayload|null{
  if(response.blocked||!response.note||noteRequestSnapshot(current)!==snapshot)return null;
  const next=response.note;
  const expectedReview={...current.clinician_validation,reviewed:false,reviewed_at:null,
    changes_made:'Reviewed derived calculation added; prior therapeutic context requires review again.'};
  if(stable(next.clinician_validation)!==stable(expectedReview))return null;
  const before=current.complementary_tests;const after=next.complementary_tests;
  if(!before||!after)return null;
  for(const key of Object.keys(before) as (keyof typeof before)[]){
    if(key!=='other'&&stable(before[key])!==stable(after[key]))return null;
  }
  if(after.other.length!==before.other.length+1||stable(after.other.slice(0,-1))!==stable(before.other))return null;
  const derived=after.other.at(-1)!;
  if(derived.kind!=='calculated_result'||derived.provenance!=='clinician_entry'||derived.official_report!==null)return null;
  const restored={...next,complementary_tests:before,clinician_validation:current.clinician_validation};
  return stable(restored)!==stable(current)?null:structuredClone(next);
}
