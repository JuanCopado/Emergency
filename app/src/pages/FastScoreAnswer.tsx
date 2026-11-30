import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import copy from './fastScoreAnswer.locales.json';
import ClinicalValue from '../components/ClinicalValue';
import { calculateScore, fetchScoreCatalog, scoreInputs, type AnswerSource, type ScoreCalculation, type ScoreCatalog } from '../lib/clinicalScoresApi';
import { extractAnswer } from '../lib/fastAnswers';
import { formatCanonicalNumber } from '../lib/format';

type Copy = typeof copy.es;
const COPY: Record<'es' | 'en' | 'pt' | 'zh', Copy> = copy;
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''));

const catalogs: Partial<Record<AnswerSource, Promise<ScoreCatalog>>> = {};
const loadCatalog = (source: AnswerSource) => (catalogs[source] ??= fetchScoreCatalog(source).catch(error => { delete catalogs[source]; throw error; }));

/**
 * Direct answer for a score named or described in FAST. Values read from the text are only proposals: each one is
 * shown with its unit, can be edited, and the canonical engine is asked only when every required value is valid.
 */
export default function FastScoreAnswer({ scoreId, text, source = 'score' }: { scoreId: string; text: string; source?: AnswerSource }) {
  const { i18n } = useTranslation();
  const c = COPY[i18n.resolvedLanguage as keyof typeof COPY] ?? COPY.en;
  const prefix = useId();
  const extraction = useMemo(() => extractAnswer({ kind: source, id: scoreId }, text), [source, scoreId, text]);
  const [catalog, setCatalog] = useState<ScoreCatalog | null>(null);
  const [loadError, setLoadError] = useState('');
  const [values, setValues] = useState<Record<string, string>>(extraction.values);
  const [fromText, setFromText] = useState<Set<string>>(new Set(Object.keys(extraction.values)));
  const [result, setResult] = useState<ScoreCalculation | null>(null);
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
  const checked = useMemo(() => (score ? scoreInputs(score.fields, values) : null), [score, values]);
  const ready = checked !== null && checked.missing.length === 0 && checked.invalid.length === 0;

  useEffect(() => {
    if (!catalog || !score || !checked || !ready) { setResult(null); setBusy(false); return; }
    const version = ++serial.current;
    const controller = new AbortController();
    setBusy(true); setError('');
    const timer = window.setTimeout(() => {
      calculateScore(score.id, catalog.revision, checked.inputs, controller.signal, source).then(response => {
        if (version !== serial.current) return;
        if (response.score_id !== score.id || response.revision !== catalog.revision) throw new Error('wrong result');
        setResult(response); setBusy(false);
      }).catch(e => { if (version === serial.current && !controller.signal.aborted) { setResult(null); setBusy(false); setError(e instanceof Error ? e.message : String(e)); } });
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [catalog, score, checked, ready, source]);

  useEffect(() => { if (result) resultRef.current?.focus(); }, [result]);

  if (loadError) return <section className="card p-4" data-testid={`fast-score-answer-${scoreId}`}><p role="alert">{fill(c.error, { message: loadError })}</p></section>;
  if (!score || !checked) return <section className="card p-4" data-testid={`fast-score-answer-${scoreId}`}><p>{c.calculating}</p></section>;

  const label = (key: string, fallback: string) => (c.fields as Record<string, string>)[key] ?? fallback;
  const optionLabel = (key: string, value: unknown, fallback: string) => {
    if (typeof value === 'boolean') return value ? c.yes : c.no;
    if (key === 'consciousness') return (c.cons as Record<string, string>)[String(value)] ?? fallback;
    const known = (c.opts as Record<string, string>)[String(value)];
    if (known) return known;
    return fallback;
  };
  const edit = (key: string, value: string) => {
    setValues(current => ({ ...current, [key]: value }));
    setFromText(current => { const next = new Set(current); next.delete(key); return next; });
  };
  const blocked = new Set(extraction.ambiguities.map(a => a.field));
  const total = result?.result.total;
  const formulaValue = typeof result?.result.value === 'number' ? result.result.value : null;
  const formulaUnit = typeof result?.result.unit === 'string' ? result.result.unit : '';
  const officialUrl = result?.result.status === 'official_external_calculator_required' && typeof result.result.official_calculator === 'string' && /^https:\/\//.test(result.result.official_calculator) ? result.result.official_calculator : null;
  const intermediate = typeof result?.result.intermediate === 'string' ? result.result.intermediate : null;

  return (
    <section className="card p-4 space-y-3" data-testid={`fast-score-answer-${scoreId}`} aria-label={`${c.title}: ${score.name}`}>
      <h2 className="text-lg font-bold">{c.title}: {score.name}</h2>
      {extraction.ambiguities.map(item => (
        <p key={`${item.field}:${item.reason}`} role="note" className="text-sm text-warning" data-testid={`fast-score-ambiguity-${item.reason}`}>
          {fill((c.amb as Record<string, string>)[item.reason] ?? item.reason, { field: label(item.field, item.field) })}
        </p>
      ))}
      <div className="grid gap-3 sm:grid-cols-2">
        {score.fields.map(field => {
          const id = `${prefix}-${field.key}`;
          const unit = field.unit ? ` (${field.unit})` : '';
          const note = fromText.has(field.key) ? ` · ${c.fromText}` : '';
          return (
            <div key={field.key} className="space-y-1">
              <label htmlFor={id} className="block text-sm font-semibold">{label(field.key, field.label)}{unit}{note}</label>
              {field.type === 'choice' ? (
                <select id={id} data-testid={`fast-score-field-${field.key}`} className="input w-full" value={values[field.key] ?? ''} onChange={e => edit(field.key, e.target.value)} aria-invalid={blocked.has(field.key) && !values[field.key]}>
                  <option value="">{c.choose}</option>
                  {field.options?.map(option => <option key={`${field.key}:${JSON.stringify(option.value)}:${option.label}`} value={JSON.stringify(option.value)}>{optionLabel(field.key, option.value, option.label)}</option>)}
                </select>
              ) : (
                <input id={id} data-testid={`fast-score-field-${field.key}`} className="input w-full" inputMode="decimal" value={values[field.key] ?? ''} onChange={e => edit(field.key, e.target.value)} aria-invalid={checked.invalid.includes(field.key) || (blocked.has(field.key) && !values[field.key])} />
              )}
              {field.key === 'temperature_c' && extraction.unitNotes.includes('temperature_c') && fromText.has('temperature_c') && <p className="text-xs text-warning">{c.unitAssumed}</p>}
            </div>
          );
        })}
      </div>
      <p className="text-sm">{c.editHint}</p>
      {checked.missing.length > 0 && <p data-testid="fast-score-missing" role="status">{fill(c.missing, { items: checked.missing.map(key => label(key, key)).join(', ') })}</p>}
      {checked.invalid.length > 0 && <p role="alert">{fill(c.invalid, { items: checked.invalid.map(key => label(key, key)).join(', ') })}</p>}
      {busy && <p role="status">{c.calculating}</p>}
      {error && <p role="alert">{fill(c.error, { message: error })}</p>}
      {result && (
        <section ref={resultRef} tabIndex={-1} aria-label={c.result} aria-live="polite" data-testid="fast-score-result" className="space-y-2 border-t border-border pt-3">
          <h3 className="font-bold">{c.result}</h3>
          {total != null && <p className="text-3xl font-bold" data-testid="fast-score-total">{fill(c.points, { value: String(total) })}</p>}
          {formulaValue !== null && <p className="text-3xl font-bold" data-testid="fast-formula-value">{c.valueLabel}: {formatCanonicalNumber(formulaValue, i18n.resolvedLanguage ?? 'es')} {formulaUnit}</p>}
          {intermediate && <p className="text-sm" data-testid="fast-formula-intermediate">{c.intermediateLabel}: {intermediate}</p>}
          {officialUrl && <p data-testid="fast-score-official" className="text-sm font-semibold">{c.officialNote} <a className="btn-primary" href={officialUrl} target="_blank" rel="noreferrer">{c.officialOpen}</a></p>}
          <ClinicalValue value={result.result} sourceLanguage="es" />
          <p className="text-sm">{c.limits}</p>
          <p className="text-sm">{result.clinical_status}</p>
        </section>
      )}
    </section>
  );
}
