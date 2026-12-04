import { useEffect, useRef, useState } from 'react';
import { useFinalSourceChanged, useNoteDraftField } from './draft';
import { assembleDocument, NOTE_FIELDS, planApplication, planFinalReplace, planFinalUndo, SECTION_FIELDS, snapshotWorkspaceFields, structureText, type ApplicationPlan, type FinalNoteField, type FinalNoteValues, type NoteField, type SectionField, type WorkspaceSection } from './textStructuring';
import { suggestFields } from './suggestFields';
import { integrate } from './integration/engine';
import { useTextWorkspaceCopy } from './textWorkspaceCopy';
import FinalTextChangeSummary from './FinalTextChangeSummary';

type Props = {
  /** The quick-note input owns the single editable original on the note page. */
  sharedSource?: boolean;
  /** Current content of the structured note fields (read only here). */
  current: Record<NoteField, string>;
  /** Receives the full next values and the fields that really changed; the page applies them through its own setters. */
  onApply: (next: Record<NoteField, string>, changed: NoteField[]) => void;
  /** Applies a proposal to all of the note's destinations, including investigations and course. */
  onApplyProposal?: (sections: WorkspaceSection[]) => Omit<ApplicationPlan, 'next'>;
  /** Exact contributions of the final-text action, including tests and course. */
  finalCurrent?: FinalNoteValues;
  onApplyFinal?: (next: FinalNoteValues, changed: FinalNoteField[]) => void;
  onUndoWorkspace?: () => { restored: FinalNoteField[]; preserved: FinalNoteField[] };
  structuredPlanActive?: boolean;
  structuredPlanTransferState?: 'pending' | 'review_required' | 'reviewed' | 'none';
  onReviewStructuredPlan?: () => void;
  onGoExport: () => void;
  /** Same local identifier screen the rest of the note uses. */
  hasIdentifier: (text: string) => boolean;
};

const card = 'rounded-2xl border border-border bg-surface p-4 shadow-card';

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''));
}

/**
 * Three clearly separated stages: 1) the clinician's original text, which the application never edits;
 * 2) a proposal that only splits that text at headings already written in it; 3) a reviewed, freely
 * editable copy. Applying to the note appends to fields and never overwrites or duplicates content.
 */
export default function FreeTextWorkspace({ sharedSource = false, current, onApply, onApplyProposal, finalCurrent, onApplyFinal, onUndoWorkspace, structuredPlanActive, structuredPlanTransferState, onReviewStructuredPlan, onGoExport, hasIdentifier }: Props) {
  const copy = useTextWorkspaceCopy();
  const [text, setText] = useNoteDraftField('workspaceText');
  const [integration] = useNoteDraftField('integration');
  const [source, setSource] = useNoteDraftField('workspaceSource');
  const [sections, setSections] = useNoteDraftField('workspaceSections');
  const [finalText, setFinalText] = useNoteDraftField('workspaceFinal');
  const finalSourceChanged = useFinalSourceChanged();
  const [, setFinalOrigin] = useNoteDraftField('workspaceFinalOrigin');
  const [finalEdited, setFinalEdited] = useNoteDraftField('workspaceFinalEdited');
  const [status, setStatus] = useState('');
  const [statusAtFinal, setStatusAtFinal] = useState(false);
  const [undoAction, setUndoAction] = useNoteDraftField('workspaceUndo');
  const proposalHeading = useRef<HTMLHeadingElement>(null);
  const composing = useRef(false);
  const copyRevision = useRef(0);
  useEffect(() => { copyRevision.current += 1; }, [text]);

  const labels = copy.labels as Record<SectionField, string>;
  const stale = source !== null && source !== text;
  const lines = text ? text.split('\n').length : 0;
  const sectionsEdited = (sections ?? []).some(section => section.body !== section.proposed);
  const identifierWarning = hasIdentifier(text) || hasIdentifier(finalText);

  function update(id: string, patch: Partial<WorkspaceSection>) {
    setSections(previous => (previous ?? []).map(section => {
      if (section.id !== id) return section;
      const changed = (patch.body !== undefined && patch.body !== section.body)
        || (patch.field !== undefined && patch.field !== section.field)
        || (patch.include !== undefined && patch.include !== section.include);
      const decided = patch.field !== undefined || patch.include !== undefined;
      return { ...section, ...patch, ...(patch.field !== undefined && patch.field !== section.field ? { sourceObservation: undefined } : {}), ...(changed ? { applied: false } : {}), ...(decided ? { inferred: false } : {}) };
    }));
  }

  function structure() {
    if (!text.trim()) return;
    if (sectionsEdited && !window.confirm(copy.restructureConfirm)) return;
    setStatusAtFinal(false);
    const next = structureText(text);
    setSections(next);
    setSource(text);
    const unassigned = next.filter(section => section.field === 'unassigned').length;
    const headed = next.length - unassigned;
    setStatus(headed === 0 ? copy.detectedNone : fill(copy.detected, { sections: next.length, unassigned }));
    queueMicrotask(() => proposalHeading.current?.focus());
  }

  const hasHeadless = (sections ?? []).some(section => section.field === 'unassigned' && section.heading === null && section.body.trim());
  function currentPastedEvents(): Set<string> {
    const doc = integration.docs.find(entry => entry.kind === 'paste' && entry.scope === 'current' && entry.text === text);
    if (!doc) return new Set();
    const note = integrate(integration, { quickPasteId: doc.id });
    return new Set(note.items.filter(item => item.section === 'evolution' && item.scope === 'current'
      && item.text === item.raw && item.sources.some(ref => ref.docId === doc.id)).map(item => item.raw));
  }

  function unavailableObservations(proposal: WorkspaceSection[]): Set<string> {
    const relative = proposal.filter(section => section.include && section.sourceObservation && section.field === 'evolution');
    if (!relative.length) return new Set();
    const events = currentPastedEvents();
    return new Set(relative.filter(section => !events.has(section.raw.trim())).map(section => section.id));
  }

  function suggest() {
    if (!sections || stale) return;
    setStatusAtFinal(false);
    let events: Set<string> | undefined;
    const next = suggestFields(sections, raw => (events ??= currentPastedEvents()).has(raw));
    setSections(next);
    const count = next.filter(section => section.inferred).length;
    setStatus(count === 0 ? copy.suggestNone : fill(copy.suggestDone, { n: count }));
  }

  function discard() {
    setSections(null);
    setSource(null);
    setStatus('');
  }

  function generate() {
    if (!sections || stale) return;
    if (finalEdited && !window.confirm(copy.regenerateConfirm)) return;
    const unavailable = unavailableObservations(sections);
    if (unavailable.size) {
      setStatusAtFinal(false);
      setStatus(fill(copy.applyNoTarget, { none: unavailable.size }));
      return;
    }
    setFinalText(assembleDocument(sections, labels));
    setFinalOrigin({ generatedFrom: text });
    setStatusAtFinal(true);
    setFinalEdited(false);
    copyRevision.current += 1;
    setStatus('');
  }

  async function copyFinal() {
    if (finalSourceChanged) return;
    const revision = copyRevision.current;
    try {
      await navigator.clipboard.writeText(finalText);
      if (revision === copyRevision.current) { setStatusAtFinal(true); setStatus(copy.copied); }
    } catch {
      if (revision === copyRevision.current) { setStatusAtFinal(true); setStatus(copy.copyFailed); }
    }
  }

  // Local file only: the reviewed text never leaves the browser and is not added to the note exports.
  function downloadFinal() {
    if (finalSourceChanged) return;
    const url = URL.createObjectURL(new Blob([finalText], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'documento-final.txt'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const completeFinal = Boolean(finalCurrent && onApplyFinal);
  const finalValues = completeFinal ? finalCurrent! : current;
  const finalPlan = !finalText.trim() ? null : completeFinal
    ? planFinalReplace(finalText, finalCurrent!, labels, { planLocked: structuredPlanActive })
    : planFinalReplace(finalText, current, labels, { planLocked: structuredPlanActive });
  const pendingFinal = Boolean(finalPlan && finalPlan.changed.length);
  const planTransferPending = structuredPlanTransferState === 'pending' || Boolean(finalPlan?.blockedFields.length);
  const hasFinalWarnings = Boolean(finalPlan && (finalPlan.ignored || finalPlan.emptyFields.length || planTransferPending));
  const planTransferCurrent = structuredPlanTransferState === 'review_required' || structuredPlanTransferState === 'reviewed';

  function applyFinalValues(next: Record<NoteField, string> | FinalNoteValues, changed: FinalNoteField[]) {
    if (completeFinal) onApplyFinal!(next as FinalNoteValues, changed);
    else onApply(next, changed.filter((field): field is NoteField => NOTE_FIELDS.includes(field as NoteField)));
  }

  // The reviewed final document is the source of truth for the note fields it contains; Word/PDF/JSON are built from those fields.
  function useFinalInNote() {
    if (!finalPlan || finalSourceChanged) return;
    setStatusAtFinal(true);
    if (!finalPlan.changed.length) { setStatus(copy.replaceSame); return; }
    const names = finalPlan.changed.map(field => labels[field]).join(', ');
    const blockedNotice = planTransferPending ? `\n\n${copy.planTransferPending}` : '';
    if (!window.confirm(fill(copy.replaceConfirm, { fields: names }) + blockedNotice)) return;
    setUndoAction({ action: 'final', fields: snapshotWorkspaceFields(finalValues, finalPlan.next, finalPlan.changed) });
    applyFinalValues(finalPlan.next, finalPlan.changed);
    setStatus(fill(copy.replaceDone, { count: finalPlan.changed.length }) + (finalPlan.ignored ? fill(copy.replaceIgnored, { ignored: finalPlan.ignored }) : '') + blockedNotice);
  }

  function undoInNote() {
    if (!undoAction) return;
    setStatusAtFinal(undoAction.action === 'final');
    const undo = onUndoWorkspace ? onUndoWorkspace() : (() => {
      const result = completeFinal ? planFinalUndo(undoAction.fields, finalCurrent!) : planFinalUndo<NoteField>(undoAction.fields, current);
      if (result.restored.length) applyFinalValues(result.next, result.restored);
      return result;
    })();
    if (undoAction.action === 'proposal' && undo.restored.length) {
      setSections(previous => previous?.map(section => section.field !== 'unassigned' && undo.restored.includes(section.field)
        ? { ...section, applied: false } : section) ?? null);
    }
    setUndoAction(null);
    setStatus([
      undo.restored.length ? fill(copy.undoRestored, { fields: undo.restored.map(field => labels[field]).join(', ') }) : copy.undoNothing,
      undo.preserved.length ? fill(copy.undoPreserved, { fields: undo.preserved.map(field => labels[field]).join(', ') }) : '',
    ].filter(Boolean).join(' '));
  }

  function applyBasicProposal(proposal: WorkspaceSection[]) {
    const plan = planApplication(proposal, current);
    const changed = NOTE_FIELDS.filter(field => plan.next[field] !== current[field]);
    if (changed.length) onApply(plan.next, changed);
    return plan;
  }

  function apply() {
    if (!sections || stale) return;
    setStatusAtFinal(false);
    const lockedPlanIds = new Set(sections.filter(section => structuredPlanActive && section.include && section.field === 'plan' && section.body.trim()).map(section => section.id));
    // Scope and source review may have changed since a suggestion was accepted.
    const unavailable = unavailableObservations(sections);
    const proposal = sections.filter(section => !lockedPlanIds.has(section.id) && !unavailable.has(section.id));
    const plan = onApplyProposal ? onApplyProposal(proposal) : applyBasicProposal(proposal);
    const { appliedIds, alreadyPresentIds } = plan;
    const noTargetIds = [...plan.noTargetIds, ...unavailable];
    if (!appliedIds.length && !alreadyPresentIds.length && !noTargetIds.length) {
      setStatus(lockedPlanIds.size ? copy.planTransferPending : copy.applyNothing);
      return;
    }
    const done = new Set([...appliedIds, ...alreadyPresentIds]);
    setSections(previous => (previous ?? []).map(section => (lockedPlanIds.has(section.id) ? { ...section, applied: false } : done.has(section.id) ? { ...section, applied: true } : section)));
    setStatus([
      fill(copy.applyDone, { applied: appliedIds.length, same: alreadyPresentIds.length }),
      noTargetIds.length ? fill(copy.applyNoTarget, { none: noTargetIds.length }) : '',
      lockedPlanIds.size ? copy.planTransferPending : '',
    ].filter(Boolean).join(' '));
  }

  return (
    <section className="space-y-4" aria-labelledby="free-text-title" data-testid="free-text-workspace">
      <div className={card}>
        <h2 id="free-text-title" className="text-lg font-bold">{copy.title}</h2>
        <p className="mt-1 text-sm text-muted">{copy.intro}</p>
        {identifierWarning && <p role="alert" className="mt-3 rounded-xl border border-danger p-3 text-sm font-semibold text-danger" data-testid="free-text-privacy">{copy.privacy}</p>}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className={`${card} min-w-0`}>
          <h3 className="font-bold">{copy.originalTitle}</h3>
          {!sharedSource && <label className="mt-3 block">
            <span className="label">{copy.originalLabel}</span>
            <textarea
              data-testid="free-text-original"
              dir="auto"
              className="input mt-1 min-h-[16rem] resize-y font-mono text-sm leading-relaxed xl:min-h-[26rem]"
              value={text}
              autoComplete="off"
              spellCheck
              placeholder={copy.originalPlaceholder}
              onChange={event => { setText(event.target.value); copyRevision.current += 1; setStatus(''); }}
              onCompositionStart={() => { composing.current = true; }}
              onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={event => {
                if (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); structure(); }
              }}
            />
          </label>}
          <p className="mt-2 text-xs text-muted">{copy.originalUntouched} · {fill(copy.counter, { chars: text.length, lines })}</p>
          {stale && <p role="status" className="mt-2 rounded-xl border border-warn p-3 text-sm" data-testid="free-text-stale">{copy.stale}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary min-h-11" disabled={!text.trim()} onClick={structure} data-testid="free-text-structure">{copy.structure}</button>
            {!sharedSource && <span className="text-xs text-muted">{copy.structureHint}</span>}
            {hasHeadless && <button type="button" className="btn-ghost min-h-11" disabled={stale} onClick={suggest} data-testid="free-text-suggest" title={copy.suggestHint}>{copy.suggest}</button>}
            {sections && <button type="button" className="btn-ghost min-h-11" onClick={discard}>{copy.clear}</button>}
          </div>
        </div>

        <div className={`${card} min-w-0`}>
          <h3 className="font-bold" tabIndex={-1} ref={proposalHeading}>{copy.proposalTitle}</h3>
          <p role="status" aria-live="polite" className="mt-1 text-sm text-muted" data-testid={!statusAtFinal ? 'free-text-status' : undefined}>{!statusAtFinal ? status : ''}</p>
          {!sections || sections.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{copy.proposalEmpty}</p>
          ) : (
            <div className="mt-3 space-y-3" data-testid="free-text-sections">
              {sections.map(section => {
                const edited = section.body !== section.proposed;
                return (
                  <article key={section.id} className={`min-w-0 rounded-xl border p-3 sm:p-4 ${section.field === 'unassigned' ? 'border-warn' : 'border-border'}`} aria-label={labels[section.field]}>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                        <input type="checkbox" checked={section.include} onChange={event => update(section.id, { include: event.target.checked })} />
                        {copy.include}
                      </label>
                      <label className="grid w-full min-w-0 gap-1 text-sm sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-2">
                        <span className="label !mb-0 break-words">{copy.destination}</span>
                        <select className="input min-w-0" value={section.field} onChange={event => update(section.id, { field: event.target.value as SectionField })}>
                          {SECTION_FIELDS.map(field => <option key={field} value={field}>{labels[field]}</option>)}
                        </select>
                      </label>
                      {section.inferred && <span className="chip" data-testid="free-text-inferred">{copy.suggested}</span>}
                      {edited && <span className="chip">{copy.edited}</span>}
                      {section.applied && <span className="chip text-primary">✓</span>}
                    </div>
                    <textarea
                      aria-label={`${copy.sectionText} · ${labels[section.field]}`}
                      className="input mt-2 min-h-24 resize-y"
                      dir="auto"
                      value={section.body}
                      onChange={event => update(section.id, { body: event.target.value })}
                    />
                    <details className="mt-2 rounded-lg bg-surface-2 px-3 text-sm">
                      <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">{section.heading ? fill(copy.fromOriginal, { heading: section.heading.replace(/[:：]\s*$/, '') }) : copy.noHeading}</summary>
                      <p className="whitespace-pre-wrap break-words pb-3 leading-relaxed" dir="auto">{section.raw}</p>
                    </details>
                    {edited && <button type="button" className="btn-ghost mt-2 min-h-11" onClick={() => update(section.id, { body: section.proposed })}>{copy.restore}</button>}
                  </article>
                );
              })}
            </div>
          )}
          <div className="mt-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost min-h-11" disabled={!sections?.length || stale} onClick={apply} data-testid="free-text-apply">{copy.apply}</button>
              {undoAction?.action === 'proposal' && <button type="button" className="btn-ghost min-h-11" onClick={undoInNote} data-testid="free-text-undo-proposal">{copy.undoProposal}</button>}
            </div>
            <p className="mt-2 text-xs text-muted">{copy.applyHint}</p>
          </div>
        </div>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">{copy.finalTitle}</h3>
            {finalEdited && <span className="chip">{copy.edited}</span>}
          </div>
          <button type="button" className={`${finalText ? 'btn-ghost' : 'btn-primary'} min-h-11`} disabled={!sections?.length || stale} onClick={generate} data-testid="free-text-generate">
            {finalText ? copy.regenerate : copy.generate}
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">{copy.finalHint}</p>
        <label className="mt-3 block">
          <span className="label">{copy.finalLabel}</span>
          <textarea
            data-testid="free-text-final"
            dir="auto"
            className="input mt-1 min-h-[18rem] resize-y leading-relaxed"
            value={finalText}
            aria-describedby={finalSourceChanged ? 'free-text-source-warning' : undefined}
            onChange={event => {
              setFinalText(event.target.value);
              if (!event.target.value.trim()) setFinalOrigin(null);
              setFinalEdited(true);
              copyRevision.current += 1;
              setStatusAtFinal(true);
              setStatus('');
            }}
          />
        </label>
        {finalSourceChanged && <div className="mt-3 rounded-xl border border-warn p-3 text-sm">
          <p id="free-text-source-warning" role="status">{copy.finalSourceChanged}</p>
          <button type="button" className="btn-ghost mt-2 min-h-11" data-testid="free-text-acknowledge-source"
            onClick={() => setFinalOrigin(origin => origin ? { ...origin, reviewedAgainst: text } : null)}>{copy.confirmFinalSource}</button>
        </div>}
        <p className="mt-2 text-xs text-muted">{copy.finalExportHint}</p>
        <FinalTextChangeSummary changes={(finalPlan?.changed ?? []).map(field => ({ field, before: (finalValues as Partial<FinalNoteValues>)[field] ?? '', after: (finalPlan?.next as Partial<FinalNoteValues>)[field] ?? '' }))} />
        {hasFinalWarnings && finalPlan && <aside className="mt-3 rounded-xl border border-warn p-3 text-sm" aria-labelledby="final-review-title" data-testid="free-text-final-warnings">
          <h4 id="final-review-title" className="font-semibold">{copy.finalReviewTitle}</h4>
          <ul className="mt-2 list-disc space-y-1 ps-5">
            {finalPlan.ignoredFields.length > 0 && <li>{fill(copy.finalIgnoredWarning, { fields: finalPlan.ignoredFields.map(field => labels[field]).join(', ') })}</li>}
            {finalPlan.emptyFields.length > 0 && <li>{fill(copy.finalEmptyWarning, { fields: finalPlan.emptyFields.map(field => labels[field]).join(', ') })}</li>}
            {planTransferPending && <li>{copy.planTransferPending}</li>}
          </ul>
          {!finalSourceChanged && <p className="mt-2 text-muted">{copy.finalReviewHint}</p>}
          {!finalSourceChanged && planTransferPending && onReviewStructuredPlan && <button type="button" className="btn-ghost mt-2 min-h-11" onClick={onReviewStructuredPlan} data-testid="free-text-review-plan">{copy.finalGoPlan}</button>}
        </aside>}
        {planTransferCurrent && <p className="mt-3 rounded-xl border border-border p-3 text-sm" data-testid="free-text-plan-transfer-state">{structuredPlanTransferState === 'reviewed' ? copy.planTransferReviewed : copy.planTransferApplied}</p>}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button type="button" className="btn-primary min-h-11" disabled={!pendingFinal || finalSourceChanged} onClick={useFinalInNote} data-testid="free-text-use-final" title={copy.applyFinalHint}>{copy.applyFinal}</button>
          {undoAction?.action === 'final' && <button type="button" className="btn-ghost min-h-11" onClick={undoInNote} data-testid="free-text-undo-final">{copy.undoFinal}</button>}
          <button type="button" className="btn-ghost min-h-11" onClick={() => { if (pendingFinal) { setStatusAtFinal(true); setStatus(copy.editsNotExported); } onGoExport(); }}>{copy.goExport}</button>
        </div>
        <p role="status" aria-live="polite" className="mt-2 whitespace-pre-wrap break-words text-sm" data-testid={statusAtFinal ? 'free-text-status' : undefined}>{statusAtFinal ? status : ''}</p>
        <div className="mt-4 border-t border-border pt-3" role="group" aria-label={copy.finalTextTools}>
          <p className="text-xs font-semibold text-muted">{copy.finalTextTools}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost min-h-11" disabled={!finalText.trim() || finalSourceChanged} onClick={() => void copyFinal()} data-testid="free-text-copy">{copy.copy}</button>
            <button type="button" className="btn-ghost min-h-11" disabled={!finalText.trim() || finalSourceChanged} onClick={downloadFinal} data-testid="free-text-download">{copy.downloadFinal}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
