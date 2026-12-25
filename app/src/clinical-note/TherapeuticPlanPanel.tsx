import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {numericText,type NumericEntry} from '../lib/clinicalNumber';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { THERAPEUTIC_SECTION_KEYS } from './therapeuticReview';
import { useTherapyCopy } from './therapyCopy';
import type { TherapeuticConfirmations, TherapeuticPlan, TherapeuticSections, TherapyCatalogEntry, TherapySelection } from './types';
import DiagnosisContracts from './DiagnosisContracts';
import DiagnosisTools from './DiagnosisTools';
import TherapeuticFlowPanel, { alertAffectsSection, completenessText, FlowAlertList, FlowBlockingIssues, FlowTests, InfusionProposal, ReconciliationRules, type FlowControls } from './TherapeuticFlowPanel';
import { useFormat } from '../lib/useFormat';
import { useTranslation } from 'react-i18next';
import numericCopy from '../i18n/numericInput.json';

/** Server preview of the note, bound to the note snapshot it was requested for. `reviewed` is set only by the server. */
export type TherapyPreview = { snapshot: string; text: string; reviewed: boolean; blocked: boolean; issues: string[] };

type Props = {
  flow: FlowControls;
  /** Source or receipt revocation also requires reevaluation, even with no change to the case. */
  alertStaleness: 'case-change' | 'authorization-revoked' | null;
  /** Only the plan text was edited freely: alerts stay as computed for the generated text. */
  alertsEdited: boolean;
  preview: TherapyPreview | null; previewCurrent: boolean; previewLoading: boolean; previewError: string | null; onPreview: () => void;
  selection: TherapySelection; catalog: TherapyCatalogEntry[]; catalogError: boolean;
  onSelection: (selection: TherapySelection) => void;
  weight: NumericEntry; weightInvalid: boolean; onWeight: (value: NumericEntry) => void;
  allergiesReviewed: boolean; onAllergiesReviewed: (checked: boolean) => void;
  /** Allergies already written in the note (History), shown beside the review checkbox so the physician reviews what is recorded. */
  recordedAllergies: string;
  privacyReviewed: boolean; onPrivacyReviewed: (checked: boolean) => void;
  canSuggest: boolean; busy: 'suggest'|'validate'|null; onSuggest: () => void;
  plan: TherapeuticPlan|null; reviewValid: boolean;
  editing: boolean; onEdit: () => void; onSection: (key: keyof TherapeuticSections, value: string) => void;
  confirmations: TherapeuticConfirmations; onConfirmation: (key: keyof TherapeuticConfirmations, checked: boolean) => void;
  canValidate: boolean; onValidate: () => void;
  previousPlan: string; includePrevious: boolean; onIncludePrevious: (checked: boolean) => void;
  /** Age and weight of the case for the numeric boxes of accepted contracts; optional. */
  contractPrefill?: Record<string, string>;
};

function ReviewIcon({ valid }: { valid: boolean }) {
  return <svg className="shrink-0" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
    {valid ? <path d="m5 12 4 4L19 6" /> : <><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3v1"/></>}
  </svg>;
}

const reviewSectionId = 'therapy-review-controls';

function jumpToSection(id: string) {
  const heading = document.getElementById(id);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView?.({ block: 'start' });
}

// The browser clipboard is shared across preview snapshots and can finish writing after a view unmounts.
let clipboardWritePending = false;
const clipboardListeners = new Set<() => void>();
function subscribeClipboard(listener: () => void) {
  clipboardListeners.add(listener);
  return () => { clipboardListeners.delete(listener); };
}
function setClipboardWritePending(value: boolean) {
  clipboardWritePending = value;
  clipboardListeners.forEach(listener => listener());
}

function CopyPreview({ text, c }: { text: string; c: ReturnType<typeof useTherapyCopy> }) {
  const [feedback, setFeedback] = useState<'success' | 'error' | null>(null);
  const pending = useSyncExternalStore(subscribeClipboard, () => clipboardWritePending, () => false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function copy() {
    if (clipboardWritePending) return;
    setClipboardWritePending(true);
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(text);
      if (active.current) setFeedback('success');
    } catch {
      if (active.current) setFeedback('error');
    } finally {
      setClipboardWritePending(false);
    }
  }

  return <>
    <button type="button" className="btn-ghost aria-disabled:opacity-50" aria-disabled={pending || undefined} onClick={() => void copy()}>{c.previewCopy}</button>
    <p role="status" className={`text-sm font-semibold ${feedback === 'error' ? 'text-danger' : ''}`}>
      {feedback === 'success' ? c.previewCopySuccess : feedback === 'error' ? c.previewCopyError : null}
    </p>
  </>;
}

export default function TherapeuticPlanPanel(props: Props) {
  const c = useTherapyCopy();
  const { locale } = useFormat();
  const { i18n } = useTranslation();
  const numericLanguage = (i18n.resolvedLanguage ?? 'es').split('-')[0];
  const weightCopy = numericCopy[numericLanguage as keyof typeof numericCopy] ?? numericCopy.en;
  const [weightRangeBefore, weightRangeAfter] = (weightCopy[6] ?? '').split('1–180 kg');
  const previewOpened = useRef(false);
  const currentModuleKnown = props.catalog.some(entry => entry.id === props.selection.module_id);
  const plan = props.plan;
  const alertsStale = props.alertStaleness !== null;
  const completedSections = plan ? THERAPEUTIC_SECTION_KEYS.filter(key => plan.sections[key].trim()).length : 0;
  const alerts = plan?.flow?.alerts ?? [];
  // Detected alerts are always summarised at the top; the rest of the alerts stay beside the section they affect.
  const summaryAlerts = alerts.filter(alert => alert.state === 'detected' || !THERAPEUTIC_SECTION_KEYS.some(key => alertAffectsSection(alert, key)));
  const suggestButton = <button type="button" className="btn-primary" disabled={!props.canSuggest || props.busy !== null} onClick={props.onSuggest}>{props.busy === 'suggest' ? c.preparing : plan ? c.regenerate : c.suggest}</button>;
  const preview = props.preview;
  const previewReady = props.previewCurrent && !props.previewLoading && !props.previewError;
  return <section id="treatment" className="card space-y-4 p-4 sm:p-5" aria-labelledby="therapy-title" data-testid="therapeutic-plan-panel">
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="therapy-title" className="text-lg font-bold">{c.title}</h2>
        <span role="status" aria-live="polite" data-testid="therapy-review-state" className={`inline-flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${props.reviewValid ? 'border-ok text-ok' : 'border-danger text-danger'}`}>
          <ReviewIcon valid={props.reviewValid}/><span className="min-w-0">{props.reviewValid ? c.reviewed : c.pending}</span>
        </span>
      </div>
      <div data-testid={alertsStale ? 'therapy-alerts-stale' : undefined} className={alertsStale ? 'mt-3 space-y-2 rounded-xl border border-warn p-3' : undefined}>
        <p role="status" className="text-sm font-semibold text-warn">{alertsStale && (props.alertStaleness === 'case-change' ? c.alertsStaleBanner : c.sourceChanged)}</p>
        {alertsStale && suggestButton}
      </div>
      {plan && <nav aria-label={c.sectionNavigation} className="mt-3 flex flex-wrap gap-2">
        {THERAPEUTIC_SECTION_KEYS.map(key => <button key={key} type="button" aria-controls={`therapy-section-${key}`} className="btn-ghost px-3" onClick={() => jumpToSection(`therapy-section-${key}`)}>{c[key]}</button>)}
        <button type="button" aria-controls={reviewSectionId} className="btn-ghost px-3" onClick={() => jumpToSection(reviewSectionId)}>{c.reviewSection}</button>
      </nav>}
    </div>
    <div role="note" aria-label={c.summaryTitle} className="space-y-2 rounded-xl border border-border bg-surface-2 p-3 text-sm" data-testid="therapy-scope-summary">
      <h3 className="font-semibold">{c.summaryTitle}</h3>
      <p data-testid="therapy-mode" className="font-semibold">{props.selection.selection === 'diagnostic' ? c.modeEpisode : c.modeIsolated}</p>
      <p>{props.plan ? c.summaryPlan : c.summaryReference}</p>
      <p>{c.summarySelection}</p>
      <p data-testid="therapy-data-used" className="text-sm">{c.dataUsed}: {props.selection.label.trim() || '—'} · {props.selection.selection === 'diagnostic' ? c.originDiagnostic : c.originManual} · {c.weight} {numericText(props.weight).trim() || '—'} · {props.allergiesReviewed ? c.allergiesReviewed : c.allergiesNotReviewed}</p>
      {props.plan && <p data-testid="therapy-section-progress">{c.summarySections.replace('{count}', String(completedSections))}</p>}
      <p className="text-muted">{c.summarySafety}</p>
      {plan && <details className="text-xs text-muted" data-testid="therapy-source-revision">
        <summary className="cursor-pointer rounded py-1 font-semibold">{c.sourceRevision}</summary>
        <p className="mt-1 [overflow-wrap:anywhere]"><bdi dir="ltr"><code>{plan.source_revision}</code></bdi></p>
      </details>}
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label><span className="label">{c.diagnosis}</span><input className="input" value={props.selection.label} onChange={event => props.onSelection({ ...props.selection, label: event.target.value, selection: 'manual' })}/></label>
      <label><span className="label">{c.module}</span><select className="input" value={props.selection.module_id ?? ''} onChange={event => {
        const module = props.catalog.find(entry => entry.id === event.target.value);
        props.onSelection({ label: props.selection.label.trim() || module?.title || '', module_id: module?.id ?? null, selection: 'manual' });
      }}><option value="">{c.chooseModule}</option>{props.selection.module_id && !currentModuleKnown && <option value={props.selection.module_id}>{props.selection.module_id}</option>}{props.catalog.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}</select></label>
      <div>
        <label><span className="label">{c.weight}</span><ClinicalNumericInput className="input" aria-label={c.weight} scope="note:therapy-weight" contract={{unit:'kg',minimum:'1',maximum:'180'}} aria-invalid={props.weightInvalid || undefined} aria-describedby={props.weightInvalid ? 'therapy-weight-error' : undefined} value={props.weight} onChange={props.onWeight}/></label>
        {props.weightInvalid && <p id="therapy-weight-error" data-testid="therapy-weight-domain" role="alert" className="mt-1 text-sm text-danger">{weightRangeBefore}<bdi dir="ltr">1–180 kg</bdi>{weightRangeAfter} <span className="block text-xs">{weightCopy[4]}</span></p>}
      </div>
      <label className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" checked={props.allergiesReviewed} onChange={event => props.onAllergiesReviewed(event.target.checked)}/>{c.allergies}</label>
    </div>
    <p data-testid="therapy-recorded-allergies" className="text-sm">{props.recordedAllergies.trim() ? `${c.recordedAllergies}: ${props.recordedAllergies.split('\n').map(line => line.trim()).filter(Boolean).join('; ').slice(0, 300)}` : c.noRecordedAllergies}</p>
    {props.catalogError && <p className="text-sm text-warn">{c.errorCatalog}</p>}
    <label className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" checked={props.privacyReviewed} onChange={event => props.onPrivacyReviewed(event.target.checked)}/>{c.privacy}</label>
    <p className="text-sm text-muted">{c.prerequisites}</p>
    {props.previousPlan.trim() && <details className="rounded-xl border border-border p-3"><summary className="cursor-pointer font-semibold">{c.previous}</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{props.previousPlan}</p><p className="mt-2 text-sm text-muted">{c.previousHelp}</p>{!props.plan && <label className="mt-3 flex items-center gap-3 text-sm"><input type="checkbox" checked={props.includePrevious} onChange={event => props.onIncludePrevious(event.target.checked)}/>{c.includePrevious}</label>}</details>}
    <TherapeuticFlowPanel {...props.flow}/>
    {!alertsStale && suggestButton}
    {!props.plan && <p className="text-sm text-muted">{c.empty}</p>}
    {props.plan && <>
      <div className="flex flex-wrap gap-2 text-sm"><strong>{props.plan.diagnosis.label}</strong><span className="chip">{props.plan.population === 'pediatric' ? c.pediatric : c.adult}</span></div>
      <p className="text-sm font-semibold" data-testid="therapy-completeness" data-completeness={props.plan.flow?.completeness ?? 'unknown'}>{completenessText(props.plan.flow, c)}</p>
      {props.plan.diagnosis.module_id && <DiagnosisContracts moduleId={props.plan.diagnosis.module_id} prefill={props.contractPrefill ?? {}}/>}
      {props.plan.diagnosis.module_id && <DiagnosisTools moduleId={props.plan.diagnosis.module_id} weightKg={props.contractPrefill?.weight_kg}/>}
      {props.plan.flow?.infusion_proposal && <InfusionProposal proposal={props.plan.flow.infusion_proposal} c={c} locale={locale} busy={props.flow.busy} onChange={props.flow.onInfusion}/>}
      {props.flow.testsFacts && props.flow.testsFacts.length > 0 && <p role="note" data-testid="flow-tests-facts" className="rounded-xl border border-border p-3 text-sm">{c.flowTestsFacts}: {props.flow.testsFacts.join('; ')}</p>}
      {/* Free-text edits leave the automatic coverage as it was computed: shown as such, never as a new verdict. */}
      {props.alertsEdited && <p role="note" data-testid="therapy-alerts-edited" className="rounded-xl border border-border p-3 text-sm">{c.alertsEditedTextBanner}</p>}
      {summaryAlerts.length > 0 && <div className="space-y-2"><FlowAlertList alerts={summaryAlerts} c={c} stale={alertsStale}/></div>}
      {plan?.flow?.reconciliation && <ReconciliationRules reconciliation={plan.flow.reconciliation} c={c}/>}
      <FlowTests tests={plan?.flow?.tests ?? []} c={c}/>
      <div className="space-y-4">{THERAPEUTIC_SECTION_KEYS.map(key => <div key={key} className="space-y-2">
        <h3 id={`therapy-section-${key}`} tabIndex={-1} className="scroll-mt-6"><label className="label" htmlFor={`therapy-text-${key}`}>{c[key]}</label></h3>
        <textarea id={`therapy-text-${key}`} className={`input min-h-28 ${!props.editing ? 'bg-surface-2' : ''}`} readOnly={!props.editing} value={props.plan!.sections[key]} onChange={event => props.onSection(key, event.target.value)}/>
        <FlowAlertList alerts={alerts.filter(alert => alertAffectsSection(alert, key))} c={c} compact stale={alertsStale}/>
      </div>)}</div>
      <details className="rounded-xl border border-border p-3" data-testid="therapy-preview" onToggle={event => {
        if (!event.currentTarget.open || previewOpened.current) return;
        previewOpened.current = true;
        if (!preview && !props.previewLoading && !props.previewError) props.onPreview();
      }}>
        <summary className="cursor-pointer font-semibold">{c.previewTitle}</summary>
        {/* The text is the server's own output (the same note-to-sections source as Word/PDF). The client never composes it. */}
        <p className="mt-1 text-sm text-muted">{c.previewHelp}</p>
        <button type="button" className="btn-ghost mt-2" disabled={props.previewLoading} onClick={props.onPreview}>{c.previewRefresh}</button>
        <p role="status" className={props.previewLoading ? 'mt-2 text-sm font-semibold' : 'sr-only'}>{props.previewLoading && c.previewLoading}</p>
        {!preview && !props.previewLoading && !props.previewError && <p className="mt-2 text-sm text-muted">{c.previewNone}</p>}
        {props.previewError && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{props.previewError}</p>}
        {preview && <div className="mt-3 space-y-2">
          {!props.previewCurrent && <p role="status" className="text-sm font-semibold text-warn">{c.previewStale}</p>}
          {preview.blocked && previewReady && <FlowBlockingIssues issues={preview.issues} c={c} testId="therapy-preview-blocking-issues"/>}
          {!preview.blocked && <>
            {props.previewCurrent && <p className="text-sm font-semibold" data-testid="therapy-preview-state">{preview.reviewed ? c.previewValidated : c.previewPending}</p>}
            <pre className={`max-h-96 overflow-auto whitespace-pre-wrap break-words font-mono text-xs ${props.previewCurrent ? '' : 'opacity-60'}`} data-testid="therapy-preview-text" data-current={props.previewCurrent || undefined}>{preview.text}</pre>
            {previewReady && preview.text ? <CopyPreview text={preview.text} c={c}/> : <button type="button" className="btn-ghost" disabled>{c.previewCopy}</button>}
          </>}
        </div>}
      </details>
      <h3 id={reviewSectionId} tabIndex={-1} className="scroll-mt-6 font-semibold">{c.reviewSection}</h3>
      <button type="button" className="btn-ghost" onClick={() => { props.onEdit(); jumpToSection(`therapy-section-${THERAPEUTIC_SECTION_KEYS[0]}`); }} disabled={props.editing}>{c.edit}</button>
      <div className="space-y-3 rounded-xl border border-border p-3">
        <label className="flex items-start gap-3 text-sm"><input className="mt-1" type="checkbox" checked={props.confirmations.individualized} onChange={event => props.onConfirmation('individualized', event.target.checked)}/><span>{c.individualized}</span></label>
        <label className="flex items-start gap-3 text-sm"><input className="mt-1" type="checkbox" checked={props.confirmations.medication_safety_reviewed} onChange={event => props.onConfirmation('medication_safety_reviewed', event.target.checked)}/><span>{c.safety}</span></label>
        <div className="flex flex-wrap gap-3"><Link className="text-sm font-semibold text-primary underline" to="/clinical/medication-selection-safety">{c.safetyLink}</Link><Link className="text-sm font-semibold text-primary underline" to="/acute-medications">{c.pharmacology}</Link></div>
      </div>
      <button type="button" aria-describedby="therapy-review-help" className={`btn text-white ${props.reviewValid ? 'bg-emerald-700 disabled:opacity-100' : 'bg-red-700 hover:bg-red-800'}`} disabled={props.reviewValid || !props.canValidate || props.busy !== null} onClick={props.onValidate}><ReviewIcon valid={props.reviewValid}/>{props.busy === 'validate' ? c.validating : props.reviewValid ? c.validated : props.editing ? c.validateChanges : c.validate}</button>
      <p id="therapy-review-help" className="text-sm text-muted">{props.reviewValid ? c.scope : props.editing ? c.editNotValidated : c.completedSections}</p>
      <details className="rounded-xl border border-border p-3"><summary className="cursor-pointer font-semibold">{c.reference}</summary><p className="mt-3 text-sm text-muted">{c.sourceHelp}</p><ul className="mt-3 space-y-2 text-sm">{props.plan.source_refs.map((source, index) => <li key={`${source.module_id}-${index}`}>{source.path.startsWith('clinical/')?<Link className="font-semibold text-primary underline" to={`/clinical/${encodeURIComponent(source.module_id)}`}>{source.module_id}</Link>:<span className="font-semibold"><bdi>{source.module_id}</bdi> · <bdi>{source.path}</bdi></span>} · {c.sourceLanguage}: {source.language}</li>)}</ul><pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm">{props.plan.reference_text}</pre>{props.plan.missing_requirements.length > 0 && <div className="mt-3 text-sm"><p className="font-semibold">{c.sourceMissing}</p><ul className="mt-1 list-disc ps-5">{props.plan.missing_requirements.map((requirement, index) => <li key={index}>{requirement in c ? c[requirement as keyof typeof c] : requirement}</li>)}</ul></div>}</details>
    </>}
  </section>;
}
