/**
 * Shared, versioned interface between the free clinical history (HC-LIBRE, issue #208) and the optional disease plan
 * engine (Codex, issue #207). PROPOSED 0.2.0-draft: pending agreement with Work and the consumer before any common component consumes it.
 *
 * Direction is one-way: a plan engine MAY read this payload; the history never depends on a plan, a disease selection
 * or a plan result. The payload carries documented facts with provenance only; it never carries generated proposals.
 */
import type { ClinicalHistory, Entry, Provenance } from './clinicalHistory';
import type { ReconField, ReconFieldState } from '../factReconciliation';
import type {ClinicalDecimal} from '../../lib/clinicalNumber';
import { hashText } from '../integration/engine';

export const HC_PLAN_CONTRACT = {
  id: 'emergency.hc-libre.plan-input',
  version: '0.2.0-draft',
  /** 0.1.0-draft was NOT authorised for operational use (Work, 05/12/2026). 0.2.0-draft is a proposal: no consumer may act on it. */
  status: 'PROPOSED_PENDING_WORK_AND_CONSUMER_AGREEMENT',
  supersedes: '0.1.0-draft',
  direction: 'history->plan (read-only, optional)',
  runtime_allowed: false,
} as const;

export type FactState = 'documented' | 'unknown' | 'superseded' | 'conflicted' | 'correction_pending' | 'reconciled';
export type PlanFact = {
  fact_id: string; section: string; text: string;
  source: { batch: number; doc: string; start: number; end: number; quote: string }[];
  value: string | null; unit: string | null; date: string | null; time: string | null;
  negated: boolean; certainty: Entry['certainty']; temporality: Entry['temporality']; inferred: boolean; edited: boolean;
  state: FactState;
  /** Bilateral references: every fact of a conflict names the other facts of the same conflict. */
  conflicts_with: string[];
};
export type CriticalValue = {
  field: ReconField; state: ReconFieldState['status']; value: string | null; candidate: string | null; options: string[];
  superseded_fact_ids: string[]; fact_ids: string[]; fingerprint: string;
  /** True only after a clinician receipt bound to `fingerprint`. Even then the consumer gate below stays closed while the contract is a draft. */
  calc_allowed_by_history: boolean;
  /** Additive evidence only: the draft consumer gate remains closed. */
  numeric_observations?:{value:string;original_value:string;written:string;literal:string;doc:string;source_id:string;offset:number;quantities:ClinicalDecimal[]}[];
};
/** Why a receipt offered with the payload was not accepted. A bare version string (legacy) is never a receipt in 0.2. */
export type ReceiptRejection = 'legacy_unaccredited' | 'episode_mismatch' | 'version_mismatch' | 'hash_mismatch';
/** A clinician review is bound to the episode, the exact history version and the hash of everything reviewed. */
export type ReviewReceiptInput = { episode: string; version: string; hash: string };
export type HumanReceipt = {
  reviewed: boolean; episode: string | null; history_version: string | null; review_hash: string | null; reviewer_role: 'clinician' | null;
  rejection: ReceiptRejection | null;
};
export type HcPlanInput = {
  contract: typeof HC_PLAN_CONTRACT; history_schema: string; history_version: string;
  /** Pseudonymous episode reference generated locally (no identifiers, no persistence). */
  episode: string;
  review_hash: string;
  clinical_status: 'CLINICALLY_PENDING'; release: 'NO_GO_CLINICAL_RELEASE';
  demographics: { age: { value: string; fact_id: string; source: PlanFact['source'] }[]; sex: { value: string; fact_id: string; source: PlanFact['source'] }[] };
  facts: PlanFact[];
  labs: { fact_id: string; key: string; panel: string; value: string; unit: string | null; relative: string | null; date: string | null; time: string | null; reference: string | null; state: FactState; source: PlanFact['source']; original_value?:string;numeric_quantity?:ClinicalDecimal }[];
  studies: { fact_id: string; modality: string; label: string | null; text: string; pending: boolean; origin: 'report_text'; source: PlanFact['source'] }[];
  critical: CriticalValue[];
  open_conflicts: { code: string; material: boolean; fact_ids: string[] }[];
  receipt: HumanReceipt;
  /** Hash of the data carried (not of the receipt): a consumer detects any value changed after review. */
  content_hash: string;
};

/** Recomputed by the gate: any fact, lab, study, critical value or conflict edited after the payload was built changes it. */
export function payloadContentHash(input: Pick<HcPlanInput, 'episode' | 'history_version' | 'review_hash' | 'demographics' | 'facts' | 'labs' | 'studies' | 'critical' | 'open_conflicts'>): string {
  return hashText(JSON.stringify([input.episode, input.history_version, input.review_hash, input.demographics, input.facts, input.labs, input.studies, input.critical, input.open_conflicts]));
}

const sourceOf = (list: Provenance[]): PlanFact['source'] => list.map(entry => ({ batch: entry.batch, doc: entry.docId, start: entry.start, end: entry.end, quote: entry.quote }));
const idOf = (kind: string, provenance: Provenance[], extra = '') => `${kind}-${hashText(JSON.stringify([provenance.map(entry => [entry.docId, entry.start, entry.end]), extra]))}`;

/** Hash of everything a reviewer sees: a receipt is valid only for this exact hash and version. */
export function reviewHash(history: ClinicalHistory): string {
  return `rv-${hashText(JSON.stringify([history.version, history.sectionHashes, Object.values(history.reconciliation).map(field => [field.field, field.status, field.fingerprint, field.value])]))}`;
}

/** Pseudonymous episode reference derived from the local encounter id (no identifiers, never persisted). */
export const episodeRef = (encounter: string) => `ep-${hashText(encounter)}`;

/** Work 06/12: the legacy path (a bare version string, or a receipt without episode or hash) is never accredited. */
function receiptRejection(review: unknown, episode: string, version: string, hash: string): ReceiptRejection | null {
  if (typeof review !== 'object' || review === null) return 'legacy_unaccredited';
  const offered = review as Partial<Record<keyof ReviewReceiptInput, unknown>>;
  if (typeof offered.episode !== 'string' || typeof offered.version !== 'string' || typeof offered.hash !== 'string') return 'legacy_unaccredited';
  if (offered.episode !== episode) return 'episode_mismatch';
  if (offered.version !== version) return 'version_mismatch';
  if (offered.hash !== hash) return 'hash_mismatch';
  return null;
}

/** Payload proposed to a plan engine. Never consumed operationally while the contract is a draft (see `planInputGate`). */
export function toPlanInput(history: ClinicalHistory, review: ReviewReceiptInput | null = null, episode = 'episode-local'): HcPlanInput {
  const hash = reviewHash(history);
  const rejection = review === null ? null : receiptRejection(review, episode, history.version, hash);
  const reviewed = review !== null && rejection === null;
  const entries: Entry[] = [...Object.values(history.sections).flat(), ...history.vitals, ...history.unclassified];
  const factId = new Map(entries.map(entry => [entry.key, idOf('f', entry.provenance, entry.key)]));
  const conflictMembers = history.conflicts.map(conflict => conflict.itemKeys.map(key => factId.get(key)).filter((id): id is string => Boolean(id)));
  const stateOf = (entry: Entry): FactState => entry.unknown ? 'unknown' : entry.reconciliation?.role === 'superseded' || entry.superseded ? 'superseded'
    : entry.reconciliation?.role === 'correction_pending' ? 'correction_pending' : entry.reconciliation?.role === 'correction_confirmed' ? 'reconciled'
      : entry.reconciliation?.role === 'conflicted' ? 'conflicted' : 'documented';
  const facts = entries.map((entry): PlanFact => {
    const id = factId.get(entry.key)!;
    return {
      fact_id: id, section: entry.section, text: entry.text, source: sourceOf(entry.provenance), value: null, unit: null, date: entry.date, time: entry.time,
      negated: entry.negated, certainty: entry.certainty, temporality: entry.temporality, inferred: entry.inferred, edited: entry.edited, state: stateOf(entry),
      conflicts_with: [...new Set(conflictMembers.filter(members => members.includes(id)).flat().filter(other => other !== id))],
    };
  });
  const byItem = (keys: string[]) => keys.map(key => factId.get(key)).filter((id): id is string => Boolean(id));
  const input: Omit<HcPlanInput, 'content_hash'> = {
    contract: HC_PLAN_CONTRACT, history_schema: history.schema, history_version: history.version, episode, review_hash: hash,
    clinical_status: 'CLINICALLY_PENDING', release: 'NO_GO_CLINICAL_RELEASE',
    demographics: {
      age: history.demographics.age.map(entry => ({ value: entry.value, fact_id: idOf('age', [entry.provenance], entry.value), source: sourceOf([entry.provenance]) })),
      sex: history.demographics.sex.map(entry => ({ value: entry.value, fact_id: idOf('sex', [entry.provenance], entry.value), source: sourceOf([entry.provenance]) })),
    },
    facts,
    labs: history.labs.flatMap(row => row.values.map(value => ({ fact_id: idOf('lab', [value.provenance], `${row.key}:${value.position}`), key: row.key, panel: row.panel, value: value.value, unit: value.unit,
      relative: value.relative, date: value.date, time: value.time, reference: value.reference, state: value.replaced ? 'superseded' as const : 'documented' as const, source: sourceOf([value.provenance]),
      ...(value.numericResolution?{original_value:value.originalValue,numeric_quantity:value.numericResolution}:{}) }))),
    studies: history.studies.map(study => ({ fact_id: idOf('study', [study.provenance]), modality: study.modality, label: study.label, text: study.text, pending: study.pending, origin: 'report_text' as const, source: sourceOf([study.provenance]) })),
    critical: Object.values(history.reconciliation).filter(field => field.status !== 'absent').map(field => ({
      field: field.field, state: field.status, value: field.value, candidate: field.candidate, options: field.options, fingerprint: field.fingerprint,
      fact_ids: [...new Set(byItem(field.observations.map(observation => observation.sourceId)))], superseded_fact_ids: [...new Set(byItem(field.superseded.map(observation => observation.sourceId)))],
      calc_allowed_by_history: field.calcAllowed,
      ...(field.observations.some(observation=>observation.quantities?.length)?{numeric_observations:field.observations.filter(observation=>observation.quantities?.length).map(observation=>({
        value:observation.value,original_value:observation.originalValue??observation.value,written:observation.written,literal:observation.literal,
        doc:observation.docId,source_id:observation.sourceId,offset:observation.offset,quantities:observation.quantities!,
      }))}:{}),
    })),
    open_conflicts: history.conflicts.map(conflict => ({ code: conflict.code, material: conflict.material, fact_ids: byItem(conflict.itemKeys) })),
    receipt: { reviewed, episode: reviewed ? episode : null, history_version: reviewed ? history.version : null, review_hash: reviewed ? hash : null, reviewer_role: reviewed ? 'clinician' : null, rejection },
  };
  return { ...input, content_hash: payloadContentHash(input) };
}

/**
 * Fail-safe gate for any consumer (plan engine, legacy adapter). While the contract is a draft without the written agreement
 * of Work and of the consumer, NO calculation may be fed from it, whatever the payload says.
 */
export function planInputGate(input: HcPlanInput): { calculationsAllowed: false; reasons: string[] } {
  const reasons = ['contract_not_agreed'];
  const contract = (input as { contract?: { id?: unknown; version?: unknown } }).contract;
  if (contract?.id !== HC_PLAN_CONTRACT.id || contract?.version !== HC_PLAN_CONTRACT.version) reasons.push('unknown_contract');
  const unsourced = [...input.demographics.age, ...input.demographics.sex, ...input.facts, ...input.labs, ...input.studies]
    .some(item => !Array.isArray(item.source) || item.source.length === 0 || item.source.some(source => !source.doc || !source.quote));
  if (unsourced) reasons.push('facts_without_provenance');
  if (input.content_hash !== payloadContentHash(input)) reasons.push('content_changed_after_review');
  if (!input.receipt.reviewed || input.receipt.review_hash !== input.review_hash || input.receipt.episode !== input.episode
    || input.receipt.history_version !== input.history_version) reasons.push('no_valid_human_receipt');
  if (input.receipt.rejection) reasons.push(`receipt_rejected:${input.receipt.rejection}`);
  if (input.critical.some(field => !field.calc_allowed_by_history)) reasons.push('critical_values_unreconciled');
  if (input.open_conflicts.some(conflict => conflict.material)) reasons.push('material_conflicts_open');
  return { calculationsAllowed: false, reasons };
}
