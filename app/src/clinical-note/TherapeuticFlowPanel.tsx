import type { FlowAlert, FlowFacts, TherapeuticFlow, TherapeuticFlowRequest, TherapeuticFlowResponse, TherapeuticPlan, TherapySelection } from './types';
import { useTherapyCopy } from './therapyCopy';
import { THERAPEUTIC_SECTION_KEYS } from './therapeuticReview';

export type FlowDiagnosisStatus = 'established' | 'hypothesis';
/** Physician-entered isoprenaline preparation (A06). Empty by default; nothing is pre-verified. */
export type FlowPrep = { amount_mg: string; final_volume_ml: string; diluent: string; product_reference: string; product_verified: boolean; compatibility_verified: boolean };
export const EMPTY_FLOW_PREP: FlowPrep = { amount_mg: '', final_volume_ml: '', diluent: '', product_reference: '', product_verified: false, compatibility_verified: false };
/** Facts are sent only when the preparation is complete; a partial form stays pending on the server side. */
export function flowPrepFacts(prep: FlowPrep): FlowFacts | undefined {
  const amount = Number(prep.amount_mg.trim());
  const volume = Number(prep.final_volume_ml.trim());
  if (!prep.amount_mg.trim() || !prep.final_volume_ml.trim() || !prep.diluent.trim() || !prep.product_reference.trim()) return undefined;
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(volume) || volume <= 0) return undefined;
  return { infusion_preparation: { drug: 'isoprenaline', amount_mg: amount, final_volume_ml: volume, diluent: prep.diluent.trim(), product_reference: prep.product_reference.trim(), product_verified: prep.product_verified, compatibility_verified: prep.compatibility_verified } };
}
/** A response is kept as a proposal until applied; `snapshot` binds it to the request sent and `selection` to its diagnosis state. */
export type FlowResult = { query: string; response: TherapeuticFlowResponse; request: TherapeuticFlowRequest; snapshot: string; selection: TherapySelection };
export type FlowControls = {
  query: string; onQuery: (value: string) => void;
  canRun: boolean; busy: boolean; onRun: () => void;
  diagnosisStatus: FlowDiagnosisStatus; onDiagnosisStatus: (value: FlowDiagnosisStatus) => void;
  prep: FlowPrep; onPrep: (next: FlowPrep) => void; prepVisible: boolean;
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

export function sortAlerts(alerts: FlowAlert[]): FlowAlert[] {
  return [...alerts].sort((left, right) => STATE_ORDER.indexOf(left.state) - STATE_ORDER.indexOf(right.state));
}

function StateIcon({ state }: { state: FlowAlert['state'] }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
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
      // When the case or the text changed, no result is presented as current: all alerts need re-evaluation.
      const tone = stale ? 'border-warn text-warn' : alert.state === 'detected' ? 'border-danger text-danger' : alert.state === 'not_evaluable' ? 'border-warn text-warn' : 'border-border';
      return <li key={`${alert.code}-${index}`} className={`rounded-xl border bg-surface-2 p-3 text-sm ${tone}`} data-testid="flow-alert" data-state={alert.state} data-stale={stale || undefined}>
        <p className="flex items-center gap-2 font-semibold"><StateIcon state={alert.state}/>{stale ? c.alertReevaluate : alertStateText(alert.state, c)} · {alert.severity} · <code className="text-xs">{alert.code}</code></p>
        <p className="mt-1 text-current">{alert.message}</p>
        <p className="mt-1 text-current"><span className="font-semibold">{c.alertAction}:</span> {alert.action}</p>
        <p className="mt-1 text-xs text-muted"><span className="font-semibold">{c.alertAffected}:</span> {alert.affected}{alert.source_refs.length ? ` · ${c.alertSource}: ${alert.source_refs.map(source => source.module_id).join(', ')}` : ''}</p>
      </li>;
    })}
  </ul>;
}

function sourceUpdateText(state: 'monitor_not_available' | 'publication_detected' | 'change_reviewed' | 'incorporated', c: Copy): string {
  if (state === 'monitor_not_available') return c.srcMonitorNotAvailable;
  if (state === 'publication_detected') return c.srcDetected;
  if (state === 'change_reviewed') return c.srcReviewed;
  return c.srcIncorporated;
}

function FlowSummary({ flow, c, sources }: { flow: TherapeuticFlow; c: Copy; sources: string[] }) {
  const { recognized } = flow;
  const infusion = flow.infusion;
  return <div className="space-y-2 text-sm">
    <p className="font-semibold" data-testid="flow-completeness" data-completeness={flow.completeness}>{completenessText(flow, c)}</p>
    <p data-testid="flow-recognized">{c.flowRecognized}: {c.flowDrug} <strong>{recognized.drug ?? c.flowNone}</strong> · {c.flowAge} {recognized.age_years ?? '—'}{recognized.age_years !== null ? ` ${c.years}` : ''} · {c.weight} {recognized.weight_kg ?? '—'}</p>
    {recognized.unknown_drug_request && <p role="alert" className="font-semibold text-danger">{c.flowUnknownDrug}</p>}
    {infusion && <div className="space-y-1 rounded-xl border border-border p-3" data-testid="flow-infusion">
      <p className="font-semibold">{c.infusionTitle}</p>
      <p>{c.infusionDose}: <strong>{infusion.dose_mcg_min} mcg/min</strong> · {c.infusionConcentration}: {infusion.concentration_mcg_ml} mcg/mL · {c.infusionRate}: <strong>{infusion.rate_ml_h} mL/h</strong></p>
      <p>{c.infusionPreparation}: {infusion.preparation.amount_mg} mg en {infusion.preparation.final_volume_ml} mL de {infusion.preparation.diluent} · {infusion.preparation.product_reference} · {infusion.preparation.product_verified ? c.prepVerifiedYes : c.prepVerifiedNo} · {infusion.preparation.compatibility_verified ? c.prepCompatYes : c.prepCompatNo}</p>
      <p>{infusion.weight_required ? c.infusionWeightRequired : c.infusionNoWeight} · {infusion.scope}</p>
      {sources.length > 0 && <p className="text-xs text-muted">{c.alertSource}: {sources.join(', ')}</p>}
    </div>}
    {!infusion && recognized.drug === 'isoprenaline' && <p className="font-semibold text-warn" data-testid="flow-infusion-pending">{c.infusionPending}</p>}
    {flow.missing?.length ? <div><p className="font-semibold">{c.flowMissing}</p><ul className="mt-1 list-disc pl-5">{flow.missing.map((item, index) => <li key={`${item.code}-${index}`}>{item.message}</li>)}</ul></div> : null}
    {flow.source_updates?.length ? <div><p className="font-semibold">{c.sourceUpdatesTitle}</p><ul className="mt-1 space-y-1">{flow.source_updates.map((update, index) => <li key={`${update.module_id}-${index}`}>{sourceUpdateText(update.state, c)} · {update.module_id}: {update.message}</li>)}</ul></div> : null}
  </div>;
}

export default function TherapeuticFlowPanel(props: FlowControls) {
  const c = useTherapyCopy();
  const result = props.result;
  return <section aria-labelledby="flow-title" className="space-y-3 rounded-xl border border-border p-3" data-testid="therapy-flow">
    <h3 id="flow-title" className="font-semibold">{c.flowTitle}</h3>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); if (props.canRun && !props.busy) props.onRun(); }}>
      <label className="block min-w-0 flex-1"><span className="label">{c.flowQuery}</span><input className="input" value={props.query} placeholder={c.flowPlaceholder} onChange={event => props.onQuery(event.target.value)}/></label>
      <button type="submit" className="btn-primary" disabled={!props.canRun || props.busy}>{props.busy ? c.preparing : c.flowRun}</button>
    </form>
    <fieldset className="space-y-1 text-sm"><legend className="label">{c.statusTitle}</legend>
      <label className="flex min-h-[44px] items-center gap-3"><input type="radio" name="therapy-diagnosis-status" value="established" checked={props.diagnosisStatus === 'established'} onChange={() => props.onDiagnosisStatus('established')}/>{c.statusEstablished}</label>
      <label className="flex min-h-[44px] items-center gap-3"><input type="radio" name="therapy-diagnosis-status" value="hypothesis" checked={props.diagnosisStatus === 'hypothesis'} onChange={() => props.onDiagnosisStatus('hypothesis')}/>{c.statusHypothesis}</label>
    </fieldset>
    {props.prepVisible && <fieldset className="space-y-2 rounded-xl border border-border p-3 text-sm" data-testid="flow-prep">
      <legend className="label">{c.prepTitle}</legend>
      <p className="text-muted">{c.prepHelp}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label><span className="label">{c.prepAmount}</span><input className="input" inputMode="decimal" lang="en" value={props.prep.amount_mg} onChange={event => props.onPrep({ ...props.prep, amount_mg: event.target.value })}/></label>
        <label><span className="label">{c.prepVolume}</span><input className="input" inputMode="decimal" lang="en" value={props.prep.final_volume_ml} onChange={event => props.onPrep({ ...props.prep, final_volume_ml: event.target.value })}/></label>
        <label><span className="label">{c.prepDiluent}</span><input className="input" value={props.prep.diluent} onChange={event => props.onPrep({ ...props.prep, diluent: event.target.value })}/></label>
        <label><span className="label">{c.prepProduct}</span><input className="input" value={props.prep.product_reference} onChange={event => props.onPrep({ ...props.prep, product_reference: event.target.value })}/></label>
      </div>
      <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={props.prep.product_verified} onChange={event => props.onPrep({ ...props.prep, product_verified: event.target.checked })}/>{c.prepProductVerified}</label>
      <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={props.prep.compatibility_verified} onChange={event => props.onPrep({ ...props.prep, compatibility_verified: event.target.checked })}/>{c.prepCompatibilityVerified}</label>
    </fieldset>}
    {props.stale && <p role="status" className="rounded-xl border border-warn p-3 text-sm font-semibold text-warn">{c.flowStale}</p>}
    {result && <div className="space-y-3" data-testid="flow-result">
      <FlowSummary flow={result.response.flow} c={c} sources={(result.response.plan?.source_refs ?? []).map(source => source.module_id)}/>
      {result.response.blocked && <ul className="space-y-1 text-sm text-danger">{result.response.issues.map((issue, index) => <li key={`${issue.code}-${index}`}>{issue.message}</li>)}</ul>}
      <FlowAlertList alerts={result.response.flow.alerts ?? []} c={c}/>
      {result.response.plan && !result.response.blocked && <div className="space-y-2 rounded-xl border border-border p-3 text-sm">
        {props.currentPlan && <PlanDiff current={props.currentPlan} proposed={result.response.plan} c={c}/>}
        <p>{props.applyReplaces ? c.flowApplyReplaces : c.flowApplyHelp}</p>
        <button type="button" className="btn-primary" disabled={!props.canApply || props.busy} onClick={props.onApply}>{c.flowApply}</button>
      </div>}
    </div>}
  </section>;
}
