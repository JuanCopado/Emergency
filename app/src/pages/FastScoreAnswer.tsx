import { useDisplayCountry } from '../lib/displayDecimal';
import {NumericProvenance} from '../components/NumericProvenance';
import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import { decimalBoundary, numericText, numericTransport, type NumericEntry } from '../lib/clinicalNumber';
import { useNumericEntries } from '../lib/useNumericEntries';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import copy from './fastScoreAnswer.locales.json';
import ClinicalValue from '../components/ClinicalValue';
import { NihssAssessmentField, NihssAssessmentIntro } from './NihssAssessment';
import { nihssHelpFor } from './nihss-assessment';
import { news2SpO2ScaleLabel, visibleScoreOptions } from './score-choice-presentation';
import { scoreLabel } from './scoreLanguage';
import { calculateScore, fetchScoreCatalog, scoreInputs, type AnswerSource, type ScoreCalculation, type ScoreCatalog } from '../lib/clinicalScoresApi';
import { extractAnswer } from '../lib/fastAnswers';
import { forgetCalculation, recallCalculations, rememberCalculation } from '../lib/caseMemory';
import { displayValue } from '../lib/displayDecimal';
import { currentContext } from '../context/clinical-context';
import { Link } from 'react-router-dom';

type Copy = typeof copy.es;
const COPY: Record<'es' | 'en' | 'pt' | 'zh', Copy> = copy;
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''));

/** Patient data the text never fills: only the value confirmed in FAST or typed here. */
const CONFIRMED = ['weight_kg', 'age'] as const;
const isConfirmed = (key: string): key is typeof CONFIRMED[number] => (CONFIRMED as readonly string[]).includes(key);
const catalogs: Partial<Record<AnswerSource, Promise<ScoreCatalog>>> = {};
const loadCatalog = (source: AnswerSource) => (catalogs[source] ??= fetchScoreCatalog(source).catch(error => { delete catalogs[source]; throw error; }));

/**
 * Direct answer for a score named or described in FAST. Values read from the text are only proposals: each one is
 * shown with its unit, can be edited, and the canonical engine is asked only when every required value is valid.
 * Body weight and age are stricter: the text never fills them; `weight` and `age` are the ones the physician confirmed in FAST.
 */
export default function FastScoreAnswer({ scoreId, text, source = 'score', weight = null, age = null }: { scoreId: string; text: string; source?: AnswerSource; weight?: string | null; age?: string | null }) {
  useDisplayCountry();
  const { i18n } = useTranslation();
  const inputContext=useMemo(()=>({text,id:crypto.randomUUID()}),[text]);
  const {entry:numericEntry,remember:rememberNumeric} = useNumericEntries(`fast-score:${source}:${scoreId}:${inputContext.id}`);
  const copyLang = i18n.resolvedLanguage as keyof typeof COPY;
  const c = COPY[copyLang] ?? COPY.en;
  const prefix = useId();
  const extraction = useMemo(() => {
    const read = extractAnswer({ kind: source, id: scoreId }, text);
    return { ...read, values: Object.fromEntries(Object.entries(read.values).filter(([key]) => !isConfirmed(key))) };
  }, [source, scoreId, text]);
  const [catalog, setCatalog] = useState<ScoreCatalog | null>(null);
  const [loadError, setLoadError] = useState('');
  const [entered, setValues] = useState<Record<string, string>>(extraction.values);
  const given = useMemo(() => ({ weight_kg: weight, age }), [weight, age]);
  // A value confirmed later than one typed here replaces it; withdrawing it never touches a typed one.
  const [offered, setOffered] = useState(given);
  if (offered !== given) {
    setOffered(given);
    const renewed = CONFIRMED.filter(key => given[key] !== null && given[key] !== offered[key]) as string[];
    if (renewed.length) setValues(current => Object.fromEntries(Object.entries(current).filter(([key]) => !renewed.includes(key))));
  }
  const values = useMemo(() => {
    const next = { ...entered };
    for (const key of CONFIRMED) { const value = given[key]; if (value !== null && next[key] === undefined) next[key] = value; }
    return next;
  }, [entered, given]);
  const [fromText, setFromText] = useState<Set<string>>(new Set(Object.keys(extraction.values)));
  const [answer, setAnswer] = useState<{ checked: ReturnType<typeof scoreInputs>; response: ScoreCalculation } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const serial = useRef(0);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let alive = true;
    loadCatalog(source).then(value => { if (alive) setCatalog(value); }).catch(e => { if (alive) setLoadError(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, [source]);

  const score = catalog?.scores.find(s => s.id === scoreId);
  const checked = useMemo(() => (score ? scoreInputs(score.fields, values,numericEntry) : null), [score, values,numericEntry]);
  // The result of other values is never shown nor offered to the note while the new one is calculated.
  const result = answer !== null && answer.checked === checked ? answer.response : null;
  const ready = checked !== null && checked.missing.length === 0 && checked.invalid.length === 0;

  useEffect(() => {
    if (!catalog || !score || !checked || !ready) { setAnswer(null); setBusy(false); return; }
    const version = ++serial.current;
    const controller = new AbortController();
    setBusy(true); setError('');
    const timer = window.setTimeout(() => {
      calculateScore(score.id, catalog.revision, Object.fromEntries(Object.entries(checked.inputs).map(([key,value])=>{const field=score.fields.find(f=>f.key===key);const entry=numericEntry(key,values[key]??'',field?.unit??'');const transported=field?.type==='number'?numericTransport(entry,{unit:field.unit??'',integer:field.integer,...(field.minimum!=null?{minimum:decimalBoundary(field.minimum)}:{}),...(field.maximum!=null?{maximum:decimalBoundary(field.maximum)}:{})}):value;if(transported===null)throw new Error('Invalid numeric transport');return [key,transported];})), controller.signal, source).then(response => {
        if (version !== serial.current) return;
        if (response.score_id !== score.id || response.revision !== catalog.revision) throw new Error('wrong result');
        setAnswer({ checked, response }); setBusy(false);
      }).catch(e => { if (version === serial.current && !controller.signal.aborted) { setAnswer(null); setBusy(false); setError(e instanceof Error ? e.message : String(e)); } });
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [catalog, score, checked, ready, source,numericEntry,values]);

  useEffect(() => { if (result) resultRef.current?.focus(); }, [result]);
  const [, bump] = useState(0);
  const byKey = ([x]: [string, unknown], [y]: [string, unknown]) => (x < y ? -1 : x > y ? 1 : 0);
  const sameInputs = (a: Record<string, unknown>, b: Record<string, unknown>) => JSON.stringify(Object.entries(a).sort(byKey)) === JSON.stringify(Object.entries(b).sort(byKey));
  const stored = recallCalculations().find(item => item.source === source && item.id === scoreId);
  const carried = Boolean(stored && checked && sameInputs(stored.inputs, checked.inputs));
  // A carried calculation that no longer matches the values on screen is dropped, never sent on.
  const invalidStored=Boolean(stored&&checked&&ready&&!sameInputs(stored.inputs,checked.inputs));
  // The same for one calculated with a confirmed weight or age that is no longer confirmed.
  const calculatedWith = useRef(given);
  useEffect(() => {
    const before = calculatedWith.current;
    calculatedWith.current = given;
    const inputs = recallCalculations().find(item => item.source === source && item.id === scoreId)?.inputs;
    if (!CONFIRMED.some(key => before[key] !== null && before[key] !== given[key] && inputs?.[key] === Number(before[key]))) return;
    forgetCalculation(source, scoreId); bump(n => n + 1);
  }, [given, source, scoreId]);
  useEffect(() => { if (invalidStored) { forgetCalculation(source, scoreId); bump(n => n + 1); } },[invalidStored,source,scoreId]);

  if (loadError) return <section className="card p-4" data-testid={`fast-score-answer-${scoreId}`}><p role="alert">{fill(c.error, { message: loadError })}</p></section>;
  if (!score || !checked) return <section className="card p-4" data-testid={`fast-score-answer-${scoreId}`}><p>{c.calculating}</p></section>;

  const label = (key: string, fallback: string) => (c.fields as Record<string, string>)[key] ?? fallback;
  const optionLabel = (key: string, value: unknown, fallback: string) => {
    if (typeof value === 'boolean') return value ? c.yes : c.no;
    if (key === 'consciousness') return (c.cons as Record<string, string>)[String(value)] ?? fallback;
    const known = (c.opts as Record<string, string>)[String(value)];
    if (known) return known;
    if (score.id === 'glasgow-coma' && (copyLang === 'es' || copyLang === 'pt')) return scoreLabel(fallback, copyLang);
    return fallback;
  };
  const edit = (key: string, next: NumericEntry) => {
    const value=numericText(next);
    // The control repeats its content when the language changes: that is not a value typed by the physician.
    if (isConfirmed(key) && entered[key] === undefined && value === (given[key] ?? '')) return;
    rememberNumeric(key,next);
    forgetCalculation(source, scoreId);
    setValues(current => ({ ...current, [key]: value }));
    setFromText(current => { const next = new Set(current); next.delete(key); return next; });
  };
  const ambiguities = extraction.ambiguities.filter(item => !isConfirmed(item.field) || values[item.field] === undefined);
  const blocked = new Set(ambiguities.map(a => a.field));
  const total = result?.result.total;
  const formulaValue = typeof result?.result.value === 'number' ? result.result.value : null;
  const formulaUnit = typeof result?.result.unit === 'string' ? result.result.unit : '';
  const context = currentContext(i18n.resolvedLanguage ?? 'es', result?.result);
  const regionNames = new Intl.DisplayNames([i18n.resolvedLanguage ?? 'en'], { type: 'region' });
  const officialUrl = result?.result.status === 'official_external_calculator_required' && typeof result.result.official_calculator === 'string' && /^https:\/\//.test(result.result.official_calculator) ? result.result.official_calculator : null;
  const intermediate = typeof result?.result.intermediate === 'string' ? result.result.intermediate : null;

  return (
    <section className="card p-4 space-y-3" data-testid={`fast-score-answer-${scoreId}`} aria-label={`${c.title}: ${score.name}`}>
      <h2 className="text-lg font-bold">{c.title}: {score.name}</h2>
      {ambiguities.map(item => (
        <p key={`${item.field}:${item.reason}`} role="note" className="text-sm text-warn" data-testid={`fast-score-ambiguity-${item.reason}`}>
          {fill((c.amb as Record<string, string>)[item.reason] ?? item.reason, { field: label(item.field, item.field) })}
        </p>
      ))}
      {score.id === 'nihss' && <NihssAssessmentIntro />}
      <div className="grid gap-3 sm:grid-cols-2">
        {score.fields.map(field => {
          const id = `${prefix}-${field.key}`;
          const unit = field.unit ? ` (${field.unit})` : '';
          const note = fromText.has(field.key) || isConfirmed(field.key) && given[field.key] !== null && entered[field.key] === undefined ? ` · ${c.fromText}` : '';
          const help = field.type === 'choice' ? nihssHelpFor(score.id, field.key) : undefined;
          if (help) {
            const title = label(field.key, field.label);
            return <NihssAssessmentField key={field.key} field={field} help={help} label={title + unit + note}
              labelLanguage={Object.hasOwn(c.fields, field.key) ? (c === COPY.en ? 'en' : copyLang) : 'es'}
              unrecorded={c.choose} value={values[field.key] ?? ''} onChange={value=>edit(field.key, value)}
              invalid={blocked.has(field.key) && !values[field.key]} testId={`fast-score-field-${field.key}`}/>;
          }
          return (
            <div key={field.key} className="space-y-1">
              <label htmlFor={id} className="block text-sm font-semibold">{label(field.key, field.label)}{unit}{note}</label>
              {field.type === 'choice' ? (
                <select id={id} data-testid={`fast-score-field-${field.key}`} className="input w-full" value={values[field.key] ?? ''} onChange={e => edit(field.key, e.target.value)} aria-invalid={blocked.has(field.key) && !values[field.key]}>
                  <option value="">{c.choose}</option>
                  {visibleScoreOptions(field.options).map(option => {
                    const explanation = news2SpO2ScaleLabel(score.id, field.key, option.value);
                    return <option key={JSON.stringify(option.value)} value={JSON.stringify(option.value)} lang={explanation ? 'es' : undefined}>
                      {explanation ?? optionLabel(field.key, option.value, option.label)}
                    </option>;
                  })}
                </select>
              ) : (
                <ClinicalNumericInput aria-label={label(field.key,field.label)} id={id} data-testid={`fast-score-field-${field.key}`} className="input w-full" contract={{unit:field.unit??'',integer:field.integer,...(field.minimum!=null?{minimum:decimalBoundary(field.minimum)}:{}),...(field.maximum!=null?{maximum:decimalBoundary(field.maximum)}:{})}} scope={`fast-score:${source}:${scoreId}:${field.key}:${inputContext.id}`} value={numericEntry(field.key,values[field.key]??'',field.unit??'')} onChange={value=>edit(field.key,value)} aria-invalid={checked.invalid.includes(field.key) || (blocked.has(field.key) && !values[field.key])} />
              )}
              {field.key === 'temperature_c' && extraction.unitNotes.includes('temperature_c') && fromText.has('temperature_c') && <p className="text-xs text-warn">{c.unitAssumed}</p>}
            </div>
          );
        })}
      </div>
      <p className="text-sm">{c.editHint}</p>
      {checked.missing.length > 0 && <p data-testid="fast-score-missing" role="status">{fill(c.missing, { items: checked.missing.map(key => label(key, key)).join(', ') })}</p>}
      {checked.invalid.length > 0 && <p role="alert">{fill(c.invalid, { items: checked.invalid.map(key => label(key, key)).join(', ') })}{checked.invalid.includes('weight_kg') && score.fields.some(f => f.key === 'weight_kg' && f.maximum != null) && <span className="block" data-testid="fast-score-weight-range">{c.weightRange}</span>}</p>}
      {busy && <p role="status">{c.calculating}</p>}
      {error && <p role="alert">{fill(c.error, { message: error })}</p>}
      {result && (
        <section ref={resultRef} tabIndex={-1} aria-label={c.result} aria-live="polite" data-testid="fast-score-result" className="space-y-2 border-t border-border pt-3">
          <h3 className="font-bold">{c.result}</h3>
          {total != null && <p className="text-3xl font-bold" data-testid="fast-score-total">{fill(c.points, { value: String(total) })}</p>}
          {formulaValue !== null && <p className="text-3xl font-bold" data-testid="fast-formula-value">{c.valueLabel}: {displayValue(formulaValue, i18n.resolvedLanguage ?? 'es')} {formulaUnit}</p>}
          {intermediate && <p className="text-sm" data-testid="fast-formula-intermediate">{c.intermediateLabel}: {intermediate}</p>}
          {officialUrl && <p data-testid="fast-score-official" className="text-sm font-semibold">{c.officialNote} <a className="btn-primary" href={officialUrl} target="_blank" rel="noreferrer">{c.officialOpen}</a></p>}
          <ClinicalValue value={result.result} sourceLanguage="es" />
          <NumericProvenance entries={result.numeric_provenance}/>
          {(typeof total === 'number' || formulaValue !== null) && catalog && (
            <button type="button" className="btn-ghost min-h-[44px]" data-testid="fast-score-carry" aria-pressed={carried}
              onClick={() => {
                if (carried) forgetCalculation(source, scoreId);
                else rememberCalculation({ source, id: scoreId, name: score.name, value: formulaValue ?? (total as number), unit: formulaValue !== null ? formulaUnit : null, inputs: checked.inputs,...(result.numeric_provenance?{numeric_provenance:result.numeric_provenance}:{}), revision: catalog.revision });
                bump(n => n + 1);
              }}>{carried ? c.removeFromNote : c.useInNote}</button>
          )}
          {carried && <p className="text-sm" role="status" data-testid="fast-score-carried">{c.usedInNote}</p>}
          <p className="text-sm" data-testid="fast-score-context">
            {c.ctxLanguage}: {context.language.toUpperCase()} · {c.ctxCountry}: {context.country.code ? (regionNames.of(context.country.code) ?? context.country.code) : c.ctxCountryNone} · {c.ctxProvenance}: {context.provenance && context.provenance.origin === 'international-core' ? [context.provenance.authority, context.provenance.version].filter(Boolean).join(' · ') || c.ctxUnstated : c.ctxUnstated}
            {context.provenance?.url && <> (<a className="underline" href={context.provenance.url} target="_blank" rel="noreferrer">{new URL(context.provenance.url).hostname}</a>)</>} · <Link className="underline" to="/settings">{c.ctxChange}</Link>
          </p>
          <p className="text-sm">{c.limits}</p>
          <p className="text-sm">{result.clinical_status}</p>
        </section>
      )}
  </section>
  );
}
