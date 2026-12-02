import { useState } from 'react';
import { THERAPEUTIC_SECTION_KEYS } from './therapeuticReview';
import type { PlanTransferState } from './finalDocument';
import type { TherapeuticSections } from './types';

type Copy = Record<'planTransferTitle' | 'planTransferHelp' | 'planTransferTarget' | 'planTransferChoose' |
  'planTransferApply' | 'planTransferConfirm' | 'planTransferUndo' | 'planTransferUndoPreserved' |
  'planTransferPending' | 'planTransferApplied' | 'planTransferReviewed' | 'planTransferCurrent' | 'planTransferResolvePrevious', string>;
type Props = {
  text: string;
  state: PlanTransferState;
  copy: Copy;
  labels: Record<keyof TherapeuticSections, string>;
  current: TherapeuticSections;
  busy: boolean;
  canUndo: boolean;
  transferredTarget: keyof TherapeuticSections | null;
  onApply: (field: keyof TherapeuticSections) => void;
  onUndo: () => boolean;
};

export default function FinalPlanTransferPanel({ text, state, copy, labels, current, busy, canUndo, transferredTarget, onApply, onUndo }: Props) {
  const [target, setTarget] = useState<keyof TherapeuticSections | ''>('');
  const [undoPreserved, setUndoPreserved] = useState(false);
  return (
    <section className="card space-y-3 p-4 sm:p-5" aria-labelledby="final-plan-transfer-title" data-testid="final-plan-transfer">
      <h2 id="final-plan-transfer-title" className="text-lg font-bold">{copy.planTransferTitle}</h2>
      <p className="text-sm text-muted">{copy.planTransferHelp}</p>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-2 p-3 font-sans text-sm" data-testid="final-plan-source">{text}</pre>
      {state !== 'none' && <p role="status" className="text-sm font-semibold" data-testid="final-plan-transfer-status">
        {state === 'reviewed' ? copy.planTransferReviewed : state === 'review_required' ? copy.planTransferApplied : copy.planTransferPending}
      </p>}
      {transferredTarget && <p className="text-sm" data-testid="final-plan-transferred-target">{copy.planTransferTarget}: <strong>{labels[transferredTarget]}</strong></p>}
      {canUndo && <p className="text-sm text-muted" data-testid="final-plan-resolve-previous">{copy.planTransferResolvePrevious}</p>}
      <label className="block"><span className="label">{copy.planTransferTarget}</span>
        <select className="input" value={target} disabled={busy || canUndo} data-testid="final-plan-target" onChange={event => { setTarget(event.target.value as keyof TherapeuticSections | ''); setUndoPreserved(false); }}>
          <option value="">{copy.planTransferChoose}</option>
          {THERAPEUTIC_SECTION_KEYS.map(key => <option key={key} value={key}>{labels[key]}</option>)}
        </select>
      </label>
      {target && <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border p-3 font-sans text-sm" aria-label={copy.planTransferCurrent.replace('{{section}}', labels[target])} data-testid="final-plan-current-target">{current[target]}</pre>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary min-h-11" disabled={!target || !text || busy || canUndo} data-testid="final-plan-apply" onClick={() => {
          if (!target || !text || busy || canUndo || !window.confirm(copy.planTransferConfirm.replace('{{section}}', labels[target]))) return;
          setUndoPreserved(false); onApply(target);
        }}>{copy.planTransferApply}</button>
        {canUndo && <button type="button" className="btn-ghost min-h-11" disabled={busy} data-testid="final-plan-undo" onClick={() => setUndoPreserved(!onUndo())}>{copy.planTransferUndo}</button>}
      </div>
      {undoPreserved && <p role="status" className="text-sm text-warn">{copy.planTransferUndoPreserved}</p>}
    </section>
  );
}
