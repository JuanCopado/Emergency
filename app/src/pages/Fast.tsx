import { useDisplayCountry } from '../lib/displayDecimal';
import SingleDose from './SingleDose';
import { singleDoseDrugs } from './singleDoseDrugs';
import QuickPlan from './QuickPlan';
import {acuteText} from '../i18n/acuteText';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { buildNoteHandoff } from '../lib/fastHandoff';
import { recallFastText, rememberFastText, setCaseHandoff } from '../lib/caseMemory';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import copy from './fastCopy.locales.json';
import { FAST_MAX_LENGTH, resolveFast } from '../lib/fastResolver';
import { pasteLossLines } from '../lib/pasteLossLines';
import { dictateOnce, localSpeechAvailable, type DictationOutcome } from '../lib/localSpeech';
import { fastFlowRequest } from '../lib/fastDirect';
import AcuteMedications from './AcuteMedications';
import ClinicalScores from './ClinicalScores';
import PediatricOutpatient from './PediatricOutpatient';
import Calculator from './Calculator';
import { matchPediatricDrugs, matchScores } from '../lib/fastInline';
import { matchFastFamilies } from '../lib/fastFamilies';
import { detectAnswers } from '../lib/fastAnswers';
import FastScoreAnswer from './FastScoreAnswer';
import { fetchAcuteCatalog, matchAcuteRegimens, type AcuteCatalogRef } from '../lib/fastAcute';
import { generateTherapeuticFlow } from '../clinical-note/api';
import { narrativeNumberMessage, unreadNumberText } from '../clinical-note/narrativeNumberError';
import { DoseConfirmation, FlowAlertList } from '../clinical-note/TherapeuticFlowPanel';
import { doseToConfirm, issueText } from '../clinical-note/therapyPresentation';
import { useTherapyCopy } from '../clinical-note/therapyCopy';
import { drugs } from '../data';
import { displayValue } from '../lib/displayDecimal';
import type { TherapeuticFlowResponse } from '../clinical-note/types';

type Copy = typeof copy.es;
const COPY: Record<'es' | 'en' | 'pt' | 'zh', Copy> = copy;

export default function Fast() {
  useDisplayCountry();
  const { i18n } = useTranslation();
  const acuteLabel=(v:string)=>acuteText(v,i18n.resolvedLanguage);
  const c = COPY[i18n.resolvedLanguage as keyof typeof COPY] ?? COPY.en;
  const therapyCopy = useTherapyCopy();
  const [acuteCatalog, setAcuteCatalog] = useState<AcuteCatalogRef | null>(null);
  useEffect(() => {
    let alive = true;
    // Without the catalogue FAST simply lists no acute regimens; nothing is inferred locally.
    fetchAcuteCatalog().then(value => { if (alive) setAcuteCatalog(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  const [openRegimen, setOpenRegimen] = useState<string | null>(null);
  const [openInline, setOpenInline] = useState<string | null>(null);
  const [doseConfirmed, setDoseConfirmed] = useState(false);
  const [privacyAck, setPrivacyAck] = useState(false);
  const [engineBusy, setEngineBusy] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [engine, setEngine] = useState<{ query: string; weight: string | null; age: boolean; dose: number | null; language: string | undefined; response: TherapeuticFlowResponse } | null>(null);
  // The text written or dictated stays in memory: it is never put in the address bar (browser history).
  const [params, setParams] = useSearchParams();
  const [submitted, setSubmitted] = useState(() => recallFastText());
  const [draft, setDraft] = useState(submitted);
  useEffect(() => { if (params.size > 0) setParams({}, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A weight read from the text is only offered: no calculation, engine request or note receives it until it is confirmed here.
  const [weight, setWeight] = useState<string | null>(null);
  // The same for the age, and for the isoprenaline dose the engine read: each waits for its own confirmation.
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [engineDose, setEngineDose] = useState<number | null>(null);
  const withdraw = () => { setWeight(null); setAgeConfirmed(false); setEngineDose(null); setDoseConfirmed(false); };
  // A confirmation is withdrawn by a change of language, and going back does not revive it.
  const [weightLanguage, setWeightLanguage] = useState(i18n.resolvedLanguage);
  if (weightLanguage !== i18n.resolvedLanguage) { setWeightLanguage(i18n.resolvedLanguage); withdraw(); }
  const resolution = useMemo(() => resolveFast(submitted, weight, ageConfirmed), [submitted, weight, ageConfirmed]);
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
  // A confirmation belongs to the text it was given for: any edit withdraws it and every result that used it.
  const edit = (text: string) => { setDraft(text); withdraw(); };
  const canSubmit = !fromVoice || voiceConfirmed;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setOpenRegimen(null);
    setOpenInline(null);
    withdraw();
    const text = draft.trim();
    rememberFastText(text);
    setSubmitted(text);
    setFromVoice(false);
    setVoiceConfirmed(false);
  };
  const acuteMatches = useMemo(() => (acuteCatalog ? matchAcuteRegimens(submitted, acuteCatalog.regimens,i18n.resolvedLanguage??'en') : []), [acuteCatalog, submitted,i18n.resolvedLanguage]);
  const language=i18n.resolvedLanguage??'en';
  const drugLabel=resolution.drug?i18n.t('drugNames.'+resolution.drug.id,{defaultValue:resolution.drug.name}):'';
  const inlineItems = useMemo(() => {
    const items: { key: string; kind: 'kindScore' | 'kindPediatric' | 'kindCalculator'; name: string }[] = [];
    if (resolution.drug) items.push({ key: `calc:${resolution.drug.id}`, kind: 'kindCalculator', name: drugLabel });
    for (const score of matchScores(submitted)) items.push({ key: `score:${score.id}`, kind: 'kindScore', name: score.name });
    for (const drug of matchPediatricDrugs(submitted)) items.push({ key: `ped:${drug.id}`, kind: 'kindPediatric', name: drug.name });
    return items;
  }, [resolution.drug, submitted,drugLabel]);
  const families = useMemo(() => matchFastFamilies(submitted), [submitted]);
  const answers = useMemo(() => detectAnswers(submitted), [submitted]);
  const askEngine = async (dose = engineDose) => {
    const query = submitted;
    setEngineBusy(true); setEngineError(null);
    try {
      const request = fastFlowRequest(query, resolution.ageConfirmed ? resolution.ageYears : null, resolution.weightKg, i18n.resolvedLanguage ?? 'es', privacyAck, dose);
      const response = await generateTherapeuticFlow(request);
      setEngine({ query, weight, age: ageConfirmed, dose, language: i18n.resolvedLanguage, response });
    } catch (error) { setEngine(null); setEngineError(narrativeNumberMessage(error, i18n.resolvedLanguage) ?? c.engineError); }
    finally { setEngineBusy(false); }
  };
  const drugEntry = resolution.drug ? drugs.find(d => d.id === resolution.drug?.id) : undefined;
  const doseUsable = Boolean(resolution.dose && drugEntry && resolution.dose.unit === drugEntry.doseUnit && !resolution.ambiguities.includes('dose'));
  // Recognised data that may pre-fill the numeric inputs of the opened screen; ambiguous or negated data never does.
  const prefill = useMemo(() => {
    const weight = resolution.weightKg !== null && !resolution.ambiguities.includes('weight') && !resolution.negated.includes('weight') ? String(resolution.weightKg) : null;
    const ageBlocked = !resolution.ageConfirmed;
    const years = !ageBlocked && resolution.ageYears !== null ? resolution.ageYears : null;
    // Months only when written as months: "8 años" spans 96 to 107 months and a band edge must not be decided by a guess.
    const months = !ageBlocked ? resolution.ageMonths : null;
    return {
      pediatric: { ...(weight ? { actual_weight_kg: weight } : {}), ...(months !== null ? { age_months: String(months) } : {}) },
      acute: { ...(weight ? { weight_kg: weight } : {}), ...(years !== null ? { age_years: String(years) } : {}), ...(months !== null ? { age_months: String(months) } : {}) },
    };
  }, [resolution]);
  const showSingle=import.meta.env.DEV && draft.trim()===submitted && !fromVoice &&
    resolution.drug && singleDoseDrugs.includes(resolution.drug.id) &&
    !resolution.ambiguities.length && !resolution.negated.length &&
    (resolution.ageYears===null||resolution.ageYears>=18) &&
    (resolution.ageMonths===null||resolution.ageMonths>=216) &&
    !/niñ|pedi[aá]|beb[eé]|lactante|crianç|enfant|infant|child|neonat|adolesc/i.test(submitted);
  const detected: [string, string][] = [];
  if (resolution.drug) detected.push([c.drug, drugLabel]);
  if (resolution.weightKg !== null) detected.push([c.weight, `${resolution.weightKg} kg`]);
  const ageRead = resolution.ambiguities.includes('age') || resolution.negated.includes('age') ? null : resolution.ageMonths !== null ? { value: resolution.ageMonths, label: c.ageConfirmMonths } : resolution.ageYears !== null ? { value: resolution.ageYears, label: c.ageConfirmYears } : null;
  if (resolution.ageConfirmed && resolution.ageYears !== null) detected.push([c.age, String(resolution.ageYears)]);
  return (
    <div className="space-y-5" data-testid="fast-page">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <p className="text-sm text-muted">{import.meta.env.DEV && language==='es'?'Escribe el fármaco o la consulta. Para los fármacos disponibles puedes comprobar una dosis única IV prescrita o abrir la calculadora de perfusiones.':import.meta.env.DEV && language==='pt'?'Escreve o medicamento ou a questão. Quando disponível, verifica uma dose única IV prescrita ou abre a calculadora de perfusões.':c.lead}</p>
      <form onSubmit={onSubmit} className="flex max-w-2xl gap-2" role="search" aria-label={c.title}>
        <label className="flex-1">
          <span className="sr-only">{c.label}</span>
          <input className="input w-full" value={draft} maxLength={FAST_MAX_LENGTH} placeholder={c.placeholder} onChange={e => edit(e.target.value)} onPaste={e => pasteLossLines(e, edit)} data-testid="fast-input" />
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
          {showSingle && resolution.drug && <SingleDose key={'single:'+submitted+':'+weight} id={resolution.drug.id} name={drugLabel} lang={language} initialWeight={prefill.acute.weight_kg??''}/>}
          {import.meta.env.DEV && draft.trim()===submitted && !fromVoice && <QuickPlan key={submitted} text={submitted} lang={i18n.resolvedLanguage??'es'} weight={weight}/>}
          <section aria-labelledby="fast-detected" className="rounded-2xl border border-border bg-surface-2 p-4">
            <h2 id="fast-detected" className="text-sm font-bold uppercase text-muted">{c.detected}</h2>
            {detected.length ? (
              <dl className="mt-2 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                {detected.map(([label, value]) => (<div key={label} className="contents"><dt className="text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>))}
              </dl>
            ) : <p className="mt-2 text-sm">{c.none}</p>}
            {resolution.doseMentioned && !doseUsable && <p className="mt-3 text-sm font-semibold" role="note">{c.doseNotApplied}</p>}
            {resolution.dose && resolution.drug && (doseUsable ? (
              <div className="mt-3 rounded-xl border border-border p-3 text-sm" data-testid="fast-dose">
                <p className="font-semibold">{fill(c.doseCandidate, { value: resolution.dose.value, unit: resolution.dose.unit })}</p>
                <p role="note">{c.doseNotApplied}</p>
                <label className="mt-2 flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={doseConfirmed} onChange={e => setDoseConfirmed(e.target.checked)} data-testid="fast-dose-confirm" /><span>{fill(c.doseConfirm, { value: resolution.dose.value, unit: resolution.dose.unit })}<span className="block text-xs text-muted" data-testid="fast-dose-quote">«{resolution.doseQuote}»</span></span></label>
              </div>
            ) : <p className="mt-3 text-sm font-semibold" role="note" data-testid="fast-dose-mismatch">{fill(c.doseUnitMismatch, { unit: resolution.dose.unit, expected: drugEntry?.doseUnit ?? '' })}</p>)}
            {resolution.weightOptions.length > 0 && (
              <div className="mt-3 rounded-xl border border-border p-3 text-sm" data-testid="fast-weight">
                <p role="note">{c.weightNotApplied}</p>
                {resolution.weightOptions.map(value => (
                  <label key={value} className="mt-2 flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={weight === value} onChange={e => setWeight(e.target.checked ? value : null)} data-testid={`fast-weight-confirm-${value}`} /><span>{fill(c.weightConfirm, { value })}<span className="block text-xs text-muted" data-testid={`fast-weight-quote-${value}`}>«{resolution.weightQuotes[value]}»</span></span></label>
                ))}
              </div>
            )}
            {ageRead && (
              <div className="mt-3 rounded-xl border border-border p-3 text-sm" data-testid="fast-age">
                <p role="note">{c.ageNotApplied}</p>
                <label className="mt-2 flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={ageConfirmed} onChange={e => setAgeConfirmed(e.target.checked)} data-testid="fast-age-confirm" /><span>{fill(ageRead.label, { value: ageRead.value })}<span className="block text-xs text-muted" data-testid="fast-age-quote">«{resolution.ageQuote}»</span></span></label>
              </div>
            )}
            {resolution.doseRewrite && <p className="mt-3 text-sm font-semibold" role="alert" data-testid="fast-dose-rewrite">{therapyCopy.flowDoseRewrite}</p>}
            {resolution.weightUnread && <p className="mt-3 text-sm font-semibold" role="alert" data-testid="fast-weight-rewrite">{unreadNumberText(i18n.resolvedLanguage)}</p>}
            {resolution.doseUnread && !resolution.weightUnread && <p className="mt-3 text-sm font-semibold" role="alert" data-testid="fast-dose-unread">{unreadNumberText(i18n.resolvedLanguage)}</p>}
            {resolution.weightOutOfRange && <p className="mt-3 text-sm font-semibold" role="note" data-testid="fast-weight-range">{c.weightOutOfRange}</p>}
            {resolution.allergyMentions.length > 0 && <p className="mt-2 text-sm font-semibold" role="alert" data-testid="fast-allergy-mention">{fill(c.allergyMention, { items: resolution.allergyMentions.join(', ') })}</p>}
            {resolution.negated.length > 0 && <p className="mt-2 text-sm" role="note">{fill(c.negated, { items: items(resolution.negated) })}</p>}
            {resolution.ambiguities.length > 0 && <p className="mt-2 text-sm font-semibold" role="alert">{fill(c.ambiguous, { items: items(resolution.ambiguities) })}</p>}
          </section>
          {answers.map(ref => <FastScoreAnswer key={`${ref.kind}:${ref.id}:${submitted}`} source={ref.kind} scoreId={ref.id} text={submitted} weight={weight} age={resolution.ageConfirmed && resolution.ageYears !== null ? String(resolution.ageYears) : null} />)}
          {resolution.missing.length > 0 && (
            <section aria-labelledby="fast-missing" className="rounded-2xl border border-border p-4">
              <h2 id="fast-missing" className="text-sm font-bold uppercase text-muted">{c.missingTitle}</h2>
              <ul className="mt-2 list-disc ps-5 text-sm">{resolution.missing.map(key => <li key={key}>{c.missing[key]}</li>)}</ul>
            </section>
          )}
          {acuteMatches.length > 0 && (
            <section aria-labelledby="fast-acute" className="space-y-2 rounded-2xl border border-border p-4" data-testid="fast-acute">
              <h2 id="fast-acute" className="text-sm font-bold uppercase text-muted">{c.acuteTitle}</h2>
              <p className="text-sm">{c.acuteLead}</p>
              {Object.keys(prefill.acute).length > 0 && <p className="text-sm" data-testid="fast-acute-prefill-note">{c.prefillNote}</p>}
              <ul className="grid gap-2 sm:grid-cols-2">{acuteMatches.map(regimen => (
                <li key={regimen.id} className="space-y-2">
                  <div className="flex min-h-[56px] flex-col justify-center rounded-2xl border border-border bg-surface-2 p-3">
                    <span className="font-semibold" lang={i18n.resolvedLanguage}>{acuteLabel(regimen.label)}</span>
                    <span className="text-xs text-muted" lang={i18n.resolvedLanguage}>{[regimen.drug, regimen.route].map(x=>x&&acuteLabel(x)).filter(Boolean).join(' · ')}</span>
                    <span className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className="btn-ghost min-h-[44px]" aria-expanded={openRegimen === regimen.id} onClick={() => setOpenRegimen(openRegimen === regimen.id ? null : regimen.id)} data-testid={`fast-acute-${regimen.id}`}>{openRegimen === regimen.id ? c.acuteClose : c.acuteInline}</button>
                      <Link to={`/acute-medications?regimen=${encodeURIComponent(regimen.id)}`} className="btn-ghost min-h-[44px]">{c.acuteOpen}</Link>
                    </span>
                  </div>
                </li>))}
              </ul>
              {openRegimen && <div data-testid="fast-acute-inline"><AcuteMedications key={`${openRegimen}:${weight}:${ageConfirmed}`} initialRegimen={openRegimen} initialValues={prefill.acute} embedded /></div>}
            </section>
          )}
          {inlineItems.length > 0 && (
            <section aria-labelledby="fast-inline" className="space-y-2 rounded-2xl border border-border p-4" data-testid="fast-inline">
              <h2 id="fast-inline" className="text-sm font-bold uppercase text-muted">{c.inlineTitle}</h2>
              <p className="text-sm">{c.inlineLead}</p>
              {Object.keys(prefill.pediatric).length > 0 && <p className="text-sm" data-testid="fast-prefill-note">{c.prefillNote}</p>}
              <ul className="grid gap-2 sm:grid-cols-2">{inlineItems.map(item => (
                <li key={item.key} className="rounded-2xl border border-border bg-surface-2 p-3">
                  <span className="block font-semibold" lang={language}>{item.name}</span>
                  <span className="block text-xs text-muted">{c[item.kind]}</span>
                  <button type="button" className="btn-ghost mt-2 min-h-[44px]" aria-expanded={openInline === item.key} onClick={() => setOpenInline(openInline === item.key ? null : item.key)} data-testid={`fast-inline-${item.key}`}>{openInline === item.key ? c.acuteClose : c.acuteInline}</button>
                </li>))}
              </ul>
              {openInline && (
                <div data-testid="fast-inline-open">
                  {openInline.startsWith('score:') && <ClinicalScores key={openInline} scoreId={openInline.slice(6)} embedded />}
                  {openInline.startsWith('ped:') && <PediatricOutpatient key={`${openInline}:${weight}:${ageConfirmed}`} drugId={openInline.slice(4)} initialPatient={prefill.pediatric} embedded />}
                  {openInline.startsWith('calc:') && <Calculator key={`${openInline}:${doseConfirmed && doseUsable}:${weight}`} initial={{ drug: openInline.slice(5), ...(resolution.weightKg !== null && !resolution.ambiguities.includes('weight') ? { weight: String(resolution.weightKg) } : {}), ...(doseConfirmed && doseUsable && resolution.dose ? { dose: String(resolution.dose.value) } : {}) }} embedded />}
                </div>
              )}
            </section>
          )}
          {families.length > 0 && (
            <section aria-labelledby="fast-families" className="space-y-2 rounded-2xl border border-border p-4" data-testid="fast-families">
              <h2 id="fast-families" className="text-sm font-bold uppercase text-muted">{c.familyTitle}</h2>
              <ul className="space-y-2 text-sm">{families.map(family => (
                <li key={family.id} data-testid={`fast-family-${family.id}`} data-status={family.status} className={`rounded-xl border p-3 ${family.status === 'blocked_draft' ? 'border-warn' : 'border-border'}`}>
                  <p className="font-semibold" lang="es">{family.name}</p>
                  <p role={family.status === 'blocked_draft' ? 'alert' : undefined}>{family.status === 'blocked_draft' ? c.familyBlocked : c.familyReference}</p>
                  {family.module && <p className="text-xs text-muted">{c.familyModule}: <code>{family.module}</code></p>}
                </li>))}
              </ul>
            </section>
          )}
          <section aria-labelledby="fast-engine" className="space-y-3 rounded-2xl border border-border p-4" data-testid="fast-engine">
            <h2 id="fast-engine" className="text-sm font-bold uppercase text-muted">{c.engineTitle}</h2>
            <p className="text-sm">{c.engineLead}</p>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={privacyAck} onChange={e => setPrivacyAck(e.target.checked)} data-testid="fast-privacy" /><span>{c.privacyAck}</span></label>
            <button type="button" className="btn-primary min-h-[44px] px-4" disabled={!privacyAck || engineBusy || (fromVoice && !voiceConfirmed)} onClick={() => void askEngine()} data-testid="fast-engine-run">{engineBusy ? c.engineRunning : c.engineRun}</button>
            {engineError && <p className="text-sm font-semibold" role="alert">{engineError}</p>}
            {engine && engine.query === submitted && engine.weight === weight && engine.age === ageConfirmed && engine.dose === engineDose && (weight === null && !ageConfirmed && engineDose === null || engine.language === i18n.resolvedLanguage) && <EngineResult response={engine.response} c={c} therapyCopy={therapyCopy} locale={i18n.resolvedLanguage ?? 'es'} query={submitted} weight={weight} age={ageConfirmed} busy={engineBusy} onDose={dose => { setEngineDose(dose); void askEngine(dose); }} />}
          </section>
          <section aria-labelledby="fast-destinations">
            <h2 id="fast-destinations" className="text-sm font-bold uppercase text-muted">{c.destinations}</h2>
            {resolution.destinations.length > 1 && <p className="mt-1 text-sm">{c.several}</p>}
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {resolution.destinations.map(d => (
                <li key={`${d.kind}:${d.to}`}>
                  <Link to={d.to} onClick={() => setCaseHandoff(d.handoff)} className="flex min-h-[56px] flex-col justify-center rounded-2xl border border-border bg-surface-2 p-3 hover:border-primary" data-testid={`fast-dest-${d.kind}`}>
                    <span className="font-semibold">{c.kind[d.kind]}</span>
                    {d.kind !== 'tests' && d.kind !== 'therapy' && <span className="text-xs text-muted" lang={language}>{(d.kind==='drug'||d.kind==='infusion')&&drugLabel?drugLabel:d.label}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <Link to="/" className="inline-flex min-h-[44px] items-center text-sm underline">{c.back}</Link>
    </div>
  );
}

function EngineResult({ response, c, therapyCopy, locale, query, weight, age, busy, onDose }: { response: TherapeuticFlowResponse; c: Copy; therapyCopy: ReturnType<typeof useTherapyCopy>; locale: string; query: string; weight: string | null; age: boolean; busy: boolean; onDose: (dose: number) => void }) {
  const { flow } = response;
  const proposal = flow.infusion_proposal;
  const dose = doseToConfirm(response);
  return (
    <div className="space-y-3 text-sm" data-testid="fast-engine-result" aria-live="polite">
      {response.blocked && (
        <div role="alert" className="rounded-xl border border-warn p-3 font-semibold" data-testid="fast-engine-blocked">
          <p>{c.engineBlocked}</p>
          <ul className="mt-1 list-disc ps-5 font-normal">{response.issues.map(issue => <li key={issue.code}><code className="text-xs">{issue.code}</code> {issueText(issue, therapyCopy, locale)}</li>)}</ul>
        </div>
      )}
      {dose !== null && <DoseConfirmation dose={dose} query={query} c={therapyCopy} locale={locale} disabled={busy} onConfirm={onDose} />}
      {proposal && (
        <section className="space-y-2" data-testid="fast-engine-proposal">
          <p className="font-semibold">{c.engineProposal}</p>
          <p>{c.engineDose}: <strong>{displayValue(proposal.dose_mcg_min, locale)} mcg/min</strong> · {c.engineBase}: {displayValue(proposal.base_amount_mg, locale)} mg · {c.engineNoWeight}</p>
          <ul className="grid gap-2 sm:grid-cols-3">{proposal.options.map(option => (
            <li key={option.final_volume_ml} className="rounded-xl border border-border p-2">
              <span className="block font-semibold">{c.engineVolume}: {displayValue(option.final_volume_ml, locale)} mL</span>
              <span className="block text-xs">{c.engineRate}: {displayValue(option.rate_ml_h, locale)} mL/h · {c.engineConcentration}: {displayValue(option.concentration_mcg_ml, locale)} mcg/mL</span>
            </li>))}
          </ul>
          <p>{proposal.ampoule_message}</p>
        </section>
      )}
      {flow.completeness && <p>{c.engineCompleteness}: {c.engineCompletenessValues[flow.completeness]}</p>}
      {(flow.missing?.length ?? 0) > 0 && (<div><p className="font-semibold">{c.engineMissing}</p><ul className="list-disc ps-5">{flow.missing?.map(item => <li key={`${item.code}-${item.field}`}>{item.message}</li>)}</ul></div>)}
      {(flow.alerts?.length ?? 0) > 0 && (<div><p className="font-semibold">{c.engineAlerts}</p><FlowAlertList alerts={flow.alerts ?? []} c={therapyCopy} /></div>)}
      <p className="text-xs text-muted">{c.engineTesting}</p>
      {!response.blocked && <Link to="/clinical-note?tab=plan" onClick={() => { const read = resolveFast(query, weight, age); setCaseHandoff(buildNoteHandoff(query, { ageYears: read.ageConfirmed ? read.ageYears : null, ageMonths: read.ageConfirmed ? read.ageMonths : null, weightKg: read.weightKg, allergens: read.allergyMentions, ambiguities: read.ambiguities, negated: read.negated })); }} className="inline-flex min-h-[44px] items-center underline" data-testid="fast-engine-continue">{c.engineContinue}</Link>}
      {response.blocked && <Link to="/clinical-note?tab=plan" onClick={() => { const read = resolveFast(query, weight, age); setCaseHandoff(buildNoteHandoff(query, { ageYears: read.ageConfirmed ? read.ageYears : null, ageMonths: read.ageConfirmed ? read.ageMonths : null, weightKg: read.weightKg, allergens: read.allergyMentions, ambiguities: read.ambiguities, negated: read.negated })); }} className="inline-flex min-h-[44px] items-center underline" data-testid="fast-engine-open-note">{c.engineOpenNote}</Link>}
    </div>
  );
}
