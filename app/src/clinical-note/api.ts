import { documentDisplay } from '../lib/displayDecimal';
import { verifiedExport } from '../lib/verifiedExport';
import type { ClinicalNotePayload, DiagnosticApiResponse, InterpretationFields, PreparedUpload, TherapeuticConfirmations, TherapeuticPlan, TherapeuticReview, TherapeuticSections, TherapyCatalogEntry, TherapyContext, TherapyIssue, TherapySelection, TherapeuticFlowRequest, TherapeuticFlowResponse, TherapeuticFlow, TestReportReference, TestCalculatorId, TestCalculationCandidate, ReviewedTestValues, ReviewedTestResult } from './types';
import { localRevisionHeaders } from '../lib/individualTransport';

const API_BASE=(import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/,'');

/** The service could not be reached or did not answer in time. No clinical content is attached. */
export type ConnectionFailure='network'|'timeout';
export class ClinicalApiConnectionError extends Error{
  constructor(readonly failure:ConnectionFailure){
    super(failure==='timeout'?'clinical API request timed out':'clinical API unreachable');
    this.name='ClinicalApiConnectionError';
  }
}
/** An authoritative HTTP rejection, distinct from transport failure. */
export class ClinicalApiResponseError extends Error {
  constructor(readonly status:number,message:string,readonly code:string|null=null){
    super(message);
    this.name='ClinicalApiResponseError';
  }
}
// Deterministic calls are bounded; the provider call must outlast the server's own provider timeout (max 180 s)
// so the client never gives up while the server may still be forwarding the image.
export const REQUEST_TIMEOUT_MS=60_000;
export const PROVIDER_TIMEOUT_MS=200_000;

async function postJson<T>(path:string, body:unknown, timeoutMs:number=REQUEST_TIMEOUT_MS):Promise<T>{
  const serialized=JSON.stringify(body); // a serialization TypeError is a bug, not a connection failure
  const controller=new AbortController();
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
  try{
    const response=await fetch(`${API_BASE}${path}`,{
      method:'POST',
      headers:{'Content-Type':'application/json',...localRevisionHeaders()},
      cache:'no-store',
      body:serialized,
      signal:controller.signal,
    });
    const payload=await response.json().catch(error=>{
      // A failed body read after HTTP 200 is never a clinical result.
      if(timedOut || error instanceof TypeError) throw error;
      throw new Error('Invalid backend response');
    });
    if(!response.ok) throw new ClinicalApiResponseError(
      response.status,
      typeof payload?.error==='string'?payload.error:`Clinical-note API error ${response.status}`,
      typeof payload?.error_code==='string'?payload.error_code:typeof payload?.code==='string'?payload.code:null,
    );
    return payload as T;
  }catch(error){
    // Server answers keep their original error; nothing is retried here.
    if(timedOut) throw new ClinicalApiConnectionError('timeout');
    if(error instanceof TypeError) throw new ClinicalApiConnectionError('network');
    throw error;
  }finally{
    clearTimeout(timer);
  }
}

export function arrayBufferToBase64(buffer:ArrayBuffer){
  const bytes=new Uint8Array(buffer);
  let binary='';
  const chunk=0x8000;
  for(let i=0;i<bytes.length;i+=chunk){
    binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+chunk,bytes.length)));
  }
  return btoa(binary);
}

export async function prepareClinicalUpload(file:File,explicitKind?:string){
  if(file.size>12*1024*1024) throw new Error('Ficheiro superior ao limite de 12 MB.');
  const content_base64=arrayBufferToBase64(await file.arrayBuffer());
  return postJson<PreparedUpload>('/api/clinical-note/upload/prepare',{
    filename:file.name,mime_type:file.type || 'application/octet-stream',content_base64,explicit_kind:explicitKind,
  });
}

export async function interpretClinicalUpload(
  file:File,
  prepared:PreparedUpload,
  privacyChecked:boolean,
  burnedInIdentifiersChecked:boolean,
){
  if(file.size>12*1024*1024) throw new Error('Ficheiro superior ao limite de 12 MB.');
  const content_base64=arrayBufferToBase64(await file.arrayBuffer());
  return postJson<{prepared:PreparedUpload;review_required:boolean;persisted:false}>(
    '/api/clinical-note/upload/interpret',{
      prepared,content_base64,
      privacy_checked:privacyChecked,
      burned_in_identifiers_checked:burnedInIdentifiersChecked,
    },PROVIDER_TIMEOUT_MS);
}

export async function acceptClinicalUpload(
  note:ClinicalNotePayload,
  prepared:PreparedUpload,
  clinicianEdit:Partial<InterpretationFields> & {time_label?:string|null},
  privacyChecked:boolean,
  burnedInIdentifiersChecked:boolean,
){
  return postJson<{note:ClinicalNotePayload}>('/api/clinical-note/upload/accept',{
    note,prepared,clinician_edit:clinicianEdit,
    privacy_checked:privacyChecked,
    burned_in_identifiers_checked:burnedInIdentifiersChecked,
  });
}

// HC-EXPORT-SERVER (Work retest C1): the server attests the reviewed history text, its version/hash and the exact text
// appended after it; export refuses any other text.
export async function attestHistoryReview(body:{reviewed_text:string;version:string;hash:string;report:string}){
  const result=await postJson<unknown>('/api/clinical-note/history-review/attest',body);
  // The server verifies the binding. Never use a malformed reply to enable export.
  if(!reviewObject(result)||Object.keys(result).length!==1||
     typeof result.attestation!=='string'||!/^[0-9a-f]{64}$/.test(result.attestation)){
    throw new Error('Invalid backend response');
  }
  return {attestation:result.attestation};
}

function reviewObject(value:unknown):value is Record<string,unknown>{
  return value!==null&&typeof value==='object'&&!Array.isArray(value);
}

function validFinding(value:unknown):value is {severity:string;code:string;message:string}{
  return reviewObject(value)&&
    (value.severity==='STOP'||value.severity==='ALERT'||value.severity==='CAUTION')&&
    typeof value.code==='string'&&value.code.trim().length>0&&
    typeof value.message==='string'&&value.message.trim().length>0;
}

export async function preflightClinicalNote(note:ClinicalNotePayload){
  const result=await postJson<unknown>('/api/clinical-note/preflight',{note});
  if(!reviewObject(result)||Object.keys(result).length!==2||typeof result.blocked!=='boolean'||
     !Array.isArray(result.findings)||!result.findings.every(validFinding)||
     result.blocked!==result.findings.some(finding=>finding.severity==='STOP')){
    throw new Error('Invalid backend response');
  }
  return {blocked:result.blocked,findings:result.findings};
}

export async function analyzeClinicalNote(note:ClinicalNotePayload){
  return postJson<DiagnosticApiResponse>('/api/clinical-note/analyze',{note});
}

export async function getTherapyCatalog() {
  return postJson<{ modules: TherapyCatalogEntry[] }>('/api/clinical-note/therapy/catalog', {});
}

export async function suggestTherapeuticPlan(note: ClinicalNotePayload, selection: TherapySelection, context: TherapyContext) {
  return postJson<{ blocked: boolean; issues: TherapyIssue[]; plan: TherapeuticPlan | null }>(
    '/api/clinical-note/therapy/suggest', { note, selection, context });
}

export async function validateTherapeuticPlan(note: ClinicalNotePayload, confirmations: TherapeuticConfirmations) {
  return postJson<{ blocked: boolean; issues: TherapyIssue[]; review: TherapeuticReview | null }>(
    '/api/clinical-note/therapy/validate', { note, confirmations });
}

export async function generateTherapeuticFlow(request:TherapeuticFlowRequest){
  return postJson<TherapeuticFlowResponse>('/api/clinical-note/therapy/flow',request);
}

export async function previewTherapeuticFlow(note:ClinicalNotePayload){
  return postJson<{blocked:boolean;reviewed:boolean;issues:TherapyIssue[];sections:{title:string;lines:string[]}[];text:string;current_source_updates?:TherapeuticFlow['source_updates']}>(
    '/api/clinical-note/therapy/preview',{note});
}

export async function prepareTestCalculation(note:ClinicalNotePayload,report:TestReportReference,calculator:TestCalculatorId='anion-gap'){
  return postJson<{blocked:boolean;issues:TherapyIssue[];candidate:TestCalculationCandidate|null}>(
    '/api/clinical-note/therapy/tests/prepare',{note,report,calculator});
}

export async function calculateReviewedTest(note:ClinicalNotePayload,candidate:TestCalculationCandidate,review:{confirmed:true;values?:ReviewedTestValues}){
  return postJson<{blocked:boolean;issues:TherapyIssue[];result:ReviewedTestResult|null;note:ClinicalNotePayload|null}>(
    '/api/clinical-note/therapy/tests/calculate',{note,candidate,review});
}

export type DischargeTemplate={template_id:string;label:string;module_ids:string[];suggested:boolean;excluded_line_ids:string[];
  lines:{line_id:string;field:'instructions'|'follow_up'|'warning_signs';text:string;evidence_path:string}[]};
export async function getDischargeTemplates(language:'es'|'en'|'pt'|'zh',moduleId:string|null){
  return postJson<{templates:DischargeTemplate[]}>('/api/clinical-note/discharge/templates',{language,...(moduleId?{module_id:moduleId}:{})});
}

export type ExportDocument='full'|'professional'|'patient'|'professional-report';
export type PlanCourseTransfer = { field:keyof TherapeuticSections; source_text:string; evolution:string[] };
export async function exportClinicalNote(note:ClinicalNotePayload,format:'docx'|'pdf'|'json',document:ExportDocument='full',planCourseTransfer?:PlanCourseTransfer){
  const body={note,format,...documentDisplay(note.language ?? '',format),...(document==='full'?{}:{document}),
    ...(planCourseTransfer&&(document==='full'||document==='professional')&&format!=='json'?{plan_course_transfer:planCourseTransfer}:{})};
  const raw=JSON.stringify(body);
  const result=await postJson<unknown>('/api/clinical-note/export',body);
  return verifiedExport(raw,result,format,document==='full'?'clinical-note':'clinical-note-'+document);
}

export function downloadBlob(filename:string,blob:Blob){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),0);
}

export type GuidelineLifecycle={schema:string;monitoring:{automatic_monitor_active:boolean;state:string;documented_checks:{last_global_review:string|null;latest_module_check:string|null}};
  events:unknown[];pending_review_events:unknown[];dependencies:{source_id:string;current_status:string;affected_modules:string[];affected_rules:string[]}[];
  clinical_content_mutated:boolean;last_checked_mutated:boolean};
export async function getGuidelineLifecycle(language:'es'|'en'|'pt'|'zh'){
  return postJson<GuidelineLifecycle>('/api/clinical-note/guidelines/lifecycle',{language});
}
