import { unreadNumberText } from './narrativeNumberError';
import { THERAPY_COPY } from './therapyCopy';
import type { FlowAlert, TherapeuticFlow, TherapeuticFlowResponse } from './types';

type Copy = typeof THERAPY_COPY.en;
export type DoseToConfirm = NonNullable<TherapeuticFlow['dose_to_confirm']>;

const alertTitles = {
  ALLERGIES_DOCUMENTED: 'alertTitleAllergiesDocumented',
  ALLERGY_COVERAGE: 'alertTitleAllergyCoverage',
  INTERACTION_COVERAGE: 'alertTitleInteractionCoverage',
  EXACT_MEDICATION_DUPLICATE: 'alertTitleExactMedicationDuplicate',
  TESTS_PENDING_REVIEW: 'alertTitleTestsPendingReview',
  COEXISTING_RECONCILIATION_REQUIRED: 'alertTitleCoexistingReconciliation',
  AHF_PHENOTYPE_REQUIRED: 'alertTitleAhfPhenotype',
  ACS_REPERFUSION_SELECTION: 'alertTitleAcsReperfusion',
  ISOPRENALINE_PRODUCT_REVIEW: 'alertTitleIsoprenalineProduct',
} as const satisfies Record<string, keyof Copy>;

const alertTextKeys = {
  ALLERGIES_DOCUMENTED: ['alertAllergiesDocumentedMessage', 'alertAllergiesDocumentedAction'],
  ALLERGY_COVERAGE: ['alertAllergyCoverageMessage', 'alertAllergyCoverageAction'],
  INTERACTION_COVERAGE: ['alertInteractionCoverageMessage', 'alertInteractionCoverageAction'],
  EXACT_MEDICATION_DUPLICATE: ['alertExactMedicationDuplicateMessage', 'alertExactMedicationDuplicateAction'],
  TESTS_PENDING_REVIEW: ['alertTestsPendingReviewMessage', 'alertTestsPendingReviewAction'],
  COEXISTING_RECONCILIATION_REQUIRED: ['alertCoexistingReconciliationMessage', 'alertCoexistingReconciliationAction'],
} as const satisfies Record<string, readonly [keyof Copy, keyof Copy]>;

const testKindKeys = {
  laboratory_report: 'testsKindLaboratory',
  blood_gas: 'testsKindBloodGas',
  ecg: 'testsKindEcg',
  xray: 'testsKindXray',
  ct: 'testsKindCt',
  pocus: 'testsKindPocus',
  microbiology: 'testsKindMicrobiology',
  skin_wound: 'testsKindSkinWound',
  other_image: 'testsKindOtherImage',
  pdf_document: 'testsKindPdf',
  clinical_note_text: 'testsKindClinicalNote',
  calculated_result: 'testsKindCalculatedResult',
} as const satisfies Record<string, keyof Copy>;

const testProvenanceKeys = {
  clinician_entry: 'testsProvenanceClinician',
  official_report: 'testsProvenanceOfficialReport',
  laboratory_system: 'testsProvenanceLaboratorySystem',
  patient_or_family_report: 'testsProvenancePatientOrFamily',
  ai_image_interpretation: 'testsProvenanceAiImage',
  ai_document_extraction: 'testsProvenanceAiDocument',
  external_record: 'testsProvenanceExternal',
  device_measurement: 'testsProvenanceDevice',
} as const satisfies Record<string, keyof Copy>;

function labelFor(value: string, keys: Readonly<Record<string, keyof Copy>>, c: Copy): string {
  return Object.hasOwn(keys, value) ? c[keys[value]!] : value;
}

export function alertTitle(code: string, c: Copy): string {
  return Object.hasOwn(alertTitles, code) ? labelFor(code, alertTitles, c) : c.alertTitle;
}

export function alertSeverityText(severity: string, c: Copy): string {
  if (severity === 'STOP') return c.alertSeverityStop;
  if (severity === 'REVIEW') return c.alertSeverityReview;
  return severity;
}

/** Match both complete app-owned strings before translating. Dynamic names and changed server wording stay verbatim. */
export function localizedAlertText(alert: FlowAlert, c: Copy): { message: string; action: string } | null {
  if (alert.severity !== 'REVIEW' || !Object.hasOwn(alertTextKeys, alert.code)) return null;
  const [messageKey, actionKey] = alertTextKeys[alert.code as keyof typeof alertTextKeys];
  const original = THERAPY_COPY.en;
  if (alert.message !== original[messageKey] || alert.action !== original[actionKey]) return null;
  if (c[messageKey] === alert.message && c[actionKey] === alert.action) return null;
  return { message: c[messageKey], action: c[actionKey] };
}

/** Clarify the general action on the exact clear result without changing the engine's instructions or coverage. */
export function alertActionContext(alert: FlowAlert, c: Copy): string | null {
  if (alert.code !== 'EXACT_MEDICATION_DUPLICATE' || alert.severity !== 'REVIEW' || alert.state !== 'clear_within_coverage') return null;
  const original = THERAPY_COPY.en;
  return alert.message === original.alertExactMedicationDuplicateMessage && alert.action === original.alertExactMedicationDuplicateAction
    ? c.alertDuplicateClearActionContext : null;
}

export function testKindText(kind: string, c: Copy): string {
  return labelFor(kind, testKindKeys, c);
}

export function testProvenanceText(provenance: string, c: Copy): string {
  return labelFor(provenance, testProvenanceKeys, c);
}

/** An issue as the service words it; the request to write the dose or the weight again is said in the language of the screen. */
export const issueText = (issue: { code: string; message: string }, c: Copy, language: string | undefined): string => issue.code === 'FLOW_DOSE_REWRITE_REQUIRED' ? c.flowDoseRewrite
  : issue.code === 'FLOW_WEIGHT_REWRITE_REQUIRED' ? unreadNumberText(language) : issue.message;

/** The dose of a refused request that only lacks the physician's confirmation; null otherwise. */
export function doseToConfirm(response: TherapeuticFlowResponse): DoseToConfirm | null {
  return response.blocked && response.issues.some(issue => issue.code === 'FLOW_DOSE_CONFIRMATION_REQUIRED') ? response.flow.dose_to_confirm ?? null : null;
}
