import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import copy from './fastCopy.locales.json';
import { FAST_MAX_LENGTH, resolveFast } from '../lib/fastResolver';
import { dictateOnce, localSpeechAvailable, type DictationOutcome } from '../lib/localSpeech';
import { fastFlowRequest } from '../lib/fastDirect';
import { generateTherapeuticFlow } from '../clinical-note/api';
import { FlowAlertList } from '../clinical-note/TherapeuticFlowPanel';
import { useTherapyCopy } from '../clinical-note/therapyCopy';
import { formatCanonicalNumber } from '../lib/format';
import type { TherapeuticFlowResponse } from '../clinical-note/types';

type Copy = typeof copy.es;
const COPY: Record<'es' | 'en' | 'pt' | 'zh', Copy> = copy;

export default function Fast() {
  const { i18n } = useTranslation();
  const c = COPY[i18n.resolvedLanguage as keyof typeof COPY] ?? COPY.en;
  const therapyCopy = useTherapyCopy();
  const [privacyAck, setPrivacyAck] = useState(false);
  const [engineBusy, setEngineBusy] = useState(false);
  const [engineError, setEngineError] = useState(false);
  const [engine, setEngine] = useState<{ query: string; response: TherapeuticFlowResponse } | null>(null);
  const [params, setParams] = useSearchParams();
  const submitted = params.get('q') ?? '';
  const [draft, setDraft] = useState(submitted);
  const resolution = useMemo(() => resolveFast(submitted), [submitted]);
  const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''));
  const items = (keys: string[]) => keys.map(key => c.fields[key as keyof Copy['fields']] ?? key).join(', ');
  const speechAvailable = useMemo(() => localSpeechAvailable(), []);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<keyof Copy['voiceErrors'] | null>(null);
  // Dictated text is never interpreted before the physician confirms numbers, units, decimals and negations.
  const [fromVoice, setFromVoice] = useState(false);
  const [voiceConfirmed, setVoiceConfirmed] = useState(false);
  const stopDictation = useRef<() => void>(() => undefined);
  useEffect(() => () => stopDictation.current(), []);
  const dictate = async () => {
    if (listening) { stopDictation.current(); return; }
    setVoiceError(null);
    const session = dictateOnce(i18n.resolvedLanguage ?? 'es');
    stopDictation.current = session.stop;
    setListening(true);
    const outcome: DictationOutcome = await session.result;
    setListening(false);
    if ('error' in outcome) { setVoiceError(outcome.error); return; }
    setDraft(outcome.transcript.slice(0, FAST_MAX_LENGTH));
    setFromVoice(true);
    setVoiceConfirmed(false);
  };
  const canSubmit = !fromVoice || voiceConfirmed;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setParams(draft.trim() ? { q: draft.trim() } : {}, { replace: true });
    setFromVoice(false);
    setVoiceConfirmed(false);
  };
  const askEngine = async () => {
    const query = submitted;
    setEngineBusy(true); setEngineError(false);
    try {
      const request = fastFlowRequest(query, resolution.ageYears, resolution.weightKg, i18n.resolvedLanguage ?? 'es', privacyAck);
      const response = await generateTherapeuticFlow(request);
      setEngine({ query, response });
    } catch { setEngine(null); setEngineError(true); }
    finally { setEngineBusy(false); }
  };
  const detected: [string, string][] = [];
  if (resolution.drug) detected.push([c.drug, resolution.drug.name]);
  if (resolution.weightKg !== null) detected.push([c.weight, `${resolution.weightKg} kg`]);
  if (resolution.ageYears !== null) detected.push([c.age, String(resolution.ageYears)]);
  return (
    <div className="space-y-5" data-testid="fast-page">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <p className="text-sm text-muted">{c.lead}</p>
      <form onSubmit={onSubmit} className="flex max-w-2xl gap-2" role="search" aria-label={c.title}>
        <label className="flex-1">
          <span className="sr-only">{c.label}</span>
          <input className="input w-full" value={draft} maxLength={FAST_MAX_LENGTH} placeholder={c.placeholder} onChange={e => setDraft(e.target.value)} data-testid="fast-input" />
        </label>
        {speechAvailable && (
          <button type="button" className="btn min-h-[44px] px-4" aria-pressed={listening} onClick={() => void dictate()} data-testid="fast-dictate">
            {listening ? c.dictating : c.dictate}
          </button>
        )}
        <button type="submit" className="btn-primary min-h-[44px] px-4" disabled={!canSubmit}>{c.submit}</button>
      </form>
      {!speechAvailable && <p className="text-xs text-muted" data-testid="fast-voice-unavailable">{c.voiceUnavailable}</p>}
      {voiceError && <p className="text-sm font-semibold" role="alert">{c.voiceErrors[voiceError]}</p>}
      {fromVoice && (
        <div className="max-w-2xl rounded-2xl border border-border p-3 text-sm" data-testid="fast-voice-review">
          <p>{c.voiceReview}</p>
          <label className="mt-2 flex min-h-[44px] items-center gap-2">
            <input type="checkbox" checked={voiceConfirmed} onChange={e => setVoiceConfirmed(e.target.checked)} />
            <span>{c.voiceConfirm}</span>
          </label>
        </div>
      )}
      {!resolution.empty && (
        <div className="space-y-4" data-testid="fast-result" aria-live="polite">
          {submitted.length > FAST_MAX_LENGTH && <p className="text-sm">{fill(c.tooLong, { max: FAST_MAX_LENGTH })}</p>}
          <section aria-labelledby="fast-detected" className="rounded-2xl border border-border bg-surface-2 p-4">
            <h2 id="fast-detected" className="text-sm font-bold uppercase text-muted">{c.detected}</h2>
            {detected.length ? (
              <dl className="mt-2 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                {detected.map(([label, value]) => (<div key={label} className="contents"><dt className="text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>))}
              </dl>
            ) : <p className="mt-2 text-sm">{c.none}</p>}
            {resolution.doseMentioned && <p className="mt-3 text-sm font-semibold" role="note">{c.doseNotApplied}</p>}
            {resolution.negated.length > 0 && <p className="mt-2 text-sm" role="note">{fill(c.negated, { items: items(resolution.negated) })}</p>}
            {resolution.ambiguities.length > 0 && <p className="mt-2 text-sm font-semibold" role="alert">{fill(c.ambiguous, { items: items(resolution.ambiguities) })}</p>}
          </section>
          {resolution.missing.length > 0 && (
            <section aria-labelledby="fast-missing" className="rounded-2xl border border-border p-4">
              <h2 id="fast-missing" className="text-sm font-bold uppercase text-muted">{c.missingTitle}</h2>
              <ul className="mt-2 list-disc pl-5 text-sm">{resolution.missing.map(key => <li key={key}>{c.missing[key]}</li>)}</ul>
            </section>
          )}
          <section aria-labelledby="fast-engine" className="space-y-3 rounded-2xl border border-border p-4" data-testid="fast-engine">
            <h2 id="fast-engine" className="text-sm font-bold uppercase text-muted">{c.engineTitle}</h2>
            <p className="text-sm">{c.engineLead}</p>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={privacyAck} onChange={e => setPrivacyAck(e.target.checked)} data-testid="fast-privacy" /><span>{c.privacyAck}</span></label>
            <button type="button" className="btn-primary min-h-[44px] px-4" disabled={!privacyAck || engineBusy || (fromVoice && !voiceConfirmed)} onClick={() => void askEngine()} data-testid="fast-engine-run">{engineBusy ? c.engineRunning : c.engineRun}</button>
            {engineError && <p className="text-sm font-semibold" role="alert">{c.engineError}</p>}
            {engine && engine.query === submitted && <EngineResult response={engine.response} c={c} therapyCopy={therapyCopy} locale={i18n.resolvedLanguage ?? 'es'} query={submitted} />}
          </section>
          <section aria-labelledby="fast-destinations">
            <h2 id="fast-destinations" className="text-sm font-bold uppercase text-muted">{c.destinations}</h2>
            {resolution.destinations.length > 1 && <p className="mt-1 text-sm">{c.several}</p>}
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {resolution.destinations.map(d => (
                <li key={`${d.kind}:${d.to}`}>
                  <Link to={d.to} className="flex min-h-[56px] flex-col justify-center rounded-2xl border border-border bg-surface-2 p-3 hover:border-primary" data-testid={`fast-dest-${d.kind}`}>
                    <span className="font-semibold">{c.kind[d.kind]}</span>
                    {d.kind !== 'tests' && d.kind !== 'therapy' && <span className="text-xs text-muted" lang="es">{d.label}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <Link to="/" className="inline-block text-sm underline">{c.back}</Link>
    </div>
  );
}

function EngineResult({ response, c, therapyCopy, locale, query }: { response: TherapeuticFlowResponse; c: Copy; therapyCopy: ReturnType<typeof useTherapyCopy>; locale: string; query: string }) {
  const { flow } = response;
  const proposal = flow.infusion_proposal;
  return (
    <div className="space-y-3 text-sm" data-testid="fast-engine-result" aria-live="polite">
      {response.blocked && (
        <div role="alert" className="rounded-xl border border-warn p-3 font-semibold" data-testid="fast-engine-blocked">
          <p>{c.engineBlocked}</p>
          <ul className="mt-1 list-disc pl-5 font-normal">{response.issues.map(issue => <li key={issue.code}><code className="text-xs">{issue.code}</code> {issue.message}</li>)}</ul>
        </div>
      )}
      {proposal && (
        <section className="space-y-2" data-testid="fast-engine-proposal">
          <p className="font-semibold">{c.engineProposal}</p>
          <p>{c.engineDose}: <strong>{formatCanonicalNumber(proposal.dose_mcg_min, locale)} mcg/min</strong> · {c.engineBase}: {formatCanonicalNumber(proposal.base_amount_mg, locale)} mg · {c.engineNoWeight}</p>
          <ul className="grid gap-2 sm:grid-cols-3">{proposal.options.map(option => (
            <li key={option.final_volume_ml} className="rounded-xl border border-border p-2">
              <span className="block font-semibold">{c.engineVolume}: {formatCanonicalNumber(option.final_volume_ml, locale)} mL</span>
              <span className="block text-xs">{c.engineRate}: {formatCanonicalNumber(option.rate_ml_h, locale)} mL/h · {c.engineConcentration}: {formatCanonicalNumber(option.concentration_mcg_ml, locale)} mcg/mL</span>
            </li>))}
          </ul>
          <p>{proposal.ampoule_message}</p>
        </section>
      )}
      {flow.completeness && <p>{c.engineCompleteness}: {c.engineCompletenessValues[flow.completeness]}</p>}
      {(flow.missing?.length ?? 0) > 0 && (<div><p className="font-semibold">{c.engineMissing}</p><ul className="list-disc pl-5">{flow.missing?.map(item => <li key={`${item.code}-${item.field}`}>{item.message}</li>)}</ul></div>)}
      {(flow.alerts?.length ?? 0) > 0 && (<div><p className="font-semibold">{c.engineAlerts}</p><FlowAlertList alerts={flow.alerts ?? []} c={therapyCopy} /></div>)}
      <p className="text-xs text-muted">{c.engineTesting}</p>
      {!response.blocked && <Link to={`/clinical-note?tab=plan&fast=${encodeURIComponent(query)}`} className="inline-block underline" data-testid="fast-engine-continue">{c.engineContinue}</Link>}
    </div>
  );
}
