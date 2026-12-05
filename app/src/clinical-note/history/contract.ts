/**
 * Shared, versioned interface between the free clinical history (HC-LIBRE, issue #208) and the optional disease plan
 * engine (Codex, issue #207). PROPOSED: pending agreement with Work before any common component consumes it.
 *
 * Direction is one-way: a plan engine MAY read this payload; the history never depends on a plan, a disease selection
 * or a plan result. The payload carries documented facts with provenance only; it never carries generated proposals.
 */
import type { ClinicalHistory, Entry } from './clinicalHistory';

export const HC_PLAN_CONTRACT = {
  id: 'emergency.hc-libre.plan-input',
  version: '0.1.0-draft',
  status: 'PROPOSED_PENDING_WORK_AGREEMENT',
  direction: 'history->plan (read-only, optional)',
  runtime_allowed: false,
} as const;

type Fact = { text: string; section: string; negated: boolean; temporality: Entry['temporality']; certainty: Entry['certainty']; inferred: boolean; provenance: { batch: number; start: number; end: number }[] };
export type HcPlanInput = {
  contract: typeof HC_PLAN_CONTRACT; history_schema: string; history_version: string;
  clinical_status: 'CLINICALLY_PENDING'; release: 'NO_GO_CLINICAL_RELEASE';
  demographics: { age: string[]; sex: string[] };
  facts: Record<string, Fact[]>;
  labs: { key: string; panel: string; values: { value: string; unit: string | null; relative: string | null; date: string | null; time: string | null; reference: string | null }[] }[];
  studies: { modality: string; label: string | null; text: string; origin: 'report_text' }[];
  open_conflicts: { code: string; material: boolean }[];
  /** Always false: the consumer must not treat this payload as reviewed until the clinician signs the history. */
  clinician_reviewed: boolean;
};

const fact = (entry: Entry): Fact => ({
  text: entry.text, section: entry.section, negated: entry.negated, temporality: entry.temporality, certainty: entry.certainty, inferred: entry.inferred,
  provenance: entry.provenance.map(source => ({ batch: source.batch, start: source.start, end: source.end })),
});

/** Payload a plan engine may consume. `reviewedVersion` must equal the history version for `clinician_reviewed`. */
export function toPlanInput(history: ClinicalHistory, reviewedVersion: string | null = null): HcPlanInput {
  return {
    contract: HC_PLAN_CONTRACT, history_schema: history.schema, history_version: history.version,
    clinical_status: 'CLINICALLY_PENDING', release: 'NO_GO_CLINICAL_RELEASE',
    demographics: { age: [...new Set(history.demographics.age.map(entry => entry.value))], sex: [...new Set(history.demographics.sex.map(entry => entry.value))] },
    facts: Object.fromEntries([...Object.entries(history.sections).map(([id, entries]) => [id, entries.map(fact)]), ['vitals', history.vitals.map(fact)]]),
    labs: history.labs.map(row => ({ key: row.key, panel: row.panel, values: row.values.filter(value => !value.replaced).map(value => ({ value: value.value, unit: value.unit, relative: value.relative, date: value.date, time: value.time, reference: value.reference })) })),
    studies: history.studies.map(study => ({ modality: study.modality, label: study.label, text: study.text, origin: 'report_text' })),
    open_conflicts: history.conflicts.map(conflict => ({ code: conflict.code, material: conflict.material })),
    clinician_reviewed: reviewedVersion !== null && reviewedVersion === history.version,
  };
}
