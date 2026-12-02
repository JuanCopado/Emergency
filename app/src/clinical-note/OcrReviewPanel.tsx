import { useEffect, useMemo, useRef, useState } from 'react';
import { fillCopy, useIntegrationCopy } from './integrationCopy';
import { makeDoc, type SourceDoc } from './integration/engine';
import { readPage, type PageReading } from './ocr/agreement';
import { blockers, confirm, confirmedText, edit, initialReviews, reject, type FieldReview, type IdentityReview } from './ocr/review';
import { OCR_UNSUPPORTED } from './ocr/agreement';
import { parseSidecar, sha256Hex } from './ocr/sidecarJson';
import { OCR_ACCEPT, OcrServiceError, recognizeFile, serviceHealth, type ServiceHealth } from './ocr/service';
import { declarationOf } from './ocr/support';

type Props = {
  /** Language of the scanned documents (the input-language selector of the integration panel); null when it is not chosen yet. */
  language: string | null | undefined;
  /** Hands the confirmed text to the integration as ONE OCR document; the integration still judges its identity. */
  onApply: (doc: SourceDoc) => void;
};
type Loaded = { name: string; pages: PageReading[]; reviews: FieldReview[][]; identity: IdentityReview[]; dateConfirmed: boolean[] };
const card = 'rounded-2xl border border-border bg-surface p-4 shadow-card';
const noIdentity: IdentityReview = { confirmed: false, reviewer: null, reviewedAt: null, confirmedImageSha256: null };
const REVIEWER = 'physician';

/**
 * Review of a two-engine OCR reading, entirely on this device. Nothing read by OCR reaches the note before the physician
 * (1) looks at the ORIGINAL page image and confirms the identity written on it and (2) confirms or types every field.
 * Engines that disagree leave the field illegible; a page that agrees too little is rejected. The agreement of the engines
 * is provenance, never the acceptance criterion.
 */
export default function OcrReviewPanel({ language, onApply }: Props) {
  const copy = useIntegrationCopy().ocr;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [images, setImages] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const urls = useRef<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<ServiceHealth | null | undefined>(undefined);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => { urls.current.forEach(url => URL.revokeObjectURL(url)); abort.current?.abort(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    void serviceHealth(controller.signal).then(result => { if (!controller.signal.aborted) setHealth(result); });
    return () => controller.abort();
  }, []);
  const lang = language ?? '';
  const unsupported = lang !== '' && OCR_UNSUPPORTED.has(lang);
  const evidence = lang === '' ? null : declarationOf(lang).ocrEvidence;
  const notOffered = health && lang !== '' && health.languages.length > 0 && !health.languages.includes(lang);

  /** Direct path: the physician picks the PDF or image; the local service reads it and returns the pages it read. */
  async function processDocument(file: File | undefined) {
    if (!file || (language ?? null) === null || unsupported) return;
    setMessage(''); setLoaded(null); setBusy(true);
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    try {
      const reading = await recognizeFile(file, lang, controller.signal);
      const pages = reading.output.pages.map(raw => readPage({ language: lang, page: raw.page, imageSha256: raw.imageSha256, labelEngine: raw.tesseract, otherEngine: raw.rapidocr }));
      const next: Record<string, string> = {};
      for (const [sha, blob] of Object.entries(reading.images)) { const url = URL.createObjectURL(blob); urls.current.push(url); next[sha] = url; }
      setImages(current => ({ ...current, ...next }));
      setLoaded({ name: file.name, pages, reviews: pages.map(initialReviews), identity: pages.map(() => noIdentity), dateConfirmed: pages.map(() => false) });
      setHealth(current => current ?? { ready: true, languages: [], engines: {} });
    } catch (error) {
      if (controller.signal.aborted) return;
      const code = error instanceof OcrServiceError ? error.code : 'recognition_failed';
      if (code === 'unavailable') setHealth(null);
      setMessage((copy.serviceErrors as Record<string, string>)[code] ?? copy.serviceErrors.recognition_failed);
    } finally { if (abort.current === controller) { setBusy(false); abort.current = null; } }
  }
  async function loadSidecar(file: File | undefined) {
    if (!file) return;
    setMessage('');
    try {
      const output = parseSidecar(await file.text());
      const pages = output.pages.map(raw => readPage({ language: lang, page: raw.page, imageSha256: raw.imageSha256, labelEngine: raw.tesseract, otherEngine: raw.rapidocr }));
      setLoaded({ name: file.name, pages, reviews: pages.map(initialReviews), identity: pages.map(() => noIdentity), dateConfirmed: pages.map(() => false) });
    } catch { setLoaded(null); setMessage(copy.invalidFile); }
  }
  async function loadImages(files: FileList | null) {
    if (!files?.length) return;
    const next = { ...images };
    for (const file of Array.from(files)) {
      const sha = await sha256Hex(await file.arrayBuffer());
      const url = URL.createObjectURL(file); urls.current.push(url);
      next[sha] = url;
    }
    setImages(next);
  }
  const patch = (index: number, change: (page: PageReading, reviews: FieldReview[]) => FieldReview[]) => setLoaded(current => current && ({ ...current, reviews: current.reviews.map((reviews, i) => (i === index ? change(current.pages[i] as PageReading, reviews) : reviews)) }));
  const stamp = () => new Date().toISOString();

  const state = useMemo(() => loaded?.pages.map((page, index) => {
    const identity = { ...(loaded.identity[index] as IdentityReview), dateConfirmed: loaded.dateConfirmed[index] };
    return { page, identity, blocked: blockers(page, loaded.reviews[index] as FieldReview[], identity) };
  }) ?? [], [loaded]);
  const usable = state.filter(entry => entry.blocked.length === 0 && entry.page.decision.status === 'accepted');
  const pending = state.filter(entry => entry.page.decision.status === 'accepted' && entry.blocked.length > 0);

  function apply() {
    if (!loaded || usable.length === 0) return;
    const text = state.flatMap((entry, index) => (entry.blocked.length === 0 ? [confirmedText(entry.page, loaded.reviews[index] as FieldReview[], entry.identity)] : [])).filter(Boolean).join('\n');
    if (!text) return;
    onApply({ ...makeDoc({ id: `ocr-${usable.map(entry => entry.page.imageSha256.slice(0, 8)).join('-')}`, name: loaded.name.replace(/\.(json|pdf|png|jpe?g|tiff?|webp)$/i, ''), kind: 'pdf', text }), ocr: true });
    setMessage(fillCopy(copy.applied, { pages: usable.length }));
    setLoaded(null);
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
          <input type="file" accept={OCR_ACCEPT} className="mt-1 w-full max-w-full" data-testid="ocr-document" aria-label={copy.loadDocument} disabled={(language ?? null) === null || unsupported || busy || !!notOffered}
            onChange={event => { void processDocument(event.target.files?.[0]); event.target.value = ''; }} /></label>
        <p className="mt-1 text-xs text-muted">{copy.loadDocumentHint}</p>
        {busy && <p role="status" className="mt-2 text-sm" data-testid="ocr-busy">{copy.processing}</p>}
        {health === null && <p role="alert" className="mt-2 text-sm text-warn" data-testid="ocr-service-down">{copy.serviceDown}</p>}
        {notOffered && <p role="alert" className="mt-2 text-sm text-warn" data-testid="ocr-language-not-installed">{copy.languageNotInstalled}</p>}
        {health?.ready && <p className="mt-2 text-xs text-muted" data-testid="ocr-service-ready">{copy.serviceReady}</p>}
      </div>
      <details className="mt-3" data-testid="ocr-advanced">
        <summary className="cursor-pointer text-sm font-semibold">{copy.advancedTitle}</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">{copy.loadSidecar}</span>
          <input type="file" accept=".json,application/json" className="mt-1 w-full max-w-full" data-testid="ocr-sidecar" aria-label={copy.loadSidecar} disabled={(language ?? null) === null || unsupported} onChange={event => { void loadSidecar(event.target.files?.[0]); event.target.value = ''; }} /></label>
        <label className="block"><span className="label">{copy.loadImages}</span>
          <input type="file" multiple accept="image/png,image/jpeg,image/tiff,image/webp" className="mt-1 w-full max-w-full" data-testid="ocr-images" aria-label={copy.loadImages} onChange={event => { void loadImages(event.target.files); event.target.value = ''; }} /></label>
      </div>
      <p className="mt-1 text-xs text-muted">{copy.loadHint}</p>
      </details>
      <p role="status" aria-live="polite" className="mt-2 text-sm" data-testid="ocr-message">{message}</p>

      {loaded && state.map(({ page, identity, blocked }, index) => {
        const image = images[page.imageSha256];
        const reviews = loaded.reviews[index] as FieldReview[];
        const rejected = page.decision.status === 'rejected';
        return (
          <article key={page.imageSha256} className="mt-4 rounded-xl border border-border p-3" data-testid="ocr-page">
            <h4 className="font-semibold">{fillCopy(copy.page, { page: page.page })}</h4>
            {rejected && <p role="alert" className="mt-1 text-sm text-danger" data-testid="ocr-page-rejected">{fillCopy(copy.pageRejected, { reason: (copy.rejectReasons as Record<string, string>)[page.decision.reason ?? ''] ?? '' })}</p>}
            {image
              ? <img src={image} alt={fillCopy(copy.imageAlt, { page: page.page })} className="mt-2 max-h-96 w-full object-contain" data-testid="ocr-image" />
              : <p role="alert" className="mt-2 text-sm text-warn" data-testid="ocr-image-missing">{copy.imageMissing}</p>}
            {!rejected && (
              <>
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
      {loaded && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary min-h-11" disabled={usable.length === 0} data-testid="ocr-apply" onClick={apply}>{fillCopy(copy.apply, { pages: usable.length })}</button>
          {pending.length > 0 && <span className="text-xs text-muted" data-testid="ocr-pending">{fillCopy(copy.pagesPending, { count: pending.length })}</span>}
        </div>
      )}
    </section>
  );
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
