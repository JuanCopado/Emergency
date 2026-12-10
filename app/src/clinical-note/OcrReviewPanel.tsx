import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { fillCopy, useIntegrationCopy } from './integrationCopy';
import { makeDoc, type OcrEvidence, type SourceDoc } from './integration/engine';
import { linkContinuations, readPage, type ContinuationLink, type PageReading } from './ocr/agreement';
import { blockers, confirm, confirmedText, edit, initialPendingReviews, initialReviews, markPendingReviewed, reject, transcriptBlockers, unmarkPendingReviewed, type FieldReview, type IdentityReview, type PendingReview } from './ocr/review';
import { OCR_UNSUPPORTED } from './ocr/agreement';
import { parseSidecar, sha256Hex, type RawPage } from './ocr/sidecarJson';
import { OCR_ACCEPT, OcrServiceError, recognizeFile, serviceHealth, type ServiceHealth } from './ocr/service';
import { declarationOf } from './ocr/support';
import { useNoteDraftField } from './draft';
import type { OcrLoaded, OcrSession } from './ocr/session';

type Props = {
  /** Language of the scanned documents (the input-language selector of the integration panel); null when it is not chosen yet. */
  language: string | null | undefined;
  /** Hands the confirmed text to the integration as ONE OCR document; the integration still judges its identity. */
  onApply: (doc: SourceDoc) => void;
  onUseText: () => void;
};
type Loaded = OcrLoaded;
const card = 'rounded-2xl border border-border bg-surface p-4 shadow-card';
const noIdentity: IdentityReview = { confirmed: false, reviewer: null, reviewedAt: null, confirmedImageSha256: null };
const REVIEWER = 'physician';
const NO_IMAGES: Record<string, Blob> = {};
const keepSession = (session: OcrSession): OcrSession | null => (session.loaded || Object.keys(session.images).length ? session : null);

/**
 * Review of a two-engine OCR reading, entirely on this device. Nothing read by OCR reaches the note before the physician
 * (1) looks at the ORIGINAL page image and confirms the identity written on it and (2) confirms or types every field.
 * Engines that disagree leave the field illegible; a page that agrees too little is rejected. The agreement of the engines
 * is provenance, never the acceptance criterion.
 */
export default function OcrReviewPanel({ language, onApply, onUseText }: Props) {
  const integrationCopy = useIntegrationCopy();
  const copy = integrationCopy.ocr;
  // B1: the reading under review is kept in the episode draft so that reopening the panel does not lose unapplied pages.
  const [session, setSession] = useNoteDraftField('ocrSession');
  const loaded = session?.loaded ?? null;
  const images = session?.images ?? NO_IMAGES;
  const setLoaded = (action: Loaded | null | ((current: Loaded | null) => Loaded | null)) => setSession(current => {
    const next = typeof action === 'function' ? action(current?.loaded ?? null) : action;
    return keepSession({ language: current?.language ?? language ?? '', loaded: next, images: current?.images ?? {} });
  });
  const setImages = (action: Record<string, Blob> | ((current: Record<string, Blob>) => Record<string, Blob>)) => setSession(current => {
    const next = typeof action === 'function' ? action(current?.images ?? {}) : action;
    return keepSession({ language: current?.language ?? language ?? '', loaded: current?.loaded ?? null, images: next });
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<ServiceHealth | null | undefined>(undefined);
  const [reviewed, setReviewed] = useNoteDraftField('ocrOriginals');
  const abort = useRef<AbortController | null>(null);
  const version = useRef(0);
  const documentHintId = useId();
  useEffect(() => () => { version.current += 1; abort.current?.abort(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    void serviceHealth(controller.signal).then(result => { if (!controller.signal.aborted) setHealth(result); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    version.current += 1;
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    // Reopening with the same input language keeps the reading; another language discards it (as before, the images stay).
    setSession(current => (current && current.language !== (language ?? '') ? keepSession({ ...current, language: language ?? '', loaded: null }) : current));
    setMessage('');
  }, [language, setSession]);
  const lang = language ?? '';
  const unsupported = lang !== '' && OCR_UNSUPPORTED.has(lang);
  const evidence = lang === '' ? null : declarationOf(lang).ocrEvidence;
  const ready = health?.ready === true && health.languages.length > 0;
  const notOffered = ready && lang !== '' && !health.languages.includes(lang);
  const canRecognize = ready && lang !== '' && !unsupported && !notOffered && !busy;

  /** Direct path: the physician picks the PDF or image; the local service reads it and returns the pages it read. */
  async function processDocument(file: File | undefined) {
    if (!file || !canRecognize) return;
    version.current += 1;
    setMessage(''); setLoaded(null); setBusy(true);
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    try {
      const reading = await recognizeFile(file, lang, controller.signal);
      if (controller.signal.aborted || abort.current !== controller) return;
      const pages = reading.output.pages.map(raw => readPage({ language: lang, page: raw.page, imageSha256: raw.imageSha256, labelEngine: raw.tesseract, otherEngine: raw.rapidocr }));
      setImages(reading.images);
      setLoaded({ name: file.name, pages, readings: reading.output.pages, reviews: pages.map(initialReviews), identity: pages.map(() => noIdentity), dateConfirmed: pages.map(() => false), consumed: [], pendingReviews: pages.map(initialPendingReviews), links: linkContinuations(pages) });
    } catch (error) {
      if (controller.signal.aborted) return;
      const code = error instanceof OcrServiceError ? error.code : 'recognition_failed';
      if (code === 'unavailable') setHealth(null);
      setMessage((copy.serviceErrors as Record<string, string>)[code] ?? copy.serviceErrors.recognition_failed);
    } finally { if (abort.current === controller) { setBusy(false); abort.current = null; } }
  }
  async function loadSidecar(file: File | undefined) {
    if (!file || !lang || unsupported || busy) return;
    const attempt = ++version.current;
    setMessage('');
    try {
      const output = parseSidecar(await file.text());
      if (attempt !== version.current) return;
      const pages = output.pages.map(raw => readPage({ language: lang, page: raw.page, imageSha256: raw.imageSha256, labelEngine: raw.tesseract, otherEngine: raw.rapidocr }));
      setLoaded({ name: file.name, pages, reviews: pages.map(initialReviews), identity: pages.map(() => noIdentity), dateConfirmed: pages.map(() => false), consumed: [], pendingReviews: pages.map(initialPendingReviews), links: linkContinuations(pages) });
    } catch { if (attempt === version.current) { setLoaded(null); setMessage(copy.invalidFile); } }
  }
  async function loadImages(files: FileList | null) {
    if (!files?.length) return;
    const epoch = version.current;
    const next: Record<string, Blob> = {};
    for (const file of Array.from(files)) {
      const sha = await sha256Hex(await file.arrayBuffer());
      next[sha] = file;
    }
    if (epoch === version.current) setImages(current => ({ ...current, ...next }));
  }
  const patch = (index: number, change: (page: PageReading, reviews: FieldReview[]) => FieldReview[]) => setLoaded(current => current && ({ ...current, reviews: current.reviews.map((reviews, i) => (i === index ? change(current.pages[i] as PageReading, reviews) : reviews)) }));
  const stamp = () => new Date().toISOString();

  const state = useMemo(() => loaded?.pages.map((page, index) => {
    const identity = { ...(loaded.identity[index] as IdentityReview), dateConfirmed: loaded.dateConfirmed[index] };
    return { page, identity, blocked: blockers(page, loaded.reviews[index] as FieldReview[], identity, loaded.pendingReviews[index] ?? []) };
  }) ?? [], [loaded]);
  const unconsumed = state.filter(({ page }) => !reviewed[pageKey(page)] && !loaded?.consumed.includes(pageKey(page)));
  const usable = unconsumed.filter(entry => entry.blocked.length === 0 && entry.page.decision.status === 'accepted');
  const pending = unconsumed.filter(entry => entry.page.decision.status === 'accepted' && entry.blocked.length > 0);

  function pageKey(page: PageReading) {
    return `${page.imageSha256}:${page.page}`;
  }

  function keepOriginals(document: string, name: string, pages: PageReading[]) {
    const consumed = pages.map(pageKey);
    setReviewed(current => ({ ...current, ...Object.fromEntries(pages.map(page =>
      [pageKey(page), { document, name, page: page.page, image: images[page.imageSha256]! }],
    )) }));
    setLoaded(current => current === loaded && current ? { ...current, consumed: [...current.consumed, ...consumed] } : current);
    setImages(current => {
      const pending = loaded?.pages.filter(page => !consumed.includes(pageKey(page)) && !loaded.consumed.includes(pageKey(page))) ?? [];
      const keys = new Set(pending.map(page => page.imageSha256));
      return Object.fromEntries(Object.entries(current).filter(([hash]) => keys.has(hash)));
    });
  }

  /** C47 FID06-v2: what was reviewed, kept with the document handed to the integration: pages, image hashes, cross-page links and each row reviewed on the image. */
  function evidenceOf(pages: PageReading[]): OcrEvidence {
    const indexes = pages.map(page => loaded?.pages.indexOf(page) ?? -1);
    const numbers = new Set(pages.map(page => page.page));
    return {
      pages: pages.map(page => ({ page: page.page, imageSha256: page.imageSha256 })),
      links: (loaded?.links ?? []).filter(link => link.pages.some(number => numbers.has(number))).map(link => ({ label: link.label, pages: [...link.pages], imageSha256: [...link.imageSha256], fragments: link.fragments.map(fragment => ({ ...fragment })), previousNotFound: link.previousNotFound })),
      reviewedRows: indexes.flatMap((index, i) => {
        const page = pages[i] as PageReading;
        return (page.pending ?? []).map((row, r) => {
          const review = loaded?.pendingReviews[index]?.[r];
          return { page: page.page, imageSha256: page.imageSha256, engine: row.engine, version: row.version, row: row.row, fragment: row.fragment, continuation: row.continuation, valueMissing: row.valueMissing, reviewer: review?.reviewer ?? null, reviewedAt: review?.reviewedAt ?? null };
        });
      }),
    };
  }

  function apply() {
    if (!loaded || usable.length === 0) return;
    const text = state.flatMap((entry, index) => usable.includes(entry) ? [confirmedText(entry.page, loaded.reviews[index] as FieldReview[], entry.identity, loaded.pendingReviews[index] ?? [], loaded.links)] : []).filter(Boolean).join('\n');
    if (!text) return;
    const id = `ocr-${usable.map(entry => pageKey(entry.page)).join('-')}`;
    onApply({ ...makeDoc({ id, name: loaded.name.replace(/\.(json|pdf|png|jpe?g|tiff?|webp)$/i, ''), kind: 'pdf', text }), ocr: true, ocrEvidence: evidenceOf(usable.map(entry => entry.page)) });
    keepOriginals(id, loaded.name, usable.map(entry => entry.page));
    setMessage(fillCopy(copy.applied, { pages: usable.length }));
  }

  function applyTranscript(page: PageReading, identity: IdentityReview, text: string) {
    const index = loaded?.pages.indexOf(page) ?? -1;
    if (!loaded || !unconsumed.some(entry => entry.page === page) || !images[page.imageSha256] || !identity.confirmed ||
        identity.confirmedImageSha256 !== page.imageSha256 || !text.trim() ||
        transcriptBlockers(page, loaded.pendingReviews[index] ?? [], identity).length) return;
    const id = `ocr-transcript-${page.imageSha256}-${page.page}`;
    onApply({ ...makeDoc({ id, name: `${loaded.name} · ${fillCopy(copy.page, { page: page.page })}`, kind: 'pdf', text }), ocr: true, ocrEvidence: evidenceOf([page]) });
    keepOriginals(id, loaded.name, [page]);
    setMessage(fillCopy(copy.applied, { pages: 1 }));
  }

  return (
    <section className={card} aria-labelledby="ocr-title" data-testid="ocr-panel">
      <h3 id="ocr-title" className="font-bold">{copy.title}</h3>
      <p className="mt-1 text-sm text-muted">{copy.intro}</p>
      {(language ?? null) === null && <p role="alert" className="mt-2 text-sm text-warn" data-testid="ocr-language-needed">{copy.languageNeeded}</p>}
      {unsupported && <p role="alert" className="mt-2 text-sm text-danger" data-testid="ocr-unsupported">{copy.unsupported}</p>}
      {evidence && <p className="mt-2 text-xs text-muted" data-testid="ocr-evidence">{(copy.evidence as Record<string, string>)[evidence]} {copy.translationNotValidation}</p>}
      <div className="mt-3 rounded-xl border border-border p-3" data-testid="ocr-direct">
        <label className="block"><span className="label">{copy.loadDocument}</span>
          <input type="file" accept={OCR_ACCEPT} className="mt-1 w-full max-w-full" data-testid="ocr-document" aria-label={copy.loadDocument} aria-describedby={documentHintId} disabled={!canRecognize}
            onChange={event => { void processDocument(event.target.files?.[0]); event.target.value = ''; }} /></label>
        <p id={documentHintId} role="status" className="mt-1 text-xs text-muted">{ready ? copy.loadDocumentHint : health === undefined ? copy.serviceChecking : copy.serviceDown}</p>
        {busy && <p role="status" className="mt-2 text-sm" data-testid="ocr-busy">{copy.processing}</p>}
        {health !== undefined && !ready && <button type="button" className="btn-ghost mt-2 min-h-11" data-testid="ocr-service-down" onClick={onUseText}>{integrationCopy.addTextLabel}</button>}
        {notOffered && <p role="alert" className="mt-2 text-sm text-warn" data-testid="ocr-language-not-installed">{copy.languageNotInstalled}</p>}
        {ready && <p className="mt-2 text-xs text-muted" data-testid="ocr-service-ready">{copy.serviceReady}</p>}
      </div>
      <details className="mt-3" data-testid="ocr-advanced">
        <summary className="cursor-pointer text-sm font-semibold">{copy.advancedTitle}</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">{copy.loadSidecar}</span>
          <input type="file" accept=".json,application/json" className="mt-1 w-full max-w-full" data-testid="ocr-sidecar" aria-label={copy.loadSidecar} disabled={(language ?? null) === null || unsupported || busy} onChange={event => { void loadSidecar(event.target.files?.[0]); event.target.value = ''; }} /></label>
        <label className="block"><span className="label">{copy.loadImages}</span>
          <input type="file" multiple accept="image/png,image/jpeg,image/tiff,image/webp" className="mt-1 w-full max-w-full" data-testid="ocr-images" aria-label={copy.loadImages} onChange={event => { void loadImages(event.target.files); event.target.value = ''; }} /></label>
      </div>
      <p className="mt-1 text-xs text-muted">{copy.loadHint}</p>
      </details>
      <p role="status" aria-live="polite" className="mt-2 text-sm" data-testid="ocr-message">{message}</p>

      {loaded && state.map(({ page, identity, blocked }, index) => {
        const key = pageKey(page);
        if (reviewed[key] || loaded.consumed.includes(key)) return null;
        const image = images[page.imageSha256];
        const reading = loaded.readings?.[index];
        const reviews = loaded.reviews[index] as FieldReview[];
        const rejected = page.decision.status === 'rejected';
        return (
          <article key={`${loaded.name}:${key}`} className="mt-4 rounded-xl border border-border p-3" data-testid="ocr-page">
            <h4 className="font-semibold">{fillCopy(copy.page, { page: page.page })}</h4>
            {rejected && <p role="alert" className="mt-1 text-sm text-danger" data-testid="ocr-page-rejected">{fillCopy(copy.pageRejected, { reason: (copy.rejectReasons as Record<string, string>)[page.decision.reason ?? ''] ?? '' })}</p>}
            {image
              ? <PageImage image={image} alt={fillCopy(copy.imageAlt, { page: page.page })} testingId="ocr-image" />
              : <p role="alert" className="mt-2 text-sm text-warn" data-testid="ocr-image-missing">{copy.imageMissing}</p>}
            {(!rejected || reading) && (
                <div className="mt-3 rounded-lg border border-border p-2" data-testid="ocr-identity">
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" disabled={!image} checked={identity.confirmed && identity.confirmedImageSha256 === page.imageSha256} data-testid="ocr-identity-confirm"
                      onChange={event => setLoaded(current => current && ({ ...current, identity: current.identity.map((entry, i) => (i === index ? (event.target.checked ? { confirmed: true, reviewer: REVIEWER, reviewedAt: stamp(), confirmedImageSha256: page.imageSha256 } : noIdentity) : entry)) }))} />
                    <span>{copy.confirmIdentity}</span>
                  </label>
                  {!page.header.datesVerified && (
                    <label className="mt-2 flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" disabled={!image} checked={loaded.dateConfirmed[index]} data-testid="ocr-date-confirm"
                        onChange={event => setLoaded(current => current && ({ ...current, dateConfirmed: current.dateConfirmed.map((entry, i) => (i === index ? event.target.checked : entry)) }))} />
                      <span>{copy.confirmDates}</span>
                    </label>
                  )}
                  {page.identity.mismatched.length > 0 && <p className="mt-1 text-xs text-warn">{fillCopy(copy.identityMismatch, { tokens: page.identity.mismatched.join(', ') })}</p>}
                </div>
            )}
            {<PendingRows page={page} reviews={loaded.pendingReviews[index] ?? []} links={loaded.links} hasImage={!!image}
              onToggle={(rowIndex, checked) => setLoaded(current => current && ({ ...current, pendingReviews: current.pendingReviews.map((rows, i) => (i === index ? rows.map((row, r) => (r === rowIndex ? (checked ? markPendingReviewed(row, page, REVIEWER, stamp()) : unmarkPendingReviewed(row)) : row)) : rows)) }))} />}
            {reading && image && <NarrativeReview reading={reading} identityConfirmed={identity.confirmed && identity.confirmedImageSha256 === page.imageSha256}
              pendingReviewed={!transcriptBlockers(page, loaded.pendingReviews[index] ?? [], identity).includes('pending_rows_unreviewed')} onApply={text => applyTranscript(page, identity, text)} />}
            {!rejected && (
              <>
                <ul className="mt-3 space-y-2">
                  {page.fields.map((field, fieldIndex) => {
                    const review = reviews[fieldIndex] as FieldReview;
                    return (
                      <li key={review.key} className="rounded-lg border border-border p-2 text-sm" data-testid="ocr-field" data-state={review.state}>
                        <p className="font-semibold">{field.label}{field.heading ? ` · ${field.heading}` : ''}</p>
                        {field.status === 'proposed'
                          ? <p>{field.value} {field.unit} <span className="text-xs text-muted">({copy.bothEngines})</span></p>
                          : <p className="text-warn">{copy.illegible} <span className="text-xs">({(copy.illegibleReasons as Record<string, string>)[field.reason ?? ''] ?? field.reason})</span></p>}
                        {field.rowDisagreement && <p className="text-xs text-warn">{copy.rowDisagreement}</p>}
                        <p className="text-xs text-muted">{copy.fragment}: {field.fragment}</p>
                        {(() => { const link = loaded.links.find(entry => entry.pages.length > 1 && entry.fragments.some(fragment => fragment.page === page.page && fragment.fragment === field.fragment)); return link ? <p className="text-xs text-warn" data-testid="ocr-field-continuation">{fillCopy(copy.pendingContinuation, { pages: link.pages.join('–') })}</p> : null; })()}
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          {field.status === 'proposed' && <button type="button" className="btn-ghost min-h-11" data-testid="ocr-field-confirm" onClick={() => patch(index, (_, all) => all.map((entry, i) => (i === fieldIndex ? confirm(entry, REVIEWER, stamp()) : entry)))}>{copy.confirm}</button>}
                          <button type="button" className="btn-ghost min-h-11" data-testid="ocr-field-reject" onClick={() => patch(index, (_, all) => all.map((entry, i) => (i === fieldIndex ? reject(entry, REVIEWER, stamp()) : entry)))}>{copy.reject}</button>
                          <TypedValue label={copy.typeFromImage} valueLabel={copy.valueLabel} unitLabel={copy.unitLabel} save={copy.saveTyped} disabled={!image} onSave={(value, unit) => patch(index, (_, all) => all.map((entry, i) => (i === fieldIndex ? edit(entry, value, unit, REVIEWER, stamp()) : entry)))} />
                          <span className="text-xs" data-testid="ocr-field-state">{(copy.states as Record<string, string>)[review.state]}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {page.illegibleLabels.length > 0 && <p className="mt-2 text-sm text-warn" data-testid="ocr-illegible-labels">{fillCopy(copy.illegibleLabels, { labels: page.illegibleLabels.join(', ') })}</p>}
                {page.unresolved.length > 0 && <p className="mt-2 text-sm text-warn" data-testid="ocr-unresolved">{fillCopy(copy.unresolved, { count: page.unresolved.length })}</p>}
                {blocked.length > 0 && <p className="mt-2 text-xs text-muted" data-testid="ocr-blockers">{blocked.map(reason => (copy.blockers as Record<string, string>)[reason.split(':')[0] ?? ''] ?? reason).join(' · ')}</p>}
              </>
            )}
          </article>
        );
      })}
      {loaded && unconsumed.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary min-h-11" disabled={usable.length === 0} data-testid="ocr-apply" onClick={apply}>{fillCopy(copy.apply, { pages: usable.length })}</button>
          {pending.length > 0 && <span className="text-xs text-muted" data-testid="ocr-pending">{fillCopy(copy.pagesPending, { count: pending.length })}</span>}
        </div>
      )}
      {Object.keys(reviewed).length > 0 && <details className="mt-4" data-testid="ocr-reviewed-originals">
        <summary className="cursor-pointer font-semibold">{copy.loadImages}</summary>
        {Object.entries(reviewed).map(([key, source]) => <figure key={key} className="mt-3">
          <figcaption className="break-words text-sm">{source.name} · {fillCopy(copy.page, { page: source.page })}</figcaption>
          <PageImage image={source.image} alt={fillCopy(copy.imageAlt, { page: source.page })} />
        </figure>)}
      </details>}
    </section>
  );
}

function PageImage({ image, alt, testingId }: { image: Blob; alt: string; testingId?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(image);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [image]);
  return url ? <img src={url} alt={alt} className="mt-2 max-h-96 w-full object-contain" data-testid={testingId} /> : null;
}

/** C47 FID06-v2: what the engines read on a rejected page, row by row with its engine, for review on the image. Never a value. */
function PendingRows({ page, reviews, links, hasImage, onToggle }: { page: PageReading; reviews: PendingReview[]; links: ContinuationLink[]; hasImage: boolean; onToggle: (row: number, checked: boolean) => void }) {
  const copy = useIntegrationCopy().ocr;
  const rows = page.pending ?? [];
  const tableLines = page.header.tableLines ?? [];
  const accepted = page.decision.status === 'accepted';
  // an accepted page whose rows all became fields has nothing to review here (its table header is only metadata)
  if (!rows.length && (accepted || !tableLines.length)) return null;
  const linkOf = (label: string) => links.find(link => link.label === label && link.pages.includes(page.page));
  return <div className="mt-3 rounded-lg border border-border p-2" data-testid="ocr-pending-rows">
    <p className="font-semibold">{accepted ? copy.pendingTitleAccepted : copy.pendingTitle}</p>
    <p className="text-xs text-muted">{accepted ? copy.pendingHintAccepted : copy.pendingHint}</p>
    {tableLines.length > 0 && <p className="mt-1 text-xs text-muted" data-testid="ocr-table-header">{fillCopy(copy.tableHeader, { lines: tableLines.join(' · ') })}</p>}
    <ul className="mt-2 space-y-2">
      {rows.map((row, rowIndex) => {
        const link = row.label ? linkOf(row.label) : undefined;
        const review = reviews[rowIndex];
        return <li key={review?.key ?? rowIndex} className="rounded border border-border p-2 text-sm" data-testid="ocr-pending-row" data-engine={row.engine}>
          <p className="break-words"><span className="text-xs text-muted">{row.version.toLowerCase().startsWith(row.engine.toLowerCase()) ? row.version : `${row.engine} ${row.version}`} · </span>{row.fragment}</p>
          {link && (row.continuation || link.fragments.some(fragment => fragment.page === page.page && fragment.fragment === row.fragment)) && <p className="text-xs text-warn" data-testid="ocr-pending-continuation">
            {link.previousNotFound ? copy.pendingContinuationOrphan : fillCopy(copy.pendingContinuation, { pages: link.pages.join('–') })}</p>}
          {row.valueMissing && <p className="text-xs text-warn" data-testid="ocr-pending-value-missing">{copy.pendingValueMissing}</p>}
          <label className="mt-1 flex items-start gap-2 text-xs">
            <input type="checkbox" className="mt-0.5" disabled={!hasImage} checked={!!review?.reviewed && review.imageSha256 === page.imageSha256} data-testid="ocr-pending-reviewed" onChange={event => onToggle(rowIndex, event.target.checked)} />
            <span>{copy.pendingReviewed}</span>
          </label>
        </li>;
      })}
    </ul>
  </div>;
}

function NarrativeReview({ reading, identityConfirmed, pendingReviewed, onApply }: { reading: RawPage; identityConfirmed: boolean; pendingReviewed: boolean; onApply: (text: string) => void }) {
  const copy = useIntegrationCopy().ocr;
  const [text, setText] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  return <details className="mt-3 rounded-lg border border-border p-2" data-testid="ocr-transcript">
    <summary className="cursor-pointer font-semibold">{copy.transcriptTitle}</summary>
    <p className="my-2 text-xs text-muted">{copy.transcriptHint}</p>
    <div className="grid gap-2 sm:grid-cols-2">
      {[reading.tesseract, reading.rapidocr].map(run => <div key={run.id} className="min-w-0 rounded border border-border p-2">
        <p className="font-semibold">{run.id} {run.version}</p>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">{run.text}</pre>
      </div>)}
    </div>
    <label className="mt-2 block">{copy.transcriptTitle}
      <textarea className="input mt-1 min-h-24 resize-y" value={text} maxLength={40_000} onChange={event => { setText(event.target.value); setConfirmed(false); }} />
    </label>
    <label className="my-2 flex items-start gap-2">
      <input type="checkbox" checked={confirmed} disabled={!identityConfirmed || !text.trim()} onChange={event => setConfirmed(event.target.checked)} />
      {copy.transcriptConfirm}
    </label>
    {!pendingReviewed && <p className="mb-2 text-xs text-warn" data-testid="ocr-transcript-pending-first">{copy.transcriptPendingFirst}</p>}
    <button type="button" className="btn-ghost min-h-11" disabled={!identityConfirmed || !pendingReviewed || !confirmed || !text.trim()} onClick={() => onApply(text)}>{copy.transcriptApply}</button>
  </details>;
}

function TypedValue({ label, valueLabel, unitLabel, save, disabled, onSave }: { label: string; valueLabel: string; unitLabel: string; save: string; disabled: boolean; onSave: (value: string, unit: string) => void }) {
  const [value, setValue] = useState(''); const [unit, setUnit] = useState('');
  return (
    <span className="flex flex-wrap items-center gap-1">
      <input className="input w-24" aria-label={`${label}: ${valueLabel}`} value={value} disabled={disabled} onChange={event => setValue(event.target.value)} />
      <input className="input w-24" aria-label={`${label}: ${unitLabel}`} value={unit} disabled={disabled} onChange={event => setUnit(event.target.value)} />
      <button type="button" className="btn-ghost min-h-11" disabled={disabled || !value.trim()} data-testid="ocr-field-typed" onClick={() => onSave(value.trim(), unit.trim())}>{save}</button>
    </span>
  );
}
