import { useEffect, useId, useMemo, useRef, useState, type Ref } from 'react';
import { useClinicalNoteDraft, useNoteDraftField } from './draft';
import { fillCopy, useIntegrationCopy } from './integrationCopy';
import { useTextWorkspaceCopy } from './textWorkspaceCopy';
import {
  addItemAddendum, addManual, setItemReviewed, findDocDate, integrate, makeDoc, removeDoc, setOverride, sourceContext, suggestScope, upsertDoc,
  type Flag, type IntegrationState, type Item, type ItemSource, type Override, type Scope, type SourceDoc,
} from './integration/engine';
import { ingestFile, newDocId } from './integration/ingest';
import OcrReviewPanel from './OcrReviewPanel';
import { useLiveDocumentCopy } from './liveDocumentCopy';
import './liveDocument.css';
import { supportOf } from './integration/docinfo';
import { LANGUAGES } from '../i18n';
import type { FinalDocumentCollections } from './finalDocument';
import { buildJson, buildReport, planFieldApplication, reconcileIntegratedCollections, REPORT_KINDS, type ReportKind } from './integration/reports';
import { SECTIONS, isHistorySection, type Section } from './integration/terms';
import { planFinalUndo, snapshotWorkspaceFields, type FinalNoteField, type NoteField } from './textStructuring';

type Props = {
  fileInputRef?: Ref<HTMLInputElement>;
  quickEntry?: boolean;
  onDraftChange?: () => void;
  onReviewedCollections?: (collections: FinalDocumentCollections, publishable: boolean) => void;
  current: Record<NoteField, string>;
  onApply: (next: Record<NoteField, string>, changed: NoteField[], collections?: FinalDocumentCollections) => void;
  structuredPlanActive?: boolean;
  /** Adds the report to the professional discharge report when it is empty. */
  onUseAsReport: (text: string) => 'added' | 'exists' | 'reconcile';
  hasIdentifier: (text: string) => boolean;
};

const card = 'rounded-2xl border border-border bg-surface p-4 shadow-card';
const PASTE_ID = 'paste';
const PICKABLE: Section[] = SECTIONS.filter(section => section !== 'unassigned');
const AUTO_EXTRACT_DELAY_MS = 450;

/** A decision about a source or its comparisons cannot authorize its replacement. */
function forgetSourceIdentity(state: IntegrationState, id: string): IntegrationState {
  const keepReference = state.referenceDocId && state.referenceDocId !== id;
  const confirmedDocIds = (state.confirmedDocIds ?? []).filter(confirmedId =>
    confirmedId !== id && (keepReference || state.docs.some(doc => doc.id === confirmedId && doc.ocr)));
  return { ...state, referenceDocId: keepReference ? state.referenceDocId : null, confirmedDocIds };
}

function syncPastedSource(state: IntegrationState, text: string, name: string, includeExcluded = false): IntegrationState {
  const previous = state.docs.find(doc => doc.id === PASTE_ID);
  if (previous?.text === text) return state;
  if (!previous && (!text.trim() || (!includeExcluded && state.excludedPaste === text))) return state;
  const reviewed = previous ? forgetSourceIdentity(state, PASTE_ID) : state;
  return text.trim()
    ? upsertDoc({ ...reviewed, excludedPaste: undefined }, makeDoc({
      id: PASTE_ID, name, kind: 'paste', text, scope: previous?.scope ?? 'current',
      docDate: previous && previous.docDate !== findDocDate(previous.text) ? previous.docDate : undefined,
    }))
    : removeDoc(reviewed, PASTE_ID);
}

/**
 * Multi-document integration on the existing "text" screen. The big text box above is the pasted document; more
 * documents are added here. Everything is extracted literally, shown with its source and discrepancies, and stays
 * editable. Nothing leaves the device.
 */
export default function IntegrationPanel({ fileInputRef, quickEntry = false, onDraftChange, onReviewedCollections, current, onApply, structuredPlanActive, onUseAsReport, hasIdentifier }: Props) {
  const copy = useIntegrationCopy();
  const workspaceCopy = useTextWorkspaceCopy();
  const liveCopy = useLiveDocumentCopy();
  const [state, setState] = useNoteDraftField('integration');
  const { draft } = useClinicalNoteDraft();
  const [lastCollections, setLastCollections] = useNoteDraftField('integratedCollectionSnapshot');
  const [transferUndo, setTransferUndo] = useNoteDraftField('integratedTransferUndo');
  const [, setOcrOriginals] = useNoteDraftField('ocrOriginals');
  const [text, setText] = useNoteDraftField('workspaceText');
  const [sourcesExpanded, setSourcesExpanded] = useState(true);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [addendumDrafts, setAddendumDrafts] = useState<Record<string, string>>({});
  const documentId = useId();
  const sourcesId = useId();
  const [composing, setComposing] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [applicationStatus, setApplicationStatus] = useState('');
  const [selected, setSelected] = useState<{ itemKey: string; source: ItemSource } | null>(null);
  const [extraText, setExtraText] = useState('');
  const [kind, setKind] = useState<ReportKind>('emergency');
  const [manualSection, setManualSection] = useState<Section>('exam');
  const [manualText, setManualText] = useState('');
  const [importProgress, setImportProgress] = useState<{ current: number; total: number; name: string } | null>(null);
  const importController = useRef<AbortController | null>(null);
  const latestText = useRef(text);
  const sourceHeading = useRef<HTMLHeadingElement>(null);
  const sourceTrigger = useRef<HTMLButtonElement | null>(null);
  const ocrPanel = useRef<HTMLDivElement>(null);
  const reviewedText = useRef<HTMLTextAreaElement>(null);
  const inputLanguage = useRef<HTMLSelectElement>(null);
  const originalId = useId();
  const ocrId = useId();

  useEffect(() => { latestText.current = text; }, [text]);
  useEffect(() => () => {
    importController.current?.abort();
    importController.current = null;
  }, []);
  useEffect(() => {
    // Native focus also brings the source into view, without an animated scroll.
    if (selected) sourceHeading.current?.focus();
  }, [selected]);

  const quickPasteId = quickEntry ? PASTE_ID : undefined;
  const note = useMemo(() => integrate(state, { quickPasteId, liveDocument: quickEntry }), [state, quickPasteId, quickEntry]);
  const labels = copy.sections as Record<Section, string>;
  const pasteDoc = state.docs.find(doc => doc.id === PASTE_ID);
  const pasteExcluded = !pasteDoc && Boolean(text.trim()) && state.excludedPaste === text;
  const stale = pasteDoc ? pasteDoc.text !== text : Boolean(text.trim()) && !pasteExcluded;
  useEffect(() => {
    if (!quickEntry || !stale || composing) return;
    const timer = window.setTimeout(() => setState(current => syncPastedSource(current, text, copy.docPaste)), AUTO_EXTRACT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [quickEntry, stale, text, composing, copy.docPaste, setState]);
  const flagsByItem = useMemo(() => {
    const map = new Map<string, Flag[]>();
    for (const flag of note.flags) for (const key of flag.itemKeys) map.set(key, [...(map.get(key) ?? []), flag]);
    return map;
  }, [note.flags]);
  const review = note.liveReview;
  const pendingItems = review ? note.items.filter(item => !review.items[item.key]?.reviewed) : [];
  const reviewedCount = review ? note.items.length - pendingItems.length : 0;
  const routineItems = pendingItems.filter(item => !review?.items[item.key]?.locked && item.section !== 'unassigned'
    && !(flagsByItem.get(item.key) ?? []).some(flag => flag.severity !== 'info'));
  const report = useMemo(() => buildReport(kind, note, {
    title: copy.reportHeading as Record<ReportKind, string>, sections: labels,
    discrepancy: liveCopy.discrepancy, pending: liveCopy.pending, addendum: liveCopy.addendum, source: copy.sourceLabel,
    groups: { history: copy.historyGroup, episode: copy.episodeGroup, prior: copy.priorGroup, unassigned: labels.unassigned }, notDocumented: copy.notDocumented, notClassified: copy.notClassified,
  }, state), [kind, note, copy, labels, state, liveCopy]);
  const identifierWarning = hasIdentifier(text) || state.docs.some(doc => hasIdentifier(doc.text));
  // A later file in this batch can still reveal an identity conflict. Permit
  // review while reading, but do not let a partial batch leave this workspace.
  const outputsBlocked = note.blocking || stale || importProgress !== null;
  const pendingPlanKeys = new Set(structuredPlanActive ? note.items.filter(item => item.section === 'plan' && item.scope === 'current' && item.text.trim()).map(item => item.key) : []);

  const application = useMemo(() => {
    if (outputsBlocked) return null;
    const eligible = structuredPlanActive ? { ...note, items: note.items.filter(item => !(item.section === 'plan' && item.scope === 'current')) } : note;
    const plan = planFieldApplication(eligible, current, labels, { reviewedOnly: quickEntry, conflictLabel: liveCopy.discrepancy, addendumLabel: liveCopy.addendum, sourceLabel: copy.sourceLabel });
    const changed = (Object.keys(plan.next) as NoteField[]).filter(field => plan.next[field] !== current[field]);
    const rows = reconcileIntegratedCollections({ reports: draft.reports, timeline: draft.timeline }, lastCollections, plan.collections);
    return { plan, changed, rows };
  }, [outputsBlocked, structuredPlanActive, note, current, labels, draft.reports, draft.timeline, lastCollections, quickEntry, liveCopy, copy.sourceLabel]);
  const collectionPreview = application?.rows.affected.size
    ? `${[...application.rows.affected].map(field => workspaceCopy.labels[field]).join(', ')}. ` +
      fillCopy(copy.applyCollectionChanges, { updated: application.rows.updated, removed: application.rows.removed }) : '';

  function flagText(flag: Flag): string {
    const template = (copy.flags as Record<string, string>)[flag.code] ?? flag.code;
    const doc = state.docs.find(candidate => candidate.id === flag.docIds[0]);
    const reasons = (flag.params.reasons ?? '').split(',').filter(Boolean).map(reason => (copy.reasons as Record<string, string>)[reason] ?? reason).join(', ');
    return fillCopy(template, {
      name: flag.params.name ?? doc?.name ?? '', date: flag.code === 'prior_document' ? (flag.params.date ? ` (${flag.params.date})` : '') : flag.params.date ?? '',
      value: flag.params.value ?? '', unit: flag.params.unit ?? '', drug: flag.params.drug ?? '', allergen: flag.params.allergen ?? '',
      term: flag.params.term ?? '', count: flag.params.count ?? '', reasons, units: (flag.params.units ?? '').replace(/,/g, ' / '),
      from: flag.params.from ?? '', to: flag.params.to ?? '', language: flag.params.language ?? '',
      status: (copy.support as Record<string, string>)[flag.params.status ?? ''] ?? flag.params.status ?? '',
    });
  }

  function extract(includeExcluded = false) {
    const trimmed = text.trim();
    if (!trimmed && state.docs.length === 0) { setStatus(copy.nothingToExtract); return; }
    const next = syncPastedSource(state, text, copy.docPaste, includeExcluded);
    const result = integrate(next, { quickPasteId, liveDocument: quickEntry });
    if (quickEntry && result.items.length && !result.blocking) {
      setSourcesExpanded(false);
      requestAnimationFrame(() => document.getElementById(documentId)?.focus());
    }
    setState(next);
    setStatus(fillCopy(copy.extractDone, { items: result.items.length, docs: next.docs.length, flags: result.flags.filter(flag => !flag.acknowledged).length }));
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    if (importController.current) { setStatus(copy.importBusy); return; }
    const selectedFiles = Array.from(files);
    const messages: string[] = [];
    const controller = new AbortController();
    importController.current = controller;
    setNotices([]);
    setStatus('');
    setApplicationStatus('');
    onDraftChange?.();
    try {
      for (const [index, file] of selectedFiles.entries()) {
        setImportProgress({ current: index + 1, total: selectedFiles.length, name: file.name });
        const outcome = await ingestFile(file, controller.signal).catch(() => ({ status: 'error' as const, reason: 'unreadable' as const, name: file.name }));
        if (controller.signal.aborted) return;
        if (outcome.status === 'error') {
          const key = { too_large: 'errorTooLarge', unsupported: 'errorUnsupported', unreadable: 'errorUnreadable', too_long: 'errorTooLong' }[outcome.reason] as keyof typeof copy;
          messages.push(fillCopy(copy[key] as string, { name: outcome.name }));
          setNotices([...messages]);
          continue;
        }
        if (outcome.status === 'scanned') {
          messages.push(fillCopy(copy.scannedNotice, { name: outcome.doc.name }));
          setNotices([...messages]);
        }
        const pastedText = latestText.current;
        // Reading is asynchronous: merge only the new document into the current
        // draft so edits, removals and identity decisions made meanwhile survive.
        setState(current => upsertDoc(current, { ...outcome.doc, scope: suggestScope(current, outcome.doc, pastedText) }));
      }
      setStatus(fillCopy(copy.importDone, { count: selectedFiles.length }));
    } finally {
      if (importController.current === controller) {
        importController.current = null;
        setImportProgress(null);
      }
    }
  }

  function openOcr() {
    if (quickEntry) setSourcesExpanded(true);
    if (!state.inputLanguage) {
      setStatus(copy.ocr.languageNeeded);
      const languageDetails = inputLanguage.current?.closest('details');
      if (languageDetails) languageDetails.open = true;
      inputLanguage.current?.focus();
      return;
    }
    const details = ocrPanel.current?.closest('details');
    if (details) details.open = true;
    ocrPanel.current?.focus();
  }

  function closeSource() {
    setSelected(null);
    sourceTrigger.current?.focus();
  }

  /** An OCR document arrives only from the OCR panel, after identity on the image and every field were confirmed there. */
  function addOcrDocument(doc: SourceDoc) {
    setState(current => {
      const next = upsertDoc(current, { ...doc, scope: suggestScope(current, doc, latestText.current) });
      return { ...next, confirmedDocIds: [...new Set([...(next.confirmedDocIds ?? []), doc.id])] };
    });
    onDraftChange?.();
  }

  function addText() {
    if (!extraText.trim()) return;
    const doc = makeDoc({ id: newDocId(), name: copy.docDictation, kind: 'dictation', text: extraText });
    setState(current => upsertDoc(current, { ...doc, scope: suggestScope(current, doc, latestText.current) }));
    setExtraText('');
    onDraftChange?.();
  }

  function removeSource(id: string) {
    setState(current => {
      const removed = current.docs.find(doc => doc.id === id);
      const next = removeDoc(forgetSourceIdentity(current, id), id);
      return id === PASTE_ID ? { ...next, excludedPaste: removed?.text } : next;
    });
    setOcrOriginals(current => Object.fromEntries(Object.entries(current).filter(([, source]) => source.document !== id)));
    onDraftChange?.();
  }

  const patch = (id: string, change: Partial<{ scope: Scope; docDate: string | null }>) => {
    setState(current => ({ ...current, docs: current.docs.map(doc => (doc.id === id ? { ...doc, ...change } : doc)) }));
    onDraftChange?.();
  };

  function apply() {
    if (outputsBlocked || importController.current) return;
    if (!application || (collectionPreview && !window.confirm(collectionPreview))) return;
    const { plan, rows, changed } = application;
    const applied = plan.applied.length + rows.applied.length + rows.removed;
    const same = plan.alreadyPresent.length + rows.alreadyPresent.length;
    const none = plan.noTarget.length + rows.protectedKeys.length + pendingPlanKeys.size;
    const announce = quickEntry ? setApplicationStatus : setStatus;
    if (!applied && !same && !rows.changed && !none) { announce(copy.applyNothing); return; }
    if (quickEntry && (changed.length || rows.changed)) {
      setTransferUndo({
        fields: snapshotWorkspaceFields(current, plan.next, changed),
        before: lastCollections,
        applied: rows.changed ? rows.snapshot : lastCollections,
      });
    }
    if (rows.changed) {
      onApply(plan.next, changed, rows.next);
      setLastCollections(structuredClone(rows.snapshot));
    } else if (changed.length) onApply(plan.next, changed);
    if (quickEntry && (rows.changed || rows.alreadyPresent.length || rows.protectedKeys.length)) {
      const unresolved = review?.conflicts.some(conflict => conflict.itemKeys.some(key => !review.items[key]?.reviewed));
      onReviewedCollections?.(rows.next, !unresolved && !rows.protectedKeys.length);
    }
    announce(fillCopy(copy.applyDone, { applied, same, none }) +
      (rows.removed ? ` ${fillCopy(copy.applyRemoved, { count: rows.removed })}` : '') +
      (pendingPlanKeys.size ? ` ${workspaceCopy.planTransferPending}` : ''));
  }

  function undoTransfer() {
    if (!transferUndo || importController.current) return;
    const fields = planFinalUndo(transferUndo.fields, current);
    const restored = new Set<FinalNoteField>(fields.restored.filter(field => field !== 'plan' || !structuredPlanActive));
    const preserved = new Set<FinalNoteField>(fields.preserved);
    if (structuredPlanActive && fields.restored.includes('plan')) preserved.add('plan');
    const rows = reconcileIntegratedCollections({ reports: draft.reports, timeline: draft.timeline }, transferUndo.applied, transferUndo.before);
    for (const field of rows.affected) restored.add(field);
    for (const key of rows.applied) restored.add(rows.snapshot[key]?.bucket === 'timeline' ? 'evolution' : 'tests');
    for (const key of rows.protectedKeys) preserved.add(transferUndo.before[key]?.bucket === 'timeline' ? 'evolution' : 'tests');
    const collectionField = (key: string) => (transferUndo.before[key] ?? transferUndo.applied[key])?.bucket === 'timeline' ? 'evolution' : 'tests';
    rows.affected.forEach(field => restored.add(field));
    rows.applied.forEach(key => restored.add(collectionField(key)));
    rows.protectedKeys.forEach(key => preserved.add(collectionField(key)));
    const changed = fields.restored.filter(field => restored.has(field));
    if (rows.changed || changed.length) onApply(fields.next, changed, rows.changed ? rows.next : undefined);
    if (rows.changed) onReviewedCollections?.(rows.next, false);
    setLastCollections(structuredClone(rows.snapshot));
    setTransferUndo(null);
    const names = (values: Set<FinalNoteField>) => [...values].map(field => workspaceCopy.labels[field]).join(', ');
    setApplicationStatus([
      restored.size ? fillCopy(workspaceCopy.undoRestored, { fields: names(restored) }) : workspaceCopy.undoNothing,
      preserved.size ? fillCopy(workspaceCopy.undoPreserved, { fields: names(preserved) }) : '',
    ].filter(Boolean).join(' '));
  }

  async function copyReport() {
    if (outputsBlocked || importController.current) return;
    try { await navigator.clipboard.writeText(report.text); setStatus(copy.copied); } catch { setStatus(copy.copyFailed); }
  }

  function downloadJson() {
    if (outputsBlocked || importController.current) return;
    const blob = new Blob([buildJson(state, note)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'integrated-note.json'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function useAsReport() {
    if (outputsBlocked || importController.current || (quickEntry && pendingItems.length > 0)) return;
    const result = onUseAsReport(report.text);
    setStatus(result === 'reconcile' ? '' : result === 'added' ? copy.usedAsReport : copy.usedAsReportExists);
  }

  const context = selected ? sourceContext(state, selected.source) : null;
  const history = note.items.filter(item => isHistorySection(item.section));
  const episode = note.items.filter(item => !isHistorySection(item.section) && item.scope === 'current');
  const prior = note.items.filter(item => !isHistorySection(item.section) && item.scope === 'prior');
  const unassignedCount = episode.filter(item => item.section === 'unassigned').length;
  const unacknowledged = note.flags.filter(flag => !flag.acknowledged);
  const severityLabel = { info: copy.severityInfo, warn: copy.severityWarn, alert: copy.severityAlert };

  const isSelectedSource = (itemKey: string, source: ItemSource) => selected?.itemKey === itemKey && selected.source.docId === source.docId && selected.source.start === source.start && selected.source.end === source.end;

  function editItem(key: string, patch: Override) {
    setApplicationStatus('');
    setState(current => setOverride(current, key, patch, quickEntry ? note : undefined));
    onDraftChange?.();
  }

  function markReviewed(key: string, value: boolean) {
    if (outputsBlocked) return;
    setState(current => setItemReviewed(current, note, key, value));
    setApplicationStatus('');
    onDraftChange?.();
  }

  function reviewRoutine() {
    if (outputsBlocked || !routineItems.length || !window.confirm(fillCopy(liveCopy.routineConfirm, { count: routineItems.length }))) return;
    setState(current => routineItems.reduce((next, item) => setItemReviewed(next, note, item.key), current));
    setApplicationStatus('');
    onDraftChange?.();
  }

  function focusItem(key: string | undefined) {
    if (key) document.getElementById(documentId + '-' + key)?.focus();
  }

  function startAddendum(key: string) {
    setAddingTo(key);
  }

  function saveAddendum(key: string) {
    const addendum = addendumDrafts[key];
    if (outputsBlocked || !addendum?.trim()) return;
    setState(current => addItemAddendum(current, note, key, addendum.trim()));
    setAddingTo(null);
    setAddendumDrafts(previous => { const next = { ...previous }; delete next[key]; return next; });
    setApplicationStatus('');
    onDraftChange?.();
  }

  function renderItem(item: Item) {
    const flags = flagsByItem.get(item.key) ?? [];
    const itemReview = review?.items[item.key];
    const locked = Boolean(itemReview?.locked);
    const conflict = locked ? review?.conflicts.find(group => group.itemKeys.includes(item.key)) : undefined;
    const itemFlags = quickEntry ? flags.filter(flag => flag.severity !== 'info'
      && !(conflict && (flag.code === 'lab_value_conflict' || flag.code === 'lab_value_undated_conflict'))) : flags;
    const editor = <>
      <label className="mt-2 block">
        <span className="sr-only">{copy.itemText} · {labels[item.section]}</span>
        <textarea className="input min-h-16 resize-y" value={item.text}
          onChange={event => editItem(item.key, { text: event.target.value === item.raw ? undefined : event.target.value })} />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 max-w-full items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">{copy.moveTo}</span>
          <select className="input min-w-0 flex-1 truncate" value={item.section} onChange={event => editItem(item.key, { section: event.target.value as Section })}>
            {PICKABLE.concat(item.section === 'unassigned' ? ['unassigned'] : []).map(section => <option key={section} value={section}>{labels[section]}</option>)}
          </select>
        </label>
        {item.edited && <button type="button" className="btn-ghost min-h-11" onClick={() => editItem(item.key, { text: undefined })}>{copy.restoreOriginal}</button>}
        <button type="button" className="btn-ghost min-h-11" onClick={() => editItem(item.key, { deleted: true })}>{copy.deleteItem}</button>
      </div>
    </>;
    return (
      <li key={item.key} id={documentId + '-' + item.key} tabIndex={quickEntry ? -1 : undefined}
        className={quickEntry ? 'ld-item' : 'rounded-xl border border-border p-3'} data-testid="integration-item" data-live-reviewed={itemReview?.reviewed}
        onKeyDown={event => {
          if (!quickEntry || event.altKey || event.ctrlKey || event.metaKey || event.target !== event.currentTarget) return;
          const key = event.key.toLowerCase();
          if (key === 'e') {
            event.preventDefault();
            if (locked && !outputsBlocked) startAddendum(item.key);
            else if (!locked) {
              const details = event.currentTarget.querySelector<HTMLDetailsElement>('details[data-live-editor]');
              if (details) { details.open = true; details.querySelector('textarea')?.focus(); }
            }
          } else if (key === 'r') {
            event.preventDefault(); markReviewed(item.key, !itemReview?.reviewed);
          } else if (key === 'j' || key === 'k') {
            const index = note.items.indexOf(item);
            const next = note.items[index + (key === 'j' ? 1 : -1)];
            if (next) { event.preventDefault(); focusItem(next.key); }
          } else if (key === 'Enter') {
            event.currentTarget.querySelector<HTMLButtonElement>('[data-live-source]')?.click();
          }
        }}>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!quickEntry && <span className="chip">{labels[item.section]}</span>}
          {quickEntry && (item.date || item.time) && <span className="text-muted"><bdi>{[item.date, item.time].filter(Boolean).join(' · ')}</bdi></span>}
          {item.edited && <span className="chip">{copy.editedChip}</span>}
          {item.guessed && !quickEntry && <span className="chip">{copy.inferredChip}</span>}
          {item.manual && <span className="chip">{copy.manualChip}</span>}
          {item.med && <span className="chip">{(copy.medStatus as Record<string, string>)[item.med.status]}</span>}
        </div>
        {quickEntry ? <p className="ld-body" dir="auto">{item.text}</p> : editor}
        {quickEntry && locked && conflict && conflict.itemKeys[0] === item.key && <div className="ld-conflict" data-testid="live-discrepancy">
          <strong>{liveCopy.discrepancy}</strong>
          <ul>{conflict.points.flatMap(point => point.sources.map(source => <li key={point.itemKey + '-' + source.number}><bdi>{source.literal}</bdi>
            <small>{copy.sourceLabel} {source.number} · <bdi>{state.docs[source.number - 1]?.name}</bdi></small></li>))}</ul>
        </div>}
        {itemReview?.addenda.map(entry => <p className="ld-ad-saved" key={entry.id}><strong>{liveCopy.addendum}</strong> · <bdi>{entry.text}</bdi></p>)}
        <div className={quickEntry ? 'ld-tools' : undefined}>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {item.sources.map((source, index) => (
            <button key={index} type="button" data-live-source className="btn-ghost min-h-11 max-w-full break-words text-start"
              ref={button => { if (button && isSelectedSource(item.key, source)) sourceTrigger.current = button; }}
              aria-expanded={isSelectedSource(item.key, source)}
              aria-controls={selected?.itemKey === item.key && context ? originalId : undefined}
              onClick={event => { if (isSelectedSource(item.key, source)) { closeSource(); return; } sourceTrigger.current = event.currentTarget; setSelected({ itemKey: item.key, source }); }}>
              {copy.consult} · {state.docs.find(doc => doc.id === source.docId)?.name ?? ''}
            </button>
          ))}
        </div>
        {quickEntry && <div className="ld-actions">
          {!locked && <details data-live-editor><summary>{copy.quickEntry.edit}</summary>
            {item.guessed && <p className="text-xs text-muted">{copy.inferredChip}</p>}{editor}
          </details>}
          {locked && <button type="button" className="btn-ghost" data-testid="live-addendum" disabled={outputsBlocked} onClick={() => startAddendum(item.key)}>{liveCopy.addendum}</button>}
          <button type="button" className="btn-ghost ld-review" data-testid="live-review-item" aria-pressed={itemReview?.reviewed ?? false} disabled={outputsBlocked}
            onClick={() => markReviewed(item.key, !itemReview?.reviewed)}>{itemReview?.reviewed ? '✓ ' + liveCopy.reviewed : locked ? liveCopy.conflictReview : liveCopy.review}</button>
        </div>}
        </div>
        {quickEntry && locked && addingTo === item.key && <form className="ld-addendum" onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); setAddingTo(null); focusItem(item.key); }
        }} onSubmit={event => { event.preventDefault(); saveAddendum(item.key); }}>
          <label><span className="label">{liveCopy.addendum}</span><textarea autoFocus className="input" value={addendumDrafts[item.key] ?? ''} onChange={event => { const value = event.target.value; setAddendumDrafts(previous => ({ ...previous, [item.key]: value })); }} /></label>
          <button type="submit" className="btn-primary" data-testid="live-save-addendum" disabled={!addendumDrafts[item.key]?.trim() || outputsBlocked}>{liveCopy.saveAddendum}</button>
        </form>}
        {itemFlags.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {itemFlags.map(flag => <li key={flag.id} className={flag.severity === 'alert' ? 'font-semibold text-danger' : 'text-warn'}>• {flagText(flag)}</li>)}
          </ul>
        )}
        {selected?.itemKey === item.key && context && (
          <div id={originalId} className="mt-3 min-w-0 rounded-xl border border-primary bg-surface-2 p-3" data-testid="integration-original" role="region" aria-labelledby={`${originalId}-title`}
            onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); closeSource(); } }}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h6 id={`${originalId}-title`} ref={sourceHeading} tabIndex={-1} className="min-w-0 break-words font-semibold">{copy.readOriginal} · {context.docName}</h6>
              <button type="button" className="btn-ghost min-h-11" onClick={closeSource}>{copy.hideOriginal}</button>
            </div>
            <pre className="mt-2 whitespace-pre-wrap break-words text-sm">{context.before}<mark data-testid="integration-quote">{context.quote}</mark>{context.after}</pre>
          </div>
        )}
      </li>
    );
  }

  const group = (title: string, items: Item[]) => items.length > 0 && (
    <div className={quickEntry ? "ld-group" : "mt-4"} key={title}>
      <h4 className="font-bold">{title}</h4>
      {SECTIONS.map(section => {
        const own = items.filter(item => item.section === section);
        return own.length > 0 && (
          <div key={section} className={quickEntry ? "ld-section" : "mt-2"}>
            <h5 className="text-sm font-semibold text-muted">{labels[section]}</h5>
            <ul className="mt-1 space-y-2">{own.map(renderItem)}</ul>
          </div>
        );
      })}
    </div>
  );

  const addTextControls = <>
    <label className="mt-3 block"><span className="label">{copy.addTextLabel}</span>
      <textarea ref={reviewedText} className="input mt-1 min-h-20 resize-y" value={extraText} placeholder={copy.addTextPlaceholder} onChange={event => setExtraText(event.target.value)} data-testid="integration-extra-text" />
    </label>
    <button type="button" className="btn-ghost mt-2 min-h-11" disabled={!extraText.trim()} onClick={addText} data-testid="integration-add-text">{copy.addTextButton}</button>
  </>;
  const applyButton = <button type="button" className="btn-primary min-h-11" disabled={outputsBlocked || (quickEntry && note.items.length > 0 && reviewedCount === 0 && !collectionPreview)} onClick={apply} aria-describedby={collectionPreview ? 'integration-collection-changes' : undefined} data-testid="integration-apply">{copy.applyToNote}</button>;
  const automaticStatus = quickEntry && state.docs.length > 0 ? fillCopy(copy.extractDone, { items: note.items.length, docs: state.docs.length, flags: unacknowledged.length }) : '';
  const languageControls = <>
    <label className="label" htmlFor="integration-input-language">{copy.inputLanguage}</label>
    <select id="integration-input-language" ref={inputLanguage} className="input" data-testid="integration-input-language" value={state.inputLanguage ?? ''}
      onChange={event => { setState(current => ({ ...current, inputLanguage: event.target.value || null })); onDraftChange?.(); }}>
      <option value="">{copy.inputLanguageAuto}</option>
      {LANGUAGES.map(language => <option key={language.code} value={language.code} lang={language.htmlLang}>{language.label} ({language.code} · {(copy.support as Record<string, string>)[supportOf(language.code)] ?? supportOf(language.code)})</option>)}
    </select>
    <p className="mt-1 text-xs text-muted">{copy.inputLanguageHint}</p>
  </>;
  const ocrControls = <div id={ocrId} ref={ocrPanel} tabIndex={-1} role="group" aria-label={copy.ocr.title} className="scroll-mt-4" data-testid="integration-ocr-target">
    <OcrReviewPanel language={state.inputLanguage} onApply={addOcrDocument} onUseText={() => {
      if (quickEntry) setSourcesExpanded(true);
      const details = reviewedText.current?.closest('details');
      if (details) details.open = true;
      reviewedText.current?.focus();
    }} />
  </div>;

  return (
    <section className={quickEntry ? "live-document" : "space-y-4"} aria-labelledby="integration-title" data-testid="integration-panel">
      {!quickEntry && <div className={card}>
        <h2 id="integration-title" className="text-lg font-bold">{copy.title}</h2>
        <p className="mt-1 text-sm text-muted">{copy.intro}</p>
        <p className="mt-2 text-xs text-muted">{copy.privacyNote}</p>
        {identifierWarning && <p role="alert" className="mt-3 rounded-xl border border-danger p-3 text-sm font-semibold text-danger">{copy.privacyNote}</p>}
      </div>}

      {quickEntry && <div className="ld-header"><div><h2 id="integration-title">{liveCopy.title}</h2></div>
        {note.items.length > 0 && <div className="ld-progress"><span>{fillCopy(liveCopy.progress, { done: reviewedCount, total: note.items.length })}</span>
          <progress aria-label={liveCopy.reviewed} max={note.items.length} value={reviewedCount} /></div>}
      </div>}
      {quickEntry && identifierWarning && <p role="alert" className="rounded-xl border border-danger p-3 text-sm font-semibold text-danger">{workspaceCopy.privacy}</p>}
      <div className={quickEntry ? 'ld-entry' : card}>
        {quickEntry && <button type="button" className="ld-source-toggle" data-testid="live-toggle-sources" aria-expanded={sourcesExpanded} aria-controls={sourcesId} onClick={() => setSourcesExpanded(value => !value)}>
          <span>{liveCopy.sources}</span><span aria-hidden="true">{sourcesExpanded ? '−' : '+'}</span>
        </button>}
        <div id={sourcesId} hidden={quickEntry && !sourcesExpanded} className={quickEntry ? 'ld-entry-body' : undefined}>
        {quickEntry ? <>
          <label className="mt-3 block">
            <span className="label">{workspaceCopy.originalLabel}</span>
            <textarea data-testid="free-text-original" className="input mt-1 min-h-36 resize-y leading-relaxed" dir="auto"
              value={text} autoComplete="off" spellCheck placeholder={workspaceCopy.originalPlaceholder}
              onChange={event => { setText(event.target.value); setStatus(''); setApplicationStatus(''); onDraftChange?.(); }}
              onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
              onKeyDown={event => {
                if (composing || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); extract(); }
              }} />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost min-h-11" onClick={() => extract()} disabled={composing || (!text.trim() && state.docs.length === 0)} data-testid="integration-extract">{copy.extract}</button>
            <span className="text-xs text-muted">{workspaceCopy.structureHint} · {copy.privacyNote}</span>
          </div>
        </> : <h3 className="font-bold">{copy.docsTitle}</h3>}
        <label className="mt-3 block rounded-xl border border-dashed border-border p-3">
          <span className="label">{copy.addFiles}</span>
          <input type="file" ref={fileInputRef} multiple className="mt-1 w-full max-w-full" data-testid="integration-files" aria-label={copy.addFiles} aria-describedby="integration-files-hint" disabled={importProgress !== null}
            accept=".txt,.csv,.json,.xml,.pdf" onChange={event => { void addFiles(event.target.files); event.target.value = ''; }} />
          <span id="integration-files-hint" className="mt-1 block text-xs text-muted">{copy.addFilesHint}</span>
        </label>
        <p id="integration-import-progress" tabIndex={-1} role="status" aria-live="polite" aria-atomic="true" className="mt-2 break-words text-sm text-muted" data-testid="integration-import-progress">
          {importProgress ? fillCopy(copy.importProgress, importProgress) : ''}
        </p>
        {quickEntry ? <details className="mt-1" data-testid="integration-extra-controls"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{copy.addTextLabel}</summary>{addTextControls}</details> : addTextControls}
        {notices.length > 0 && <ul role="status" className="mt-3 space-y-1 text-sm text-warn">{notices.map(message => <li key={message}>{message}</li>)}</ul>}
        {state.docs.some(doc => doc.scanned) && <button type="button" className="btn-ghost mt-2 min-h-11" onClick={openOcr} aria-controls={ocrId} data-testid="integration-go-ocr">{copy.openOcr}</button>}
        {state.docs.length > 0 && (
          <ul className="mt-3 space-y-2" data-testid="integration-docs">
            {state.docs.map((doc, index) => (
              <li key={doc.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2 text-sm">
                <strong className="min-w-0 break-words">{quickEntry && <>{copy.sourceLabel} {index + 1} · </>}<bdi>{doc.name}</bdi></strong>
                {doc.pages ? <span className="chip">{doc.pages} p.</span> : null}
                {doc.scanned && <span className="chip text-warn">{copy.severityWarn}</span>}
                <label className="flex items-center gap-1"><span>{copy.scopeLabel}</span>
                  <select className="input" value={doc.scope} onChange={event => patch(doc.id, { scope: event.target.value as Scope })}>
                    <option value="current">{copy.scopeCurrent}</option><option value="prior">{copy.scopePrior}</option>
                  </select>
                </label>
                <label className="flex items-center gap-1"><span>{copy.docDateLabel}</span>
                  <input type="date" className="input" value={doc.docDate ?? ''} onChange={event => patch(doc.id, { docDate: event.target.value || null })} />
                </label>
                {doc.id !== PASTE_ID && <button type="button" className="btn-ghost min-h-11" onClick={() => removeSource(doc.id)}>{copy.remove}</button>}
                {quickEntry && doc.id !== PASTE_ID && doc.text && <details className="w-full min-w-0">
                  <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.readOriginal}</summary>
                  <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">{doc.text}</pre>
                </details>}
              </li>
            ))}
          </ul>
        )}
        {quickEntry ? <details className="mt-1">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{copy.inputLanguage}</summary>
          {languageControls}
        </details> : <div className="mt-3">{languageControls}</div>}
        {!quickEntry && <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary min-h-11" onClick={() => extract()} data-testid="integration-extract">{copy.extract}</button>
          <span className="text-xs text-muted">{copy.extractHint}</span>
        </div>}
        {pasteExcluded && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span>{copy.docPaste}</span>
          <button type="button" className="btn-ghost min-h-11" onClick={() => extract(true)}>{copy.addTextButton}</button>
        </p>}
        {stale && <p role="status" className="mt-2 text-sm text-warn">{quickEntry ? copy.quickEntry.updating : copy.pasteChanged}</p>}
        </div>
        <p role="status" aria-live="polite" className="mt-2 text-sm text-muted" data-testid="integration-status">{status || (!stale ? automaticStatus : '')}</p>
      </div>

      {quickEntry ? <details className={card}>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{copy.ocr.title}</summary>
        {ocrControls}
      </details> : ocrControls}

      {(note.quarantined.length > 0 || note.referenceDocId) && (
        <div role={note.quarantined.length > 0 ? 'alert' : 'status'} className="rounded-2xl border border-danger bg-surface p-4 text-sm" data-testid="integration-blocked">
          {note.referenceDocId && (
            <p className="mb-2 flex flex-wrap items-center gap-2" data-testid="integration-reference">
              <span className="font-semibold">{fillCopy(copy.referenceChosen, { name: state.docs.find(candidate => candidate.id === note.referenceDocId)?.name ?? note.referenceDocId })}</span>
              <button type="button" className="btn-ghost min-h-11" onClick={() => setState({ ...state, referenceDocId: null, confirmedDocIds: [] })}>{copy.changeReference}</button>
            </p>
          )}
          {note.quarantined.length > 0 && (
            <>
              <p className="font-bold text-danger">{copy.blockedTitle}</p>
              <p className="mt-1">{note.needsReference ? copy.referenceNeeded : copy.blockedText}</p>
              <ul className="mt-2 space-y-2">
                {note.quarantined.map(entry => {
                  const doc = state.docs.find(candidate => candidate.id === entry.docId);
                  const reasons = entry.reasons.map(reason => (copy.reasons as Record<string, string>)[reason] ?? reason).join(', ');
                  return (
                    <li key={entry.docId} className="flex flex-wrap items-center gap-2" data-testid="integration-quarantined">
                      <span className="font-semibold">{fillCopy(copy.quarantinedDoc, { name: doc?.name ?? entry.docId, reasons })}</span>
                      {note.needsReference && !entry.reasons.includes('ocr') && (
                        <button type="button" className="btn-ghost min-h-11" data-testid="integration-set-reference" onClick={() => setState({ ...state, referenceDocId: entry.docId, confirmedDocIds: [] })}>{copy.setReference}</button>
                      )}
                      {doc?.ocr
                        ? <span className="text-xs text-muted" data-testid="integration-ocr-reconfirm">{copy.ocr.reconfirm}</span>
                        : <button type="button" className="btn-ghost min-h-11" onClick={() => setState({ ...state, confirmedDocIds: [...(state.confirmedDocIds ?? []), entry.docId] })}>{copy.confirmDoc}</button>}
                      <button type="button" className="btn-ghost min-h-11" onClick={() => removeSource(entry.docId)}>{copy.remove}</button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {(note.items.length > 0 || note.removedItems.length > 0) && (
        <div className={quickEntry ? 'ld-layout' : card} aria-busy={stale || importProgress !== null} data-testid="integration-note">
          {quickEntry && <aside className="ld-rail" aria-label={liveCopy.queue} data-testid="live-review-queue">
            <h3>{liveCopy.queue}</h3>
            <p>{fillCopy(liveCopy.progress, { done: reviewedCount, total: note.items.length })}</p>
            <ul>{(review?.conflicts ?? []).map(conflict => <li key={conflict.id} className="ld-queue-conflict"><button type="button" onClick={() => focusItem(conflict.itemKeys[0])}>
              <strong>{liveCopy.discrepancy}</strong>
              <small>{conflict.itemKeys.every(key => review?.items[key]?.reviewed) ? '✓ ' + liveCopy.reviewed : liveCopy.pending}</small><span dir="auto">{conflict.name || labels[conflict.section]}{conflict.points.some(point => point.value) && ' · ' + conflict.points.map(point => [point.value, point.unit].filter(Boolean).join(' ')).join(' / ')}</span>
            </button></li>)}
            {SECTIONS.map(section => {
              const pending = pendingItems.filter(item => item.section === section && !review?.items[item.key]?.locked);
              return pending.length > 0 && <li key={section}><button type="button" onClick={() => focusItem(pending[0]?.key)}>{labels[section]}<span className="ld-count">{pending.length}</span></button></li>;
            })}</ul>
            {routineItems.length > 0 && <button type="button" className="ld-routine" disabled={outputsBlocked} data-testid="live-review-routine" onClick={reviewRoutine}>{liveCopy.reviewRoutine} ({routineItems.length})</button>}
          </aside>}
          <div className={quickEntry ? 'ld-sheet' : undefined}>
          <h3 id={documentId} tabIndex={-1} className="font-bold">{quickEntry ? copy.quickEntry.draft : copy.structuredTitle}</h3>
          {group(copy.historyGroup, history)}
          {group(copy.episodeGroup, episode)}
          {group(copy.priorGroup, prior)}
          {note.items.length > 0 && note.missing.length > 0 && (
            <p className="mt-4 text-sm" data-testid="integration-missing"><strong>{copy.notDocumentedTitle}:</strong> {note.missing.map(section => labels[section]).join(', ')} — {unassignedCount > 0 ? fillCopy(copy.notClassified, { count: unassignedCount }) : copy.notDocumented}.{unassignedCount > 0 && ` ${fillCopy(copy.unassignedHint, { count: unassignedCount })}`}</p>
          )}
          {note.removedItems.length > 0 && (
            <div className="mt-4 text-sm"><strong>{copy.deletedItems}</strong>
              <ul className="mt-1 space-y-1">{note.removedItems.map(({ key, section, text }) => (
                <li key={key} className="flex flex-wrap items-center gap-2"><span className="chip">{labels[section]}</span><span className="min-w-0 break-words">{text}</span>
                  <button type="button" className="btn-ghost min-h-11" onClick={() => editItem(key, { deleted: false })}>{copy.restoreItem}</button></li>
              ))}</ul>
            </div>
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto]">
            <label className="flex min-w-0 max-w-full items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">{copy.moveTo}</span>
              <select className="input min-w-0 flex-1 truncate" value={manualSection} onChange={event => setManualSection(event.target.value as Section)}>{PICKABLE.map(section => <option key={section} value={section}>{labels[section]}</option>)}</select>
            </label>
            <input className="input" aria-label={copy.addManualLabel} placeholder={copy.addManualPlaceholder} value={manualText} onChange={event => setManualText(event.target.value)} />
            <button type="button" className="btn-ghost min-h-11" disabled={!manualText.trim()} onClick={() => { setState(addManual(state, manualSection, manualText)); setManualText(''); onDraftChange?.(); }}>{copy.addManualButton}</button>
          </div>
          </div>
        </div>
      )}

      {note.flags.length > 0 && (
        <div className={card} data-testid="integration-flags">
          <h3 className="font-bold">{copy.flagsTitle} ({unacknowledged.length})</h3>
          <ul className="mt-2 space-y-2">
            {[...note.flags].sort((a, b) => ({ alert: 0, warn: 1, info: 2 })[a.severity] - ({ alert: 0, warn: 1, info: 2 })[b.severity]).map(flag => (
              <li key={flag.id} className={`rounded-xl border p-2 text-sm ${flag.severity === 'alert' ? 'border-danger' : 'border-border'}`}>
                <span className="chip">{severityLabel[flag.severity]}</span> {flagText(flag)}
                {flag.acknowledged
                  ? <span className="ms-2 text-xs text-muted">{copy.acknowledged}</span>
                  : <button type="button" className="btn-ghost ms-2 min-h-11" onClick={() => setState({ ...state, acknowledged: [...state.acknowledged, flag.id] })}>{copy.acknowledge}</button>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {note.meds.length > 0 && (
        <div className={card} data-testid="integration-meds">
          <h3 className="font-bold">{copy.medsTitle}</h3>
          <ul className="mt-2 space-y-1 text-sm">{note.meds.map(row => (
            <li key={row.key}><strong>{row.display}</strong>{row.conflict ? <span className="ms-1 font-semibold text-warn">({copy.medConflict})</span> : null}: {row.entries.map(entry => `${(copy.medStatus as Record<string, string>)[entry.status]}${entry.dose ? ` ${entry.dose}` : ''}${entry.freq ? ` ${entry.freq}` : ''}`).join(' · ')}</li>
          ))}</ul>
        </div>
      )}

      {note.series.length > 0 && (
        <div className={card}>
          <h3 className="font-bold">{copy.seriesTitle}</h3>
          <ul className="mt-2 space-y-1 text-sm">{note.series.map(entry => (
            <li key={entry.key}><strong>{entry.name}</strong>: {entry.points.map(point => `${point.date ?? '—'}${point.time ? ` ${point.time}` : ''} ${point.value}${point.unit ? ` ${point.unit}` : ''}`).join(' → ')}</li>
          ))}</ul>
        </div>
      )}

      {note.orphans.length > 0 && (
        <div className={card} role="status"><h3 className="font-bold">{copy.orphansTitle}</h3><p className="text-sm">{copy.orphansText}</p>
          <ul className="mt-1 text-sm">{note.orphans.map(orphan => <li key={orphan.key}>{orphan.override.text ?? orphan.override.section ?? '—'}</li>)}</ul></div>
      )}

      {collectionPreview && <p id="integration-collection-changes" role="status" className="text-sm">{collectionPreview}</p>}
      {((quickEntry && (note.items.length > 0 || transferUndo)) || (!note.items.length && Object.keys(lastCollections).length > 0)) && <div className="flex flex-wrap gap-2">
        {((quickEntry && note.items.length > 0) || (!note.items.length && Object.keys(lastCollections).length > 0)) && applyButton}
        {quickEntry && transferUndo && <button type="button" className="btn-ghost min-h-11" disabled={importProgress !== null} onClick={undoTransfer} data-testid="integration-undo">{workspaceCopy.undoProposal}</button>}
      </div>}
      {quickEntry && <p role="status" className="text-sm text-muted" data-testid="integration-apply-status">{applicationStatus}</p>}
      {note.items.length > 0 && (
        <div className={card} data-testid="integration-reports">
          <h3 className="font-bold">{copy.reportsTitle}</h3>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={copy.reportsTitle}>
            {REPORT_KINDS.map(option => (
              <button key={option} type="button" aria-pressed={kind === option} className={`btn min-h-11 ${kind === option ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setKind(option)}>
                {(copy.reportKinds as Record<string, string>)[option]}
              </button>
            ))}
          </div>
          {stale ? (
            <div className="mt-3 rounded-xl border border-warn p-3">
              <p id="integration-stale-report" role="status" className="text-sm">{copy.pasteChanged}</p>
              <button type="button" className="btn-primary mt-2 min-h-11" onClick={() => extract()}>{copy.extract}</button>
            </div>
          ) : (
            <textarea readOnly className="input mt-3 min-h-[14rem] resize-y leading-relaxed" value={report.text} aria-label={(copy.reportKinds as Record<string, string>)[kind]} data-testid="integration-report" />
          )}
          <div className="mt-3 flex flex-wrap gap-2" aria-describedby={stale ? 'integration-stale-report' : importProgress ? 'integration-import-progress' : undefined}>
            <button type="button" className="btn-ghost min-h-11" disabled={outputsBlocked} onClick={() => void copyReport()} data-testid="integration-copy">{copy.copy}</button>
            <button type="button" className="btn-ghost min-h-11" disabled={outputsBlocked} onClick={downloadJson}>{copy.downloadJson}</button>
            <button type="button" className="btn-ghost min-h-11" disabled={outputsBlocked || (quickEntry && pendingItems.length > 0)} aria-describedby={quickEntry && pendingItems.length ? documentId + '-pending' : undefined} onClick={useAsReport} data-testid="integration-use-report">{copy.useAsReport}</button>
            {!quickEntry && applyButton}
          </div>
          {quickEntry && pendingItems.length > 0 && <p id={documentId + '-pending'} className="mt-2 text-sm text-muted">{liveCopy.pending} · {pendingItems.length}</p>}
          {importProgress && <p className="mt-2 break-words text-sm text-muted">{fillCopy(copy.importProgress, importProgress)}</p>}
          {pendingPlanKeys.size > 0 && <p className="mt-2 rounded-xl border border-warn p-3 text-sm" data-testid="integration-plan-pending">{workspaceCopy.planTransferPending}</p>}
          <p className="mt-2 text-xs text-muted">{copy.exportHint}</p>
          <p className="mt-1 text-xs text-muted">{copy.llmNote}</p>
        </div>
      )}
    </section>
  );
}
