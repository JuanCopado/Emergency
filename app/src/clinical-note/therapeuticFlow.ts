import type {ClinicalNotePayload,TherapeuticFlowRequest,TherapeuticFlowResponse} from './types';

function stable(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;
  if(value&&typeof value==='object'){
    const record=value as Record<string,unknown>;
    return `{${Object.keys(record).filter(k=>record[k]!==undefined).sort().map(k=>`${JSON.stringify(k)}:${stable(record[k])}`).join(',')}}`;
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
  return response.blocked||!response.note||noteRequestSnapshot(current)!==snapshot?null:structuredClone(response.note);
}
