import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {clinicalNumber,numericTransport,type NumericEntry} from '../lib/clinicalNumber';
import type { FlowAlert, FlowFacts, FlowInfusionPreparation, FlowReconciliation, FlowReconciliationRule, TherapeuticFlow, TherapeuticFlowRequest, TherapeuticFlowResponse, TherapeuticPlan, TherapySelection } from './types';
import { quoteDose } from '../lib/fastResolver';
import { pasteLossLines } from '../lib/pasteLossLines';
import { useTherapyCopy } from './therapyCopy';
import { alertActionContext, alertSeverityText, alertTitle, doseToConfirm, type DoseToConfirm, issueText, localizedAlertText, testKindText, testProvenanceText } from './therapyPresentation';
import { THERAPEUTIC_SECTION_KEYS } from './therapeuticReview';
import { displayValue, useDisplayCountry } from '../lib/displayDecimal';
import { useState } from 'react';
import { useFormat } from '../lib/useFormat';

export type FlowDiagnosisStatus = 'established' | 'hypothesis';
/** Physician-entered isoprenaline preparation (A06). Empty by default; nothing is pre-verified. */
export type FlowPrep = { amount_mg: NumericEntry; final_volume_ml: NumericEntry; diluent: string; product_reference: string; product_verified: boolean; compatibility_verified: boolean };
export const EMPTY_FLOW_PREP: FlowPrep = { amount_mg: '', final_volume_ml: '', diluent: '', product_reference: '', product_verified: false, compatibility_verified: false };
export type FlowPrepCheck = { facts: FlowFacts | undefined; invalid: { amount: boolean; volume: boolean } };
/** Canonical decimal parsing (project rule: decimal point, finite, positive). Invalid entries are reported, never coerced to NaN. */
export function flowPrepCheck(prep: FlowPrep): FlowPrepCheck {
  const amountText = prep.amount_mg;
  const volumeText = prep.final_volume_ml;
  const amount = clinicalNumber(amountText,{unit:'mg',minimum:'0',exclusiveMinimum:true});
  const volume = clinicalNumber(volumeText,{unit:'mL',minimum:'0',exclusiveMinimum:true});
  const invalid = { amount: Boolean(amountText) && !(amount !== null && amount > 0), volume: Boolean(volumeText) && !(volume !== null && volume > 0) };
  // Facts are sent only when every field is complete and valid; a partial form stays pending on the server side.
  if (invalid.amount || invalid.volume || amount === null || volume === null || !prep.diluent.trim() || !prep.product_reference.trim()) return { facts: undefined, invalid };
  return { facts: { infusion_preparation: { drug: 'isoprenaline', amount_mg: numericTransport(amountText,{unit:'mg'})!, final_volume_ml: numericTransport(volumeText,{unit:'mL'})!, diluent: prep.diluent.trim(), product_reference: prep.product_reference.trim(), product_verified: prep.product_verified, compatibility_verified: prep.compatibility_verified } }, invalid };
}
/** Keeps the canonical request query and the visible FAST field at dispatch, including during direct preparation. */
export type FlowResult = {
  query: string;
  queryInput: string;
  response: TherapeuticFlowResponse;
  request: TherapeuticFlowRequest;
  snapshot: string;
  selection: TherapySelection;
};
export type FlowControls = {
  /** Reviewed TESTS results already sent to the flow, shown so nothing is retyped. */
  testsFacts?: string[];
  query: string; onQuery: (value: string) => void;
  /** Additional confirmed diagnoses, one per line. Optional: absent when the host does not collect them. */
  coexisting?: string; onCoexisting?: (value: string) => void;
  canRun: boolean; busy: boolean; onRun: () => void;
  diagnosisStatus: FlowDiagnosisStatus; onDiagnosisStatus: (value: FlowDiagnosisStatus) => void;
  prep: FlowPrep; onPrep: (next: FlowPrep) => void; prepVisible: boolean;
  onNumericEdit?:()=>void;
  onInfusion: (patch: InfusionPatch) => void;
  result: FlowResult | null; stale: boolean;
  currentPlan: TherapeuticPlan | null;
  canApply: boolean; applyReplaces: boolean; onApply: () => void;
};
type Copy = ReturnType<typeof useTherapyCopy>;

/** Changed sections between the physician's current plan and a proposal, shown before any replacement. */
export function PlanDiff({ current, proposed, c }: { current: TherapeuticPlan; proposed: TherapeuticPlan; c: Copy }) {
  const changed = THERAPEUTIC_SECTION_KEYS.filter(key => current.sections[key] !== proposed.sections[key]);
  const diagnosisChanged = current.diagnosis.label !== proposed.diagnosis.label || current.diagnosis.module_id !== proposed.diagnosis.module_id;
  if (!changed.length && !diagnosisChanged) return <p className="text-sm" data-testid="flow-diff-none">{c.diffNone}</p>;
  return <div className="space-y-2 text-sm" data-testid="flow-diff">
    <p className="font-semibold">{c.diffTitle}</p>
    {diagnosisChanged && <p>{c.diffDiagnosis}: <span className="line-through">{current.diagnosis.label}</span> → {proposed.diagnosis.label}</p>}
    <ul className="space-y-2">{changed.map(key => <li key={key}><details className="rounded-xl border border-border p-2"><summary className="cursor-pointer font-semibold">{c[key]}</summary>
      <p className="mt-2 font-semibold">{c.diffCurrent}</p><pre className="whitespace-pre-wrap break-words font-sans">{current.sections[key] || '—'}</pre>
      <p className="mt-2 font-semibold">{c.diffProposed}</p><pre className="whitespace-pre-wrap break-words font-sans">{proposed.sections[key] || '—'}</pre>
    </details></li>)}</ul>
  </div>;
}

const STATE_ORDER: FlowAlert['state'][] = ['detected', 'not_evaluable', 'clear_within_coverage'];

export function alertStateText(state: FlowAlert['state'], c: Copy): string {
  if (state === 'detected') return c.alertDetected;
  if (state === 'clear_within_coverage') return c.alertClear;
  return c.alertNotEvaluable;
}

/** What kind of finding it is; a clear result has none and an old response without the field falls back to the state. */
export function alertKindText(alert: FlowAlert, c: Copy): string | null {
  switch (alert.kind) {
    case 'contraindication': return c.alertKindContraindication;
    case 'interaction': return c.alertKindInteraction;
    case 'precaution': return c.alertKindPrecaution;
    case 'insufficient_data': return c.alertKindInsufficient;
    default: return alert.kind === undefined && alert.state === 'not_evaluable' ? c.alertKindInsufficient : null;
  }
}

export function completenessText(flow: TherapeuticFlow | undefined, c: Copy): string {
  switch (flow?.completeness) {
    case 'complete_for_scope': return c.completeComplete;
    case 'missing_data': return c.completeMissing;
    case 'partial_coverage': return c.completePartial;
    case 'reference': return c.completeReference;
    default: return c.completeUnknown;
  }
}

/** Alerts that concern a whole section are shown beside it; the rest stay in the summary. */
export function alertAffectsSection(alert: FlowAlert, sectionKey: string): boolean {
  return alert.affected.toLowerCase().includes(sectionKey.toLowerCase());
}

const KIND_ORDER: NonNullable<FlowAlert['kind']>[] = ['contraindication', 'interaction', 'precaution', 'insufficient_data', 'none'];
const kindRank = (alert: FlowAlert) => { const index = KIND_ORDER.indexOf(alert.kind ?? 'none'); return index < 0 ? KIND_ORDER.length : index; };

/** Detected before not evaluable before clear; within a state, contraindications first. */
export function sortAlerts(alerts: FlowAlert[]): FlowAlert[] {
  return [...alerts].sort((left, right) => STATE_ORDER.indexOf(left.state) - STATE_ORDER.indexOf(right.state) || kindRank(left) - kindRank(right));
}

function StateIcon({ state }: { state: FlowAlert['state'] }) {
  return <svg className="mt-0.5 shrink-0" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
    {state === 'detected' ? <><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3v1"/></>
      : state === 'clear_within_coverage' ? <path d="m5 12 4 4L19 6"/>
      : <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17v.01"/></>}
  </svg>;
}

export function FlowAlertList({ alerts, c, compact = false, stale = false }: { alerts: FlowAlert[]; c: Copy; compact?: boolean; stale?: boolean }) {
  if (!alerts.length) return null;
  return <ul className={compact ? 'mt-2 space-y-2' : 'space-y-2'} aria-label={c.alertsTitle}>
    {sortAlerts(alerts).map((alert, index) => {
      // Green is never used for alerts: a clear result only means "no issue within the checked coverage".
      // Staleness requires re-evaluation while preserving the visual priority of an earlier hazard or STOP.
      const hazard = alert.severity === 'STOP' || alert.state === 'detected';
      const state = hazard ? 'detected' : stale ? 'not_evaluable' : alert.state;
      const tone = state === 'detected' ? 'border-danger text-danger' : state === 'not_evaluable' ? 'border-warn text-warn' : 'border-border';
      const title = alertTitle(alert.code, c);
      const kind = alertKindText(alert, c);
      const translated = localizedAlertText(alert, c);
      const actionContext = alertActionContext(alert, c);
      return <li key={`${alert.code}-${index}`} className={`min-w-0 rounded-xl border bg-surface-2 p-3 text-sm [overflow-wrap:anywhere] ${tone}`} data-testid="flow-alert" data-code={alert.code} data-severity={alert.severity} data-state={alert.state} data-kind={alert.kind} data-stale={stale || undefined}>
        <h4 className="flex items-start gap-2 font-semibold"><StateIcon state={state}/><span className="min-w-0">{title}</span></h4>
        <p className="mt-0.5 text-xs font-semibold" data-testid="flow-alert-status">
          <bdi data-testid="flow-alert-severity">{alertSeverityText(alert.severity, c)}</bdi>
          {' · '}{stale ? c.alertReevaluate : alertStateText(alert.state, c)}
          {kind && <> · <span data-testid="flow-alert-kind">{kind}</span></>}
        </p>
        <div className="mt-1 space-y-1 whitespace-pre-wrap text-fg">
          <p dir="auto">{translated?.message ?? alert.message}</p>
          <p><span className="font-semibold">{actionContext ? c.alertGeneralAction : c.alertAction}:</span> <span dir="auto" className="[unicode-bidi:isolate]">{translated?.action ?? alert.action}</span></p>
          {actionContext && <p className="text-xs text-muted">{actionContext}</p>}
        </div>
        <p className="mt-1 text-xs text-muted">
          <span className="font-semibold">{c.alertAffected}:</span> <bdi>{alert.affected === 'plan' ? c.alertAffectedPlan : alert.affected}</bdi>
          {alert.source_refs.length > 0 && <> · {c.alertSource}: <bdi>{alert.source_refs.map(source => source.module_id).join(', ')}</bdi></>}
        </p>
        <details className="mt-0.5 text-xs text-muted" data-testid="flow-alert-details">
          <summary className="cursor-pointer rounded py-1 font-semibold" aria-label={`${c.alertTechnicalDetails} — ${title}`}>{c.alertTechnicalDetails}</summary>
          <p>{c.alertTechnicalCode}: <bdi dir="ltr"><code>{alert.code}</code></bdi> · {c.alertTechnicalSeverity}: <bdi>{alert.severity}</bdi></p>
          {translated && <div className="mt-2 space-y-1 whitespace-pre-wrap">
            <p className="font-semibold">{c.alertTechnicalOriginal}</p>
            <p lang="en" dir="ltr">{alert.message}</p>
            <p lang="en" dir="ltr">{alert.action}</p>
          </div>}
        </details>
      </li>;
    })}
  </ul>;
}

export function FlowBlockingIssues({ issues, c, testId = 'flow-blocking-issues' }: { issues: string[]; c: Copy; testId?: string }) {
  if (!issues.length) return null;
  return <div role="alert" aria-atomic="true" className="space-y-1 rounded-xl border border-danger p-3 text-sm" data-testid={testId}>
    <h4 className="font-semibold text-danger">{c.flowBlockingIssuesTitle}</h4>
    <ul className="list-disc space-y-1 ps-5">
      {issues.map((issue, index) => <li key={index} dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{issue}</li>)}
    </ul>
  </div>;
}

function sourceUpdateText(state: 'monitor_not_available' | 'publication_detected' | 'change_reviewed' | 'incorporated', c: Copy): string {
  if (state === 'monitor_not_available') return c.srcMonitorNotAvailable;
  if (state === 'publication_detected') return c.srcDetected;
  if (state === 'change_reviewed') return c.srcReviewed;
  return c.srcIncorporated;
}

/** Structured inputs the physician may change; the service recalculates every derived number. */
export type InfusionPatch = { amount_mg?: number|import('../lib/clinicalNumber').ClinicalDecimal; base_amount_mg?: number|import('../lib/clinicalNumber').ClinicalDecimal; concentration_multiplier?: 1 | 2 | 4; final_volume_ml?: number|import('../lib/clinicalNumber').ClinicalDecimal; dose_mcg_min?: number|import('../lib/clinicalNumber').ClinicalDecimal };

/** An explicit amount replaces any base/multiplier pair; a multiplier replaces the effective amount. The service recomputes both. */
export function mergeInfusionPatch(current: InfusionPatch, patch: InfusionPatch): InfusionPatch {
  const next: InfusionPatch = { ...current, ...patch };
  if (patch.amount_mg !== undefined) { delete next.base_amount_mg; delete next.concentration_multiplier; }
  else if (patch.concentration_multiplier !== undefined) delete next.amount_mg;
  return next;
}
type InfusionProposalView = NonNullable<TherapeuticFlow['infusion_proposal']>;

/**
 * Renders the service's infusion proposal as returned. Rates and concentrations come from the canonical engine; nothing
 * here computes mL/h. Changing dose, amount or volume asks the service again; no weight is requested for this fixed dose.
 */
export function InfusionProposal({ proposal, c, locale, busy, onChange,onNumericEdit }: { proposal: InfusionProposalView; c: Copy; locale: string; busy: boolean; onChange: (patch: InfusionPatch) => void;onNumericEdit?:()=>void }) {
  useDisplayCountry();
  const [amountText, setAmountText] = useState<NumericEntry | null>(null);
  const [doseText, setDoseText] = useState<NumericEntry | null>(null);
  const [volumeText, setVolumeText] = useState<NumericEntry | null>(null);
  const positive = (text:NumericEntry,unit:string) => clinicalNumber(text,{unit,minimum:'0',exclusiveMinimum:unit!=='mcg/min'});
  const amountShown = amountText ?? String(proposal.amount_mg);
  const doseShown = doseText ?? String(proposal.dose_mcg_min);
  const amountValid = positive(amountShown,'mg') !== null;
  const doseValid = positive(doseShown,'mcg/min') !== null;
  const volumeInvalid = volumeText !== null && positive(volumeText,'mL') === null;
  const choose = (patch: InfusionPatch) => { setVolumeText(null); onChange(patch); };
  return <section className="space-y-3 rounded-xl border border-border p-3 text-sm" aria-label={c.infusionProposalTitle} data-testid="flow-infusion-proposal">
    <p className="font-semibold">{c.infusionProposalTitle}</p>
    <p>{c.infusionDose}: <strong>{displayValue(proposal.dose_mcg_min, locale)} mcg/min</strong> · {c.infusionInitialDose}: {displayValue(proposal.initial_dose_mcg_min, locale)} mcg/min · {c.infusionNoWeight}</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <label><span className="label">{c.infusionDoseInput}</span><ClinicalNumericInput className="input" aria-label={c.infusionDoseInput} scope="flow:infusion:dose" contract={{unit:'mcg/min',minimum:'0'}} aria-invalid={!doseValid || undefined} value={doseShown} disabled={busy} onChange={value=>{setDoseText(value);onNumericEdit?.();}}/>{!doseValid && <span role="alert" className="mt-1 block text-danger">{c.prepInvalid}</span>}</label>
      <label><span className="label">{c.infusionAmountInput}</span><ClinicalNumericInput className="input" aria-label={c.infusionAmountInput} scope="flow:infusion:amount" contract={{unit:'mg',minimum:'0',exclusiveMinimum:true}} aria-invalid={!amountValid || undefined} value={amountShown} disabled={busy} onChange={value=>{setAmountText(value);onNumericEdit?.();}}/>{!amountValid && <span role="alert" className="mt-1 block text-danger">{c.prepInvalid}</span>}</label>
    </div>
    <button type="button" className="btn-ghost" disabled={busy || !amountValid || !doseValid} onClick={() => { const amount = positive(amountShown,'mg'); const dose = positive(doseShown,'mcg/min'); if (amount !== null && dose !== null) { setAmountText(null); setDoseText(null); choose({ amount_mg: numericTransport(amountShown,{unit:'mg'})!, dose_mcg_min: numericTransport(doseShown,{unit:'mcg/min'})! }); } }}>{c.infusionApplyInputs}</button>
    <div role="group" aria-label={c.infusionConcentration} data-testid="flow-infusion-multiplier" className="flex flex-wrap items-center gap-2">
      <span className="label">{c.infusionConcentration} · {c.infusionBaseAmount}: {displayValue(proposal.base_amount_mg, locale)} mg</span>
      {([1, 2, 4] as const).map(factor => <button key={factor} type="button" aria-pressed={proposal.concentration_multiplier === factor} className={`btn ${proposal.concentration_multiplier === factor ? 'btn-primary' : 'btn-ghost'}`} disabled={busy} onClick={() => choose({ base_amount_mg: proposal.base_amount_mg, concentration_multiplier: factor })}>×{factor}</button>)}
    </div>
    <p className="font-semibold">{c.infusionVolumeTitle}</p>
    {proposal.selected_final_volume_ml === null && <p className="text-warn">{c.infusionChooseVolume}</p>}
    <ul className="grid gap-2 sm:grid-cols-3">{proposal.options.map(option => <li key={option.final_volume_ml}><button type="button" aria-pressed={proposal.selected_final_volume_ml === option.final_volume_ml} className={`btn w-full ${proposal.selected_final_volume_ml === option.final_volume_ml ? 'btn-primary' : 'btn-ghost'}`} disabled={busy} onClick={() => choose({ final_volume_ml: option.final_volume_ml })}>
      <span className="block font-semibold">{displayValue(option.final_volume_ml, locale)} mL</span>
      <span className="block text-xs">{c.infusionRate}: {displayValue(option.rate_ml_h, locale)} mL/h · {displayValue(option.concentration_mcg_ml, locale)} mcg/mL</span>
    </button></li>)}</ul>
    <div className="flex flex-wrap items-end gap-2">
      <label><span className="label">{c.infusionCustomVolume}</span><ClinicalNumericInput className="input" aria-label={c.infusionCustomVolume} scope="flow:infusion:volume" contract={{unit:'mL',minimum:'0',exclusiveMinimum:true}} aria-invalid={volumeInvalid || undefined} value={volumeText ?? ''} disabled={busy} onChange={value=>{setVolumeText(value);onNumericEdit?.();}}/>{volumeInvalid && <span role="alert" className="mt-1 block text-danger">{c.prepInvalid}</span>}</label>
      <button type="button" className="btn-ghost" disabled={busy || volumeText === null || volumeInvalid} onClick={() => { const volume = volumeText === null ? null : positive(volumeText,'mL'); if (volume !== null) choose({ final_volume_ml: numericTransport(volumeText!,{unit:'mL'})! }); }}>{c.infusionUseCustom}</button>
    </div>
    <p>{proposal.ampoule_message}</p>
    <p className="text-xs text-muted">{c.infusionOwnerDecision}: {proposal.owner_decision.id} v{proposal.owner_decision.version}</p>
    {!proposal.operational_preparation_confirmed && <p role="status" className="font-semibold text-warn" data-testid="flow-infusion-not-evaluable">{c.infusionNotEvaluable}</p>}
    <p className="text-xs text-muted">{c.infusionRecalcHint}</p>
  </section>;
}

const testReviewStateKeys = {
  recorded_acceptance: 'testsRecordedAcceptance',
  recorded_calculation: 'testsRecordedCalculation',
  pending_review: 'testsPendingReview',
} as const;

/** Registered tests, shown as recorded: no reinterpretation, no numeric extraction, not a note attestation. */
export function FlowTests({ tests, c }: { tests: NonNullable<TherapeuticFlow['tests']>; c: Copy }) {
  if (!tests.length) return null;
  return <section className="space-y-2 text-sm" aria-label={c.testsTitle} data-testid="flow-tests">
    <h4 className="font-semibold">{c.testsTitle}</h4>
    <p className="text-muted">{c.testsNoReinterpretation}</p>
    <ul className="space-y-2">{tests.map(test => <li key={`${test.bucket}-${test.index}`} className="min-w-0 rounded-xl border border-border p-3 [overflow-wrap:anywhere]" data-testid="flow-test" data-review-state={test.review_state} data-kind={test.kind} data-provenance={test.provenance}>
      <p className="font-semibold"><bdi>{testKindText(test.kind, c)}</bdi>{test.time_label && <> · <bdi>{test.time_label}</bdi></>}</p>
      <p className="text-xs text-muted"><bdi>{testProvenanceText(test.provenance, c)}</bdi>{test.source_reference && <> · {c.alertSource}: <bdi>{test.source_reference}</bdi></>}</p>
      <p className="mt-1"><strong>{c[testReviewStateKeys[test.review_state]] ?? c.testsPendingReview}</strong> · {c.testsNumericNotPerformed} · {c.testsNotFinalAttestation}</p>
      {test.content.official_report && <p className="mt-1"><span className="font-semibold">{c.testsOfficialReport}:</span> <span dir="auto" className="whitespace-pre-wrap [unicode-bidi:isolate]">{test.content.official_report}</span></p>}
      {test.content.ai_interpretation && <p className="mt-1"><span className="font-semibold">{c.testsAiInterpretation}:</span> <span dir="auto" className="whitespace-pre-wrap [unicode-bidi:isolate]">{test.content.ai_interpretation}</span></p>}
      {test.content.findings && <p className="mt-1"><span className="font-semibold">{c.testsFindings}:</span> <span dir="auto" className="whitespace-pre-wrap [unicode-bidi:isolate]">{test.content.findings}</span></p>}
      {test.content.impression && <p className="mt-1"><span className="font-semibold">{c.testsImpression}:</span> <span dir="auto" className="whitespace-pre-wrap [unicode-bidi:isolate]">{test.content.impression}</span></p>}
      {test.content.limitations.length > 0 && <div className="mt-1"><p className="font-semibold">{c.testsLimitations}:</p><ul className="list-disc ps-5">{test.content.limitations.map((line, index) => <li key={index} dir="auto" className="whitespace-pre-wrap">{line}</li>)}</ul></div>}
    </li>)}</ul>
  </section>;
}

function InfusionPreparationRecipe({ preparation, c, locale }: { preparation: FlowInfusionPreparation; c: Copy; locale: string }) {
  const substitutions: Record<string, string> = {
    '{amount}': displayValue(preparation.amount_mg, locale),
    '{volume}': displayValue(preparation.final_volume_ml, locale),
  };
  return c.infusionPreparationRecipe.split(/(\{amount\}|\{volume\}|\{diluent\})/).map((part, index) => {
    if (part === '{diluent}') return <span key={index} dir="auto" className="[unicode-bidi:isolate]">{preparation.diluent}</span>;
    return Object.hasOwn(substitutions, part) ? <bdi key={index} dir="ltr">{substitutions[part]}</bdi> : part;
  });
}

/** The dose names its drug and waits for the physician beside the original text: nothing is calculated with it before. */
export function DoseConfirmation({ dose, query, c, locale, disabled, onConfirm }: { dose: DoseToConfirm; query: string; c: Copy; locale: string; disabled: boolean; onConfirm: (dose: number) => void }) {
  useDisplayCountry();
  const shown = displayValue(dose.value, locale);
  // The initial dose is not in the text, so the whole request is shown.
  const quote = dose.origin === 'emergency_initial' ? query.replace(/\s+/gu, ' ').trim() : quoteDose(query, dose.value);
  return <div role="note" className="space-y-2 rounded-xl border border-warn p-3 text-sm" data-testid="flow-dose-confirm">
    <p>{dose.origin === 'emergency_initial' ? c.flowDoseInitial.replace('{dose}', shown) : c.flowDoseNotUsed}</p>
    <p dir="auto" className="[overflow-wrap:anywhere]" data-testid="flow-dose-quote">«{quote}»</p>
    <button type="button" className="btn-primary min-h-[44px]" disabled={disabled} onClick={() => onConfirm(dose.value)}>{c.flowDoseConfirm.replace('{dose}', shown)}</button>
  </div>;
}

function FlowSummary({ flow, ageUsed, weightUsed, c, sources, locale, busy, hasBlockingIssues, onInfusion,onNumericEdit }: { flow: TherapeuticFlow; ageUsed: boolean; weightUsed: boolean; c: Copy; sources: string[]; locale: string; busy: boolean; hasBlockingIssues: boolean; onInfusion: (patch: InfusionPatch) => void;onNumericEdit?:()=>void }) {
  const { recognized } = flow;
  const infusion = flow.infusion;
  return <div className="space-y-2 text-sm">
    <p className="font-semibold" data-testid="flow-completeness" data-completeness={flow.completeness}>{completenessText(flow, c)}</p>
    <p data-testid="flow-recognized">{c.flowRecognized}: {c.flowDrug} <strong>{recognized.drug ?? c.flowNone}</strong> · {c.flowAge} {recognized.age_years == null ? '—' : displayValue(recognized.age_years,locale)}{recognized.age_years !== null ? ` ${c.years}` : ''}{recognized.age_years !== null && !ageUsed && ` (${c.flowAgeNotUsed})`} · {c.weight} {recognized.weight_kg == null ? '—' : displayValue(recognized.weight_kg,locale)}{recognized.weight_kg !== null && !weightUsed && ` (${c.flowWeightNotUsed})`}</p>
    {recognized.unknown_drug_request && <p role={hasBlockingIssues ? undefined : 'alert'} className="font-semibold text-danger">{c.flowUnknownDrug}</p>}
    {infusion && <div className="space-y-1 rounded-xl border border-border p-3" data-testid="flow-infusion">
      <p className="font-semibold">{c.infusionTitle}</p>
      <p>{c.infusionDose}: <strong>{displayValue(infusion.dose_mcg_min, locale)} mcg/min</strong> · {c.infusionConcentration}: {displayValue(infusion.concentration_mcg_ml, locale)} mcg/mL · {c.infusionRate}: <strong>{displayValue(infusion.rate_ml_h, locale)} mL/h</strong></p>
      <p>{c.infusionPreparation}: <InfusionPreparationRecipe preparation={infusion.preparation} c={c} locale={locale}/> · <span dir="auto" className="[unicode-bidi:isolate]">{infusion.preparation.product_reference}</span> · {infusion.preparation.product_verified ? c.prepVerifiedYes : c.prepVerifiedNo} · {infusion.preparation.compatibility_verified ? c.prepCompatYes : c.prepCompatNo}</p>
      <p>{infusion.weight_required ? c.infusionWeightRequired : c.infusionNoWeight} · {infusion.scope}</p>
      {sources.length > 0 && <p className="text-xs text-muted">{c.alertSource}: {sources.join(', ')}</p>}
    </div>}
    {flow.infusion_proposal && <InfusionProposal proposal={flow.infusion_proposal} c={c} locale={locale} busy={busy} onChange={onInfusion} onNumericEdit={onNumericEdit}/>}
    {!infusion && !flow.infusion_proposal && recognized.drug === 'isoprenaline' && <p className="font-semibold text-warn" data-testid="flow-infusion-pending">{c.infusionPending}</p>}
    {flow.missing?.length ? <div><p className="font-semibold">{c.flowMissing}</p><ul className="mt-1 list-disc ps-5">{flow.missing.map((item, index) => <li key={`${item.code}-${index}`}>{item.message}</li>)}</ul></div> : null}
    {flow.reconciliation && <ReconciliationRules reconciliation={flow.reconciliation} c={c}/>}
    {flow.source_updates?.length ? <div><p className="font-semibold">{c.sourceUpdatesTitle}</p><ul className="mt-1 space-y-1">{flow.source_updates.map((update, index) => <li key={`${update.module_id}-${index}`}>{sourceUpdateText(update.state, c)} · {update.module_id}: {update.message}</li>)}</ul></div> : null}
  </div>;
}

/** Status of every coexistence rule against the approved canon; never a clearance, never a merged plan. */
export function ReconciliationRules({ reconciliation, c }: { reconciliation: FlowReconciliation; c: Copy }) {
  const label = (activation: FlowReconciliationRule['activation']) => activation.startsWith('active') ? c.reconActive : activation === 'isolated' ? c.reconIsolated : c.reconDraft;
  return <section className="space-y-2 rounded-xl border border-border p-3 text-sm" aria-label={c.reconTitle} data-testid="flow-reconciliation">
    <p className="font-semibold">{c.reconTitle}</p>
    <p>{c.reconLead}</p>
    <p className="font-semibold text-warn" role="status">{c.reconNotEvaluable}</p>
    <ul className="space-y-2">{reconciliation.rules.map(rule => <li key={rule.conflict_id} className="rounded-lg border border-border p-2" data-testid="flow-reconciliation-rule" data-activation={rule.activation}>
      <p><code className="text-xs">{rule.conflict_id}</code> · <strong>{label(rule.activation)}</strong></p>
      <p className="text-xs text-muted">{rule.reason}</p>
    </li>)}</ul>
  </section>;
}

export default function TherapeuticFlowPanel(props: FlowControls) {
  const c = useTherapyCopy();
  const { locale } = useFormat();
  const result = props.result;
  const blockedIssues = result?.response.blocked ? result.response.issues.map(issue => issueText(issue, c, locale)) : [];
  const dose = result ? doseToConfirm(result.response) : null;
  const sentAge = result?.request.note.encounter.age;
  const prepInvalid = flowPrepCheck(props.prep).invalid;
  return <section aria-labelledby="flow-title" className="space-y-3 rounded-xl border border-border p-3" data-testid="therapy-flow">
    <h3 id="flow-title" className="font-semibold">{c.flowTitle}</h3>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); if (props.canRun && !props.busy) props.onRun(); }}>
      <label className="block min-w-0 flex-1"><span className="label">{c.flowQuery}</span><input className="input" value={props.query} placeholder={c.flowPlaceholder} onChange={event => props.onQuery(event.target.value)} onPaste={event => pasteLossLines(event, props.onQuery)}/></label>
      <button type="submit" className="btn-primary" disabled={!props.canRun || props.busy}>{props.busy ? c.preparing : c.flowRun}</button>
    </form>
    {props.onCoexisting && <label className="block text-sm"><span className="label">{c.coexistingLabel}</span><textarea className="input min-h-20" value={props.coexisting ?? ''} onChange={event => props.onCoexisting?.(event.target.value)} data-testid="flow-coexisting"/><span className="block text-xs text-muted">{c.coexistingHint}</span></label>}
    <fieldset className="space-y-1 text-sm"><legend className="label">{c.statusTitle}</legend>
      <label className="flex min-h-[44px] items-center gap-3"><input type="radio" name="therapy-diagnosis-status" value="established" checked={props.diagnosisStatus === 'established'} onChange={() => props.onDiagnosisStatus('established')}/>{c.statusEstablished}</label>
      <label className="flex min-h-[44px] items-center gap-3"><input type="radio" name="therapy-diagnosis-status" value="hypothesis" checked={props.diagnosisStatus === 'hypothesis'} onChange={() => props.onDiagnosisStatus('hypothesis')}/>{c.statusHypothesis}</label>
    </fieldset>
    {props.prepVisible && <fieldset className="space-y-2 rounded-xl border border-border p-3 text-sm" data-testid="flow-prep">
      <legend className="label">{c.prepTitle}</legend>
      <p className="text-muted">{c.prepHelp}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label><span className="label">{c.prepAmount}</span><ClinicalNumericInput className="input" aria-label={c.prepAmount} scope="flow:preparation:amount_mg" contract={{unit:'mg',minimum:'0',exclusiveMinimum:true}} aria-invalid={prepInvalid.amount || undefined} value={props.prep.amount_mg} onChange={value => props.onPrep({ ...props.prep, amount_mg: value })}/>{prepInvalid.amount && <span role="alert" className="mt-1 block text-sm text-danger">{c.prepInvalid}</span>}</label>
        <label><span className="label">{c.prepVolume}</span><ClinicalNumericInput className="input" aria-label={c.prepVolume} scope="flow:preparation:final_volume_ml" contract={{unit:'mL',minimum:'0',exclusiveMinimum:true}} aria-invalid={prepInvalid.volume || undefined} value={props.prep.final_volume_ml} onChange={value => props.onPrep({ ...props.prep, final_volume_ml: value })}/>{prepInvalid.volume && <span role="alert" className="mt-1 block text-sm text-danger">{c.prepInvalid}</span>}</label>
        <label><span className="label">{c.prepDiluent}</span><input className="input" value={props.prep.diluent} onChange={event => props.onPrep({ ...props.prep, diluent: event.target.value })}/></label>
        <label><span className="label">{c.prepProduct}</span><input className="input" value={props.prep.product_reference} onChange={event => props.onPrep({ ...props.prep, product_reference: event.target.value })}/></label>
      </div>
      <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={props.prep.product_verified} onChange={event => props.onPrep({ ...props.prep, product_verified: event.target.checked })}/>{c.prepProductVerified}</label>
      <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={props.prep.compatibility_verified} onChange={event => props.onPrep({ ...props.prep, compatibility_verified: event.target.checked })}/>{c.prepCompatibilityVerified}</label>
    </fieldset>}
    {props.stale && <p role="status" className="rounded-xl border border-warn p-3 text-sm font-semibold text-warn">{c.flowStale}</p>}
    {result && <div className="space-y-3" data-testid="flow-result">
      <FlowBlockingIssues issues={blockedIssues} c={c}/>
      {dose !== null && <DoseConfirmation dose={dose} query={result.request.intent.query ?? ''} c={c} locale={locale} disabled={props.busy || props.stale} onConfirm={value => props.onInfusion({ dose_mcg_min: value })}/>}
      <FlowSummary flow={result.response.flow} ageUsed={sentAge?.years != null || sentAge?.months != null} weightUsed={result.request.context.weight_kg !== null} c={c} locale={locale} busy={props.busy} hasBlockingIssues={blockedIssues.length > 0} onInfusion={props.onInfusion} onNumericEdit={props.onNumericEdit} sources={(result.response.plan?.source_refs ?? []).map(source => source.module_id)}/>
      <FlowAlertList alerts={result.response.flow.alerts ?? []} c={c} stale={props.stale}/>
      <FlowTests tests={result.response.flow.tests ?? []} c={c}/>
      {result.response.plan && !result.response.blocked && <div className="space-y-2 rounded-xl border border-border p-3 text-sm">
        {props.currentPlan && <PlanDiff current={props.currentPlan} proposed={result.response.plan} c={c}/>}
        <p>{props.applyReplaces ? c.flowApplyReplaces : c.flowApplyHelp}</p>
        <button type="button" className="btn-primary" disabled={!props.canApply || props.busy} onClick={props.onApply}>{c.flowApply}</button>
      </div>}
    </div>}
  </section>;
}
