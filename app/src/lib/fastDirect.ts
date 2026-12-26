import type { ClinicalNotePayload, TherapeuticFlowRequest } from '../clinical-note/types';

import { documentLanguage } from '../clinical-note/documentLanguage';

/**
 * Minimal note for a FAST consultation: only the age the physician confirmed and the text typed by the physician.
 * It carries no identifiers; the privacy acknowledgement is the physician's explicit confirmation, never implied.
 */
export function buildFastNote(ageYears: number | null, language: string, privacyAck: boolean): ClinicalNotePayload {
  return {
    schema_version: '1.0', language: documentLanguage(language),
    encounter: { encounter_id: 'fast-query', age: { years: ageYears, months: null }, sex: 'unknown', origin: null, transfer_status: null, functional_status: null, cognitive_status: null, living_context: null },
    history: { chief_complaint: null, present_illness: null, past_medical_history: [], past_surgical_history: [], chronic_medications: [], medication_discrepancies: [], allergies: [], social_history: null, baseline_status: null, source_reliability: null },
    timeline: [],
    exam: { vitals: [], general: null, neurologic: null, respiratory: null, cardiovascular: null, abdominal: null, skin_wounds: null, extremities: null, other: null },
    complementary_tests: { laboratory: [], blood_gas: [], ecg: [], imaging: [], microbiology: [], other: [] },
    assessment: { problem_representation: null, active_problems: [], likely_diagnoses: [], differential_diagnoses: [], must_not_miss: [], suggested_tests: [], treatment_suggestions: [], disposition: [], reassessment: [], contradictions_to_clarify: [], limitations: [] },
    clinician_validation: { reviewed: false, reviewer_role: null, reviewed_at: null, changes_made: null },
    privacy: { mode: 'clinical_pseudonymized', direct_identifiers_removed: privacyAck, free_text_screened: privacyAck, source_metadata_checked: privacyAck, burned_in_identifiers_checked: privacyAck, export_allowed: false, privacy_notes: [] },
  };
}

/**
 * Request for the existing therapeutic engine. No diagnosis is selected here; age, weight and dose travel only once the physician has confirmed them:
 * the service recognises what the text states and blocks, with a coded reason, what it cannot support.
 * Allergies are reported as not reviewed, so the service keeps its allergy coverage as not evaluable.
 */
export function fastFlowRequest(text: string, ageYears: number | null, weightKg: number | null, language: string, privacyAck: boolean, doseMcgMin: number | null = null): TherapeuticFlowRequest {
  return {
    note: buildFastNote(ageYears, language, privacyAck),
    intent: { query: text.trim() },
    context: { weight_kg: weightKg, allergies_reviewed: false },
    facts: { allergy_status: 'unknown', medication_status: 'unknown', ...(doseMcgMin !== null ? { infusion_proposal: { dose_mcg_min: doseMcgMin } } : {}) },
  };
}
