import { useEffect, useRef, useState } from 'react';
import { THERAPEUTIC_SECTION_KEYS } from './therapeuticReview';
import type { PlanTransferState } from './finalDocument';
import type { SectionField } from './textStructuring';
import type { TherapeuticSections } from './types';

type Copy = Record<'planTransferTitle' | 'planTransferHelp' | 'planTransferTarget' | 'planTransferChoose' |
  'planTransferApply' | 'planTransferConfirm' | 'planTransferUndo' | 'planTransferUndoPreserved' |
  'planTransferPending' | 'planTransferApplied' | 'planTransferReviewed' | 'planTransferIgnored' |
  'planTransferCurrent' | 'planTransferResolvePrevious' | 'finalSourceChanged' | 'finalGoReview', string>;
type Props = {
  text: string;
  state: PlanTransferState;
  copy: Copy;
  labels: Record<keyof TherapeuticSections, string>;
  ignoredFields: readonly SectionField[];
  sectionLabels: Record<SectionField, string>;
  current: TherapeuticSections;
  busy: boolean;
  canUndo: boolean;
  transferredTarget: keyof TherapeuticSections | null;
  onReviewSource?: () => void;
  onApply: (field: keyof TherapeuticSections) => void;
  onUndo: () => boolean;
};

export default function FinalPlanTransferPanel({ text, state, copy, labels, ignoredFields, sectionLabels, current, busy, canUndo, transferredTarget, onReviewSource, onApply, onUndo }: Props) {
  const [target, setTarget] = useState<keyof TherapeuticSections | ''>('');
  const [undoPreserved, setUndoPreserved] = useState(false);
  const targetSelect = useRef<HTMLSelectElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const previousCanUndo = useRef(canUndo);
  useEffect(() => {
    if (busy || previousCanUndo.current === canUndo) return;
    previousCanUndo.current = canUndo;
    (canUndo ? undoButton : targetSelect).current?.focus();
  }, [busy, canUndo]);

  const targetUnavailable = busy || canUndo || Boolean(onReviewSource);
  const statusText = {
    none: '',
    reviewed: copy.planTransferReviewed,
    review_required: copy.planTransferApplied,
    pending: copy.planTransferPending,
  }[state];
  return (
    <section className="card space-y-3 p-4 sm:p-5" aria-labelledby="final-plan-transfer-title" data-testid="final-plan-transfer">
      <h2 id="final-plan-transfer-title" className="text-lg font-bold">{copy.planTransferTitle}</h2>
      <p className="text-sm text-muted">{copy.planTransferHelp}</p>
      <pre dir="auto" className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-2 p-3 font-sans text-sm" data-testid="final-plan-source">{text}</pre>
      <p role="status" className="text-sm font-semibold empty:sr-only" data-testid="final-plan-transfer-status">{statusText}</p>
      <p role="status" className="text-sm text-warn empty:sr-only" data-testid="final-plan-transfer-ignored">
        {ignoredFields.length > 0 ? copy.planTransferIgnored.replace('{{sections}}', ignoredFields.map(field => sectionLabels[field]).join(', ')) : ''}
      </p>
      {onReviewSource && <div className="rounded-xl border border-warn p-3 text-sm">
        <p role="status">{copy.finalSourceChanged}</p>
        <button type="button" className="btn-ghost mt-2 min-h-11" onClick={onReviewSource}>{copy.finalGoReview}</button>
      </div>}
      {transferredTarget && <p className="text-sm" data-testid="final-plan-transferred-target">{copy.planTransferTarget}: <strong>{labels[transferredTarget]}</strong></p>}
      {canUndo && <p className="text-sm text-muted" data-testid="final-plan-resolve-previous">{copy.planTransferResolvePrevious}</p>}
      <label className="block"><span className="label">{copy.planTransferTarget}</span>
        <select ref={targetSelect} className="input" value={target} disabled={targetUnavailable} data-testid="final-plan-target" onChange={event => { setTarget(event.target.value as keyof TherapeuticSections | ''); setUndoPreserved(false); }}>
          <option value="">{copy.planTransferChoose}</option>
          {THERAPEUTIC_SECTION_KEYS.map(key => <option key={key} value={key}>{labels[key]}</option>)}
        </select>
      </label>
      {target && <pre dir="auto" className="max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border p-3 font-sans text-sm" aria-label={copy.planTransferCurrent.replace('{{section}}', labels[target])} data-testid="final-plan-current-target">{current[target]}</pre>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary min-h-11" disabled={!target || !text || targetUnavailable} data-testid="final-plan-apply" onClick={() => {
          if (!target || !text || targetUnavailable || !window.confirm(copy.planTransferConfirm.replace('{{section}}', labels[target]))) return;
          setUndoPreserved(false); onApply(target);
        }}>{copy.planTransferApply}</button>
        {canUndo && <button ref={undoButton} type="button" className="btn-ghost min-h-11" disabled={busy} data-testid="final-plan-undo" onClick={() => setUndoPreserved(!onUndo())}>{copy.planTransferUndo}</button>}
      </div>
      <p role="status" className="text-sm text-warn empty:sr-only">{undoPreserved ? copy.planTransferUndoPreserved : ''}</p>
    </section>
  );
}
