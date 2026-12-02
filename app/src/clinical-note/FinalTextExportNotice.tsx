import { useNoteDraftField } from './draft';
import { planFinalReplace, type NoteField } from './textStructuring';
import { useTextWorkspaceCopy } from './textWorkspaceCopy';

type Props = {
  current: Record<NoteField, string>;
  onReview: () => void;
};

/** Keeps the final-text limitations visible at the actual export destination. */
export default function FinalTextExportNotice({ current, onReview }: Props) {
  const [finalText] = useNoteDraftField('workspaceFinal');
  const copy = useTextWorkspaceCopy();
  if (!finalText.trim()) return null;
  const plan = planFinalReplace(finalText, current, copy.labels);
  if (!plan.changed.length && !plan.ignoredFields.length && !plan.emptyFields.length) return null;

  const describe = (template: string, fields: (keyof typeof copy.labels)[]) =>
    template.replace('{{fields}}', fields.map(field => copy.labels[field]).join(' · '));

  return (
    <aside className="mt-4 rounded-xl border border-warn p-4" aria-labelledby="final-text-export-title" data-testid="final-text-export-notice">
      <h3 id="final-text-export-title" className="font-semibold">{copy.finalReviewTitle}</h3>
      <div className="mt-2 space-y-2 text-sm leading-relaxed">
        {plan.changed.length > 0 && <p>{describe(copy.finalPendingWarning, plan.changed)}</p>}
        {plan.ignoredFields.length > 0 && <p>{describe(copy.finalIgnoredWarning, plan.ignoredFields)}</p>}
        {plan.emptyFields.length > 0 && <p>{describe(copy.finalEmptyWarning, plan.emptyFields)}</p>}
        <p className="text-muted">{copy.finalReviewHint}</p>
      </div>
      <button type="button" className="btn-ghost mt-3 min-h-11" onClick={onReview} data-testid="final-text-export-review">
        {copy.finalGoReview}
      </button>
    </aside>
  );
}
