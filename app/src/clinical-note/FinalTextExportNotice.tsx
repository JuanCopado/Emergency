import { useFinalSourceChanged, useNoteDraftField } from './draft';
import { planFinalReplace, type FinalNoteValues, type NoteField } from './textStructuring';
import { useTextWorkspaceCopy } from './textWorkspaceCopy';

type Props = {
  current: Record<NoteField, string>;
  finalCurrent?: FinalNoteValues;
  structuredPlanActive?: boolean;
  structuredPlanTransferState?: 'pending' | 'review_required' | 'reviewed' | 'none';
  onReviewStructuredPlan?: () => void;
  onReview: () => void;
};

/** Keeps the final-text limitations visible at the actual export destination. */
export default function FinalTextExportNotice({ current, finalCurrent, structuredPlanActive, structuredPlanTransferState, onReviewStructuredPlan, onReview }: Props) {
  const [finalText] = useNoteDraftField('workspaceFinal');
  const copy = useTextWorkspaceCopy();
  const sourceChanged = useFinalSourceChanged();
  if (!finalText.trim()) return null;
  const plan = finalCurrent
    ? planFinalReplace(finalText, finalCurrent, copy.labels, { planLocked: structuredPlanActive })
    : planFinalReplace(finalText, current, copy.labels, { planLocked: structuredPlanActive });
  const planTransferPending = structuredPlanTransferState === 'pending' || plan.blockedFields.length > 0;
  const hasPending = Boolean(sourceChanged || plan.changed.length || plan.ignoredFields.length || plan.emptyFields.length || planTransferPending);
  const hasPlanTransfer = structuredPlanTransferState === 'review_required' || structuredPlanTransferState === 'reviewed';
  if (!hasPending && !hasPlanTransfer) return null;

  const describe = (template: string, fields: (keyof typeof copy.labels)[]) =>
    template.replace('{{fields}}', fields.map(field => copy.labels[field]).join(' · '));

  return (
    <aside className={`mt-4 rounded-xl border ${hasPending || structuredPlanTransferState === 'review_required' ? 'border-warn' : 'border-border'} p-4`} aria-labelledby="final-text-export-title" data-testid="final-text-export-notice">
      <h3 id="final-text-export-title" className="font-semibold">{hasPending ? copy.finalReviewTitle : copy.planTransferTitle}</h3>
      <div className="mt-2 space-y-2 text-sm leading-relaxed">
        {sourceChanged && <p>{copy.finalSourceChanged}</p>}
        {plan.changed.length > 0 && <p>{describe(copy.finalPendingWarning, plan.changed)}</p>}
        {plan.ignoredFields.length > 0 && <p>{describe(copy.finalIgnoredWarning, plan.ignoredFields)}</p>}
        {plan.emptyFields.length > 0 && <p>{describe(copy.finalEmptyWarning, plan.emptyFields)}</p>}
        {planTransferPending && <p>{copy.planTransferPending}</p>}
        {hasPlanTransfer && <p>{structuredPlanTransferState === 'reviewed' ? copy.planTransferReviewed : copy.planTransferApplied}</p>}
        {!sourceChanged && <p className="text-muted">{copy.finalReviewHint}</p>}
      </div>
      <button type="button" className="btn-ghost mt-3 min-h-11" onClick={onReview} data-testid="final-text-export-review">
        {copy.finalGoReview}
      </button>
      {!sourceChanged && (planTransferPending || structuredPlanTransferState === 'review_required') && onReviewStructuredPlan && <button type="button" className="btn-ghost ms-2 mt-3 min-h-11" onClick={onReviewStructuredPlan} data-testid="final-text-export-plan">{copy.finalGoPlan}</button>}
    </aside>
  );
}
