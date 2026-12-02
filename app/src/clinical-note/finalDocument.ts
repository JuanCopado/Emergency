import { planFinalReplace, type FinalNoteField, type FinalNoteValues, type SectionField } from './textStructuring';
import { therapySourceSnapshot } from './therapeuticReview';
import type { ClinicalNotePayload, ReportItem, TherapeuticPlan, TherapeuticSections } from './types';

export const FINAL_TESTS_SOURCE = 'texto-final-revisado:tests';
export const FINAL_EVOLUTION_SOURCE = 'texto-final-revisado:evolution';

export type FinalDocumentCollections = {
  reports: ClinicalNotePayload['complementary_tests'];
  timeline: ClinicalNotePayload['timeline'];
};
type StoredReport = { bucket: keyof FinalDocumentCollections['reports']; index: number; item: ReportItem };
type StoredEvent = { index: number; item: FinalDocumentCollections['timeline'][number] };
export type FinalCollectionsUndo = {
  tests?: { before: StoredReport[]; applied: StoredReport[] };
  evolution?: { before: StoredEvent[]; applied: StoredEvent[] };
};

function ownReports(reports: FinalDocumentCollections['reports']): StoredReport[] {
  return (Object.keys(reports) as (keyof typeof reports)[]).flatMap(bucket =>
    reports[bucket].flatMap((item, index) => isWorkspaceTest(item) ? [{ bucket, index, item }] : []));
}
function ownEvents(timeline: FinalDocumentCollections['timeline']): StoredEvent[] {
  return timeline.flatMap((item, index) => item.source === FINAL_EVOLUTION_SOURCE ? [{ index, item }] : []);
}

export function snapshotFinalCollections(before: FinalDocumentCollections, applied: FinalDocumentCollections, changed: readonly FinalNoteField[]): FinalCollectionsUndo {
  return structuredClone({
    ...(changed.includes('tests') ? { tests: { before: ownReports(before.reports), applied: ownReports(applied.reports) } } : {}),
    ...(changed.includes('evolution') ? { evolution: { before: ownEvents(before.timeline), applied: ownEvents(applied.timeline) } } : {}),
  });
}

/** Ignore shifts caused by unrelated insertions; all contents and metadata of our entries must still match. */
function sameOwnEntries(actual: (StoredReport | StoredEvent)[], expected: (StoredReport | StoredEvent)[]) {
  const value = (items: (StoredReport | StoredEvent)[]) => items.map(({ index: _index, ...item }) => { void _index; return item; });
  return JSON.stringify(value(actual)) === JSON.stringify(value(expected));
}

export function undoFinalDocumentFields(current: FinalDocumentCollections, snapshot: FinalCollectionsUndo) {
  const next = { ...current };
  const restored: FinalNoteField[] = [];
  const preserved: FinalNoteField[] = [];
  if (snapshot.tests) {
    if (!sameOwnEntries(ownReports(current.reports), snapshot.tests.applied)) preserved.push('tests');
    else {
      next.reports = { ...current.reports };
      for (const bucket of Object.keys(current.reports) as (keyof typeof current.reports)[]) {
        next.reports[bucket] = current.reports[bucket].filter(item => !isWorkspaceTest(item));
      }
      for (const entry of snapshot.tests.before) next.reports[entry.bucket].splice(entry.index, 0, structuredClone(entry.item));
      restored.push('tests');
    }
  }
  if (snapshot.evolution) {
    if (!sameOwnEntries(ownEvents(current.timeline), snapshot.evolution.applied)) preserved.push('evolution');
    else {
      next.timeline = current.timeline.filter(item => item.source !== FINAL_EVOLUTION_SOURCE);
      for (const entry of snapshot.evolution.before) next.timeline.splice(entry.index, 0, structuredClone(entry.item));
      restored.push('evolution');
    }
  }
  return { next, restored, preserved };
}

// The legacy source belongs to this same free-text workspace. Uploaded reports,
// calculations and their acceptance provenance are deliberately not replaced.
export function isWorkspaceTest(report: ReportItem): boolean {
  return report.provenance === 'clinician_entry' &&
    (report.source_reference === FINAL_TESTS_SOURCE || report.source_reference === 'texto-libre') &&
    !report.acceptance_provenance && !report.calculation_provenance;
}

export function readFinalDocumentFields({ reports, timeline }: FinalDocumentCollections): Pick<FinalNoteValues, 'tests' | 'evolution'> {
  return {
    tests: Object.values(reports).flat().filter(isWorkspaceTest).map(item => item.official_report ?? '').filter(Boolean).join('\n'),
    evolution: timeline.filter(item => item.source === FINAL_EVOLUTION_SOURCE).map(item => item.event).join('\n'),
  };
}

/** Replace only the clinician's own final-text contribution, without guessing a test kind, time or clinical status. */
export function rewriteFinalDocumentFields(
  current: FinalDocumentCollections,
  values: Pick<FinalNoteValues, 'tests' | 'evolution'>,
  changed: readonly FinalNoteField[],
): FinalDocumentCollections {
  const next = { ...current };
  if (changed.includes('tests')) {
    next.reports = { ...current.reports };
    for (const bucket of Object.keys(current.reports) as (keyof typeof current.reports)[]) {
      next.reports[bucket] = current.reports[bucket].filter(item => !isWorkspaceTest(item));
    }
    if (values.tests) next.reports.other = [...next.reports.other, {
      kind: 'clinical_note_text', time_label: null, provenance: 'clinician_entry', source_reference: FINAL_TESTS_SOURCE,
      official_report: values.tests, ai_interpretation: null, findings: null, impression: null, limitations: [],
      privacy_checked: true, burned_in_identifiers_checked: true, routed_modules: [],
    }];
  }
  if (changed.includes('evolution')) {
    next.timeline = current.timeline.filter(item => item.source !== FINAL_EVOLUTION_SOURCE);
    if (values.evolution) next.timeline = [...next.timeline, { time_label: '', event: values.evolution, source: FINAL_EVOLUTION_SOURCE }];
  }
  return next;
}

export function getFinalPlanText(text: string, labels: Partial<Record<SectionField, string>>): string {
  return planFinalReplace(text, { plan: '' }, labels).next.plan;
}

/** Local transfer evidence only; this never substitutes the backend therapeutic review receipt. */
export type PlanTextTransfer = {
  planId: string;
  sourceSnapshot: string;
  field: keyof TherapeuticSections;
  sourceText: string;
  before: string;
  applied: string;
};
export type PlanTransferState = 'none' | 'pending' | 'review_required' | 'reviewed';

export function planTransferMatches(receipt: PlanTextTransfer | null, plan: TherapeuticPlan | null, sourceText: string): boolean {
  return Boolean(receipt && plan && sourceText && receipt.planId === plan.plan_id &&
    receipt.sourceSnapshot === therapySourceSnapshot(plan) && receipt.sourceText === sourceText &&
    receipt.applied === plan.sections[receipt.field]);
}

export function createPlanTransfer(plan: TherapeuticPlan, field: keyof TherapeuticSections, sourceText: string) {
  const receipt: PlanTextTransfer = {
    planId: plan.plan_id, sourceSnapshot: therapySourceSnapshot(plan), field, sourceText,
    before: plan.sections[field], applied: sourceText,
  };
  return { plan: { ...plan, sections: { ...plan.sections, [field]: sourceText } }, receipt };
}

/** Later edits and replacement/generated plans take precedence. No authorization is restored. */
export function undoPlanTransfer(receipt: PlanTextTransfer, plan: TherapeuticPlan | null) {
  if (!plan || !planTransferMatches(receipt, plan, receipt.sourceText)) return { plan, restored: false };
  return { plan: { ...plan, sections: { ...plan.sections, [receipt.field]: receipt.before } }, restored: true };
}
