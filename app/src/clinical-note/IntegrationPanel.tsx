import { useMemo, useRef, useState } from 'react';
import { useNoteDraftField } from './draft';
import { fillCopy, useIntegrationCopy } from './integrationCopy';
import {
  addManual, integrate, makeDoc, removeDoc, setOverride, sourceContext, suggestScope, upsertDoc,
  type Flag, type Item, type ItemSource, type Scope, type SourceDoc,
} from './integration/engine';
import { ingestFile, newDocId } from './integration/ingest';
import OcrReviewPanel from './OcrReviewPanel';
import { supportOf } from './integration/docinfo';
import { LANGUAGES } from '../i18n';
import { buildJson, buildReport, planFieldApplication, REPORT_KINDS, type ReportKind } from './integration/reports';
import { SECTIONS, isHistorySection, type Section } from './integration/terms';
import type { NoteField } from './textStructuring';

type Props = {
  current: Record<NoteField, string>;
  onApply: (next: Record<NoteField, string>, changed: NoteField[]) => void;
  /** Adds the report to the professional discharge report when it is empty. */
  onUseAsReport: (text: string) => 'added' | 'exists';
  hasIdentifier: (text: string) => boolean;
};

const card = 'rounded-2xl border border-border bg-surface p-4 shadow-card';
const PASTE_ID = 'paste';
const PICKABLE: Section[] = SECTIONS.filter(section => section !== 'unassigned');

/**
 * Multi-document integration on the existing "text" screen. The big text box above is the pasted document; more
 * documents are added here. Everything is extracted literally, shown with its source and discrepancies, and stays
 * editable. Nothing leaves the device.
 */
export default function IntegrationPanel({ current, onApply, onUseAsReport, hasIdentifier }: Props) {
  const copy = useIntegrationCopy();
  const [state, setState] = useNoteDraftField('integration');
  const [text] = useNoteDraftField('workspaceText');
  const [notices, setNotices] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<ItemSource | null>(null);
  const [extraText, setExtraText] = useState('');
  const [kind, setKind] = useState<ReportKind>('emergency');
  const [manualSection, setManualSection] = useState<Section>('exam');
  const [manualText, setManualText] = useState('');
  const busy = useRef(false);

  const note = useMemo(() => integrate(state), [state]);
  const labels = copy.sections as Record<Section, string>;
  const pasteDoc = state.docs.find(doc => doc.id === PASTE_ID);
  const stale = (pasteDoc?.text ?? '') !== text && (text.trim() !== '' || pasteDoc !== undefined);
  const flagsByItem = useMemo(() => {
    const map = new Map<string, Flag[]>();
    for (const flag of note.flags) for (const key of flag.itemKeys) map.set(key, [...(map.get(key) ?? []), flag]);
    return map;
  }, [note.flags]);
  const report = useMemo(() => buildReport(kind, note, {
    title: copy.reportHeading as Record<ReportKind, string>, sections: labels,
    groups: { history: copy.historyGroup, episode: copy.episodeGroup, prior: copy.priorGroup, unassigned: labels.unassigned }, notDocumented: copy.notDocumented, notClassified: copy.notClassified,
  }, state), [kind, note, copy, labels, state]);
  const identifierWarning = hasIdentifier(text) || state.docs.some(doc => hasIdentifier(doc.text));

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

  function extract() {
    const trimmed = text.trim();
    if (!trimmed && state.docs.length === 0) { setStatus(copy.nothingToExtract); return; }
    const next = trimmed
      ? upsertDoc(state, makeDoc({ id: PASTE_ID, name: copy.docPaste, kind: 'paste', text, scope: pasteDoc?.scope ?? 'current', docDate: pasteDoc?.docDate ?? undefined }))
      : removeDoc(state, PASTE_ID);
    const result = integrate(next);
    setState(next);
    setStatus(fillCopy(copy.extractDone, { items: result.items.length, docs: next.docs.length, flags: result.flags.filter(flag => !flag.acknowledged).length }));
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length || busy.current) return;
    busy.current = true;
    const messages: string[] = [];
    let next = state;
    const controller = new AbortController();
    try {
      for (const file of Array.from(files)) {
        const outcome = await ingestFile(file, controller.signal);
        if (outcome.status === 'error') {
          const key = { too_large: 'errorTooLarge', unsupported: 'errorUnsupported', unreadable: 'errorUnreadable', too_long: 'errorTooLong' }[outcome.reason] as keyof typeof copy;
          messages.push(fillCopy(copy[key] as string, { name: outcome.name }));
          continue;
        }
        if (outcome.status === 'scanned') messages.push(fillCopy(copy.scannedNotice, { name: outcome.doc.name }));
        next = upsertDoc(next, { ...outcome.doc, scope: suggestScope(next, outcome.doc, text) });
      }
    } finally { busy.current = false; }
    setNotices(messages);
    setState(next);
    setStatus(fillCopy(copy.extractDone, { items: integrate(next).items.length, docs: next.docs.length, flags: integrate(next).flags.length }));
  }

  /** An OCR document arrives only from the OCR panel, after identity on the image and every field were confirmed there. */
  function addOcrDocument(doc: SourceDoc) {
    const next = upsertDoc(state, { ...doc, scope: suggestScope(state, doc, text) });
    setState({ ...next, confirmedDocIds: [...new Set([...(state.confirmedDocIds ?? []), doc.id])] });
    setStatus(fillCopy(copy.extractDone, { items: integrate({ ...next, confirmedDocIds: [...(state.confirmedDocIds ?? []), doc.id] }).items.length, docs: next.docs.length, flags: 0 }));
  }

  function addText() {
    if (!extraText.trim()) return;
    setState(upsertDoc(state, makeDoc({ id: newDocId(), name: copy.docDictation, kind: 'dictation', text: extraText.trim() })));
    setExtraText('');
  }

  const patch = (id: string, change: Partial<{ scope: Scope; docDate: string | null }>) =>
    setState(current => ({ ...current, docs: current.docs.map(doc => (doc.id === id ? { ...doc, ...change } : doc)) }));

  function apply() {
    if (note.blocking) return;
    const plan = planFieldApplication(note, current, labels);
    const changed = (Object.keys(plan.next) as NoteField[]).filter(field => plan.next[field] !== current[field]);
    if (!plan.applied.length && !plan.alreadyPresent.length) { setStatus(copy.applyNothing); return; }
    if (changed.length) onApply(plan.next, changed);
    setStatus(fillCopy(copy.applyDone, { applied: plan.applied.length, same: plan.alreadyPresent.length, none: plan.noTarget.length }));
  }

  async function copyReport() {
    try { await navigator.clipboard.writeText(report.text); setStatus(copy.copied); } catch { setStatus(copy.copyFailed); }
  }

  function downloadJson() {
    const blob = new Blob([buildJson(state, note)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'integrated-note.json'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const context = selected ? sourceContext(state, selected) : null;
  const history = note.items.filter(item => isHistorySection(item.section));
  const episode = note.items.filter(item => !isHistorySection(item.section) && item.scope === 'current');
  const prior = note.items.filter(item => !isHistorySection(item.section) && item.scope === 'prior');
  const unassignedCount = episode.filter(item => item.section === 'unassigned').length;
  const deleted = Object.entries(state.overrides).filter(([, override]) => override.deleted);
  const unacknowledged = note.flags.filter(flag => !flag.acknowledged);
  const severityLabel = { info: copy.severityInfo, warn: copy.severityWarn, alert: copy.severityAlert };

  function renderItem(item: Item) {
    const flags = flagsByItem.get(item.key) ?? [];
    return (
      <li key={item.key} className="rounded-xl border border-border p-3" data-testid="integration-item">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="chip">{labels[item.section]}</span>
          {item.edited && <span className="chip">{copy.editedChip}</span>}
          {item.guessed && <span className="chip">{copy.inferredChip}</span>}
          {item.manual && <span className="chip">{copy.manualChip}</span>}
          {item.med && <span className="chip">{(copy.medStatus as Record<string, string>)[item.med.status]}</span>}
        </div>
        <label className="mt-2 block">
          <span className="sr-only">{copy.itemText} · {labels[item.section]}</span>
          <textarea className="input min-h-16 resize-y" value={item.text}
            onChange={event => setState(setOverride(state, item.key, { text: event.target.value === item.raw ? undefined : event.target.value }))} />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm"><span>{copy.moveTo}</span>
            <select className="input" value={item.section} onChange={event => setState(setOverride(state, item.key, { section: event.target.value as Section }))}>
              {PICKABLE.concat(item.section === 'unassigned' ? ['unassigned'] : []).map(section => <option key={section} value={section}>{labels[section]}</option>)}
            </select>
          </label>
          {item.sources.map((source, index) => (
            <button key={index} type="button" className="btn-ghost min-h-11" onClick={() => setSelected(source)}>
              {copy.consult} · {state.docs.find(doc => doc.id === source.docId)?.name ?? ''}
            </button>
          ))}
          {item.edited && <button type="button" className="btn-ghost min-h-11" onClick={() => setState(setOverride(state, item.key, { text: undefined }))}>{copy.restoreOriginal}</button>}
          <button type="button" className="btn-ghost min-h-11" onClick={() => setState(setOverride(state, item.key, { deleted: true }))}>{copy.deleteItem}</button>
        </div>
        {flags.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {flags.map(flag => <li key={flag.id} className={flag.severity === 'alert' ? 'font-semibold text-danger' : 'text-warn'}>• {flagText(flag)}</li>)}
          </ul>
        )}
      </li>
    );
  }

  const group = (title: string, items: Item[]) => items.length > 0 && (
    <div className="mt-4" key={title}>
      <h4 className="font-bold">{title}</h4>
      {SECTIONS.map(section => {
        const own = items.filter(item => item.section === section);
        return own.length > 0 && (
          <div key={section} className="mt-2">
            <h5 className="text-sm font-semibold text-muted">{labels[section]}</h5>
            <ul className="mt-1 space-y-2">{own.map(renderItem)}</ul>
          </div>
        );
      })}
    </div>
  );

  return (
    <section className="space-y-4" aria-labelledby="integration-title" data-testid="integration-panel">
      <div className={card}>
        <h2 id="integration-title" className="text-lg font-bold">{copy.title}</h2>
        <p className="mt-1 text-sm text-muted">{copy.intro}</p>
        <p className="mt-2 text-xs text-muted">{copy.privacyNote}</p>
        {identifierWarning && <p role="alert" className="mt-3 rounded-xl border border-danger p-3 text-sm font-semibold text-danger">{copy.privacyNote}</p>}
      </div>

      <div className={card}>
        <h3 className="font-bold">{copy.docsTitle}</h3>
        <label className="mt-3 block rounded-xl border border-dashed border-border p-3">
          <span className="label">{copy.addFiles}</span>
          <input type="file" multiple className="mt-1 w-full max-w-full" data-testid="integration-files" aria-label={copy.addFiles}
            accept=".txt,.csv,.json,.xml,.pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff" onChange={event => { void addFiles(event.target.files); event.target.value = ''; }} />
          <span className="mt-1 block text-xs text-muted">{copy.addFilesHint}</span>
        </label>
        <label className="mt-3 block"><span className="label">{copy.addTextLabel}</span>
          <textarea className="input mt-1 min-h-20 resize-y" value={extraText} placeholder={copy.addTextPlaceholder} onChange={event => setExtraText(event.target.value)} data-testid="integration-extra-text" />
        </label>
        <button type="button" className="btn-ghost mt-2 min-h-11" disabled={!extraText.trim()} onClick={addText} data-testid="integration-add-text">{copy.addTextButton}</button>
        {notices.length > 0 && <ul role="status" className="mt-3 space-y-1 text-sm text-warn">{notices.map(message => <li key={message}>{message}</li>)}</ul>}
        {state.docs.length > 0 && (
          <ul className="mt-3 space-y-2" data-testid="integration-docs">
            {state.docs.map(doc => (
              <li key={doc.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2 text-sm">
                <strong className="min-w-0 break-words">{doc.name}</strong>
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
                {doc.id !== PASTE_ID && <button type="button" className="btn-ghost min-h-11" onClick={() => setState(removeDoc(state, doc.id))}>{copy.remove}</button>}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3">
          <label className="label" htmlFor="integration-input-language">{copy.inputLanguage}</label>
          <select id="integration-input-language" className="input" data-testid="integration-input-language" value={state.inputLanguage ?? ''}
            onChange={event => setState({ ...state, inputLanguage: event.target.value || null })}>
            <option value="">{copy.inputLanguageAuto}</option>
            {LANGUAGES.map(language => <option key={language.code} value={language.code} lang={language.htmlLang}>{language.label} ({language.code} · {(copy.support as Record<string, string>)[supportOf(language.code)] ?? supportOf(language.code)})</option>)}
          </select>
          <p className="mt-1 text-xs text-muted">{copy.inputLanguageHint}</p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary min-h-11" onClick={extract} data-testid="integration-extract">{copy.extract}</button>
          <span className="text-xs text-muted">{copy.extractHint}</span>
        </div>
        {stale && <p role="status" className="mt-2 text-xs text-warn">{copy.extractHint}</p>}
        <p role="status" aria-live="polite" className="mt-2 text-sm text-muted" data-testid="integration-status">{status}</p>
      </div>

      <OcrReviewPanel language={state.inputLanguage} onApply={addOcrDocument} />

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
                      <button type="button" className="btn-ghost min-h-11" onClick={() => setState(removeDoc(state, entry.docId))}>{copy.remove}</button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {note.items.length > 0 && (
        <div className={card} data-testid="integration-note">
          <h3 className="font-bold">{copy.structuredTitle}</h3>
          {group(copy.historyGroup, history)}
          {group(copy.episodeGroup, episode)}
          {group(copy.priorGroup, prior)}
          {note.missing.length > 0 && (
            <p className="mt-4 text-sm" data-testid="integration-missing"><strong>{copy.notDocumentedTitle}:</strong> {note.missing.map(section => labels[section]).join(', ')} — {unassignedCount > 0 ? fillCopy(copy.notClassified, { count: unassignedCount }) : copy.notDocumented}.{unassignedCount > 0 && ` ${fillCopy(copy.unassignedHint, { count: unassignedCount })}`}</p>
          )}
          {deleted.length > 0 && (
            <div className="mt-4 text-sm"><strong>{copy.deletedItems}</strong>
              <ul className="mt-1 space-y-1">{deleted.map(([key]) => (
                <li key={key} className="flex items-center gap-2"><span className="truncate">{key}</span>
                  <button type="button" className="btn-ghost min-h-11" onClick={() => setState(setOverride(state, key, { deleted: false }))}>{copy.restoreItem}</button></li>
              ))}</ul>
            </div>
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-[auto_1fr_auto]">
            <label className="flex items-center gap-2 text-sm"><span>{copy.moveTo}</span>
              <select className="input" value={manualSection} onChange={event => setManualSection(event.target.value as Section)}>{PICKABLE.map(section => <option key={section} value={section}>{labels[section]}</option>)}</select>
            </label>
            <input className="input" aria-label={copy.addManualLabel} placeholder={copy.addManualPlaceholder} value={manualText} onChange={event => setManualText(event.target.value)} />
            <button type="button" className="btn-ghost min-h-11" disabled={!manualText.trim()} onClick={() => { setState(addManual(state, manualSection, manualText)); setManualText(''); }}>{copy.addManualButton}</button>
          </div>
        </div>
      )}

      {context && (
        <div className={card} data-testid="integration-original" role="region" aria-label={copy.readOriginal}>
          <div className="flex items-center justify-between gap-2"><h3 className="font-bold">{copy.readOriginal} · {context.docName}</h3>
            <button type="button" className="btn-ghost min-h-11" onClick={() => setSelected(null)}>{copy.hideOriginal}</button></div>
          <pre className="mt-2 whitespace-pre-wrap break-words text-sm">{context.before}<mark data-testid="integration-quote">{context.quote}</mark>{context.after}</pre>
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
          <textarea readOnly className="input mt-3 min-h-[14rem] resize-y leading-relaxed" value={report.text} aria-label={(copy.reportKinds as Record<string, string>)[kind]} data-testid="integration-report" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost min-h-11" disabled={note.blocking} onClick={() => void copyReport()} data-testid="integration-copy">{copy.copy}</button>
            <button type="button" className="btn-ghost min-h-11" disabled={note.blocking} onClick={downloadJson}>{copy.downloadJson}</button>
            <button type="button" className="btn-ghost min-h-11" disabled={note.blocking} onClick={() => setStatus(onUseAsReport(report.text) === 'added' ? copy.usedAsReport : copy.usedAsReportExists)} data-testid="integration-use-report">{copy.useAsReport}</button>
            <button type="button" className="btn-primary min-h-11" disabled={note.blocking} onClick={apply} data-testid="integration-apply">{copy.applyToNote}</button>
          </div>
          <p className="mt-2 text-xs text-muted">{copy.exportHint}</p>
          <p className="mt-1 text-xs text-muted">{copy.llmNote}</p>
        </div>
      )}
    </section>
  );
}
