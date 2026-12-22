import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {clinicalNumber,numericText,numericTransport,type NumericEntry} from '../lib/clinicalNumber';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClinicalNotePayload, ReviewedTestResult, ReviewedTestValues, TestCalculationCandidate, TestCalculatorId, TestCandidateMatch, TestFieldCandidate, TestReportReference } from './types';
import { useTherapyCopy } from './therapyCopy';
import fieldCopy from './testsFields.locales.json';
import { formatCanonicalNumber } from '../lib/format';
import { useFormat } from '../lib/useFormat';

/** A prepared candidate bound to the note snapshot it was prepared from. Its metadata is signed: it is never edited here. */
export type TestsCalcState = { report: TestReportReference; candidate: TestCalculationCandidate; snapshot: string };
export type TestFieldKey = string;
export const TEST_CALCULATORS: TestCalculatorId[] = ['anion-gap', 'albumin-corrected-anion-gap', 'delta-ratio', 'corrected-sodium-glucose', 'corrected-calcium', 'effective-osmolality', 'calculated-osmolality', 'winter-pco2', 'cockcroft-gault', 'ckd-epi-2021', 'qtc-bazett', 'qtc-fridericia', 'free-water-deficit', 'bedside-schwartz', 'pao2-fio2', 'maddrey-formula', 'fena', 'feurea', 'aa-gradient', 'cao2', 'meld-na-formula'];
const FIELD_COPY: Record<'es' | 'en' | 'pt' | 'zh', typeof fieldCopy.es> = fieldCopy;
type Draft = { token: string; values: Partial<Record<TestFieldKey, NumericEntry>>; confirmed: boolean };
const fieldUnit = (field: TestFieldCandidate) => field.unit === undefined ? 'mmol/L' : field.unit;
const isChoice = (field: TestFieldCandidate) => field.kind === 'choice';
const finiteMatch = (value: number | null): value is number => value !== null && Number.isFinite(value);
type Copy = ReturnType<typeof useTherapyCopy>;

export type TestsCalcProps = {
  reports: ClinicalNotePayload['complementary_tests'];
  selected: TestReportReference | null;
  onSelect: (report: TestReportReference) => void;
  /** Connected formula; absent means the anion gap, the first one connected. */
  calculator?: TestCalculatorId;
  onCalculatorChange?: (calculator: TestCalculatorId) => void;
  state: TestsCalcState | null;
  stateCurrent: boolean;
  busy: boolean;
  issues: string[];
  error: string | null;
  onNumericEdit?:()=>void;
  onCalculate: (values: ReviewedTestValues | undefined) => void;
  result: ReviewedTestResult | null;
  resultCurrent: boolean;
};

/**
 * Canonical resolution of the inputs of the prepared calculator. A unique, valid candidate is used as it is; nothing is
 * chosen silently among several matches. Values are sent only when the physician entered or selected at least one of them.
 * A field the service marks as choice (sex, sample type) accepts only its listed options.
 */
export function resolveTestValues(candidate: TestCalculationCandidate, values: Partial<Record<TestFieldKey, NumericEntry>>) {
  const resolved: ReviewedTestValues = {};
  const missing: TestFieldKey[] = [];
  const invalid: TestFieldKey[] = [];
  let explicit = false;
  for (const [key, field] of Object.entries(candidate.fields)) {
    const text = values[key];
    if (isChoice(field)) {
      const chosen = typeof text==='string' && (field.options ?? []).includes(text) ? text : null;
      if (text !== undefined) explicit = true;
      if (chosen) resolved[key] = { value: chosen, unit: null };
      else missing.push(key);
      continue;
    }
    const unit = fieldUnit(field);
    // Canonical finite decimal: an explicit 0 is a value; an empty entry is missing, never coerced to 0.
    if (text !== undefined && numericText(text) !== '') {
      explicit = true;
      const value = clinicalNumber(text,{unit:unit??'',...(key==='weight_kg'?{minimum:'1',maximum:'180'}:{})});
      if (value === null) invalid.push(key);
      else resolved[key] = { value:numericTransport(text,{unit:unit??'',...(key==='weight_kg'?{minimum:'1',maximum:'180'}:{})})!, unit };
      continue;
    }
    if (text !== undefined) { explicit = true; missing.push(key); continue; }
    const only = field.state === 'single' ? field.matches[0] : undefined;
    if (only && finiteMatch(only.value) && only.unit === unit) resolved[key] = { value: only.numeric_entry??only.value, unit };
    else missing.push(key);
  }
  return { resolved, explicit, missing, invalid };
}

function useFieldCopy() {
  const { i18n } = useTranslation();
  return FIELD_COPY[i18n.resolvedLanguage as keyof typeof FIELD_COPY] ?? FIELD_COPY.en;
}

function fieldName(key: TestFieldKey, c: Copy, f: typeof fieldCopy.es) {
  if (key === 'Na') return c.testsCalcNa;
  if (key === 'Cl') return c.testsCalcCl;
  if (key === 'HCO3') return c.testsCalcHco3;
  return (f.fields as Record<string, string>)[key] ?? key;
}

function fieldStateText(state: TestFieldCandidate['state'], c: Copy) {
  if (state === 'single') return c.testsCalcSingle;
  if (state === 'ambiguous') return c.testsCalcAmbiguous;
  if (state === 'unsupported_unit') return c.testsCalcUnsupported;
  return c.testsCalcMissing;
}

export default function TestsCalculationPanel(props: TestsCalcProps) {
  const c = useTherapyCopy();
  const f = useFieldCopy();
  const { locale } = useFormat();
  const calculator = props.calculator ?? 'anion-gap';
  const [draft, setDraft] = useState<Draft>({ token: '', values: {}, confirmed: false });
  // A draft belongs to one candidate token; a new candidate starts with nothing entered or confirmed.
  const token = props.state?.candidate.generation_token ?? '';
  const current: Draft = draft.token === token ? draft : { token, values: {}, confirmed: false };
  const patch = (change: (base: Draft) => Draft) => setDraft(change(current));

  const resolved = props.state ? resolveTestValues(props.state.candidate, current.values) : null;
  const ready = Boolean(props.state && props.stateCurrent && !props.busy && current.confirmed && resolved && !resolved.missing.length && !resolved.invalid.length);

  const rows = (['laboratory', 'blood_gas', 'other'] as const).flatMap(bucket => props.reports[bucket].map((item, index) => ({ bucket, index, item })));
  const isSelected = (bucket: TestReportReference['bucket'], index: number) => props.selected?.bucket === bucket && props.selected.index === index;

  return <section className="card space-y-4 p-4 sm:p-5" aria-labelledby="tests-calc-title" data-testid="tests-calculation-panel">
    <h2 id="tests-calc-title" className="text-lg font-bold">{c.testsCalcTitle}</h2>
    <p className="text-sm text-muted">{c.testsCalcHelp}</p>
    {props.onCalculatorChange && <label className="block max-w-md"><span className="label">{f.calculatorLabel}</span>
      <select className="input" value={calculator} disabled={props.busy} data-testid="tests-calc-calculator" onChange={event => props.onCalculatorChange?.(event.target.value as TestCalculatorId)}>
        {TEST_CALCULATORS.map(id => <option key={id} value={id}>{(f.calculators as Record<string, string>)[id] ?? id}</option>)}
      </select></label>}
    {rows.length === 0 && <p className="text-sm text-muted">{c.testsCalcEmpty}</p>}
    <ul className="space-y-2">{rows.map(({ bucket, index, item }) => <li key={`${bucket}-${index}`} className={`rounded-xl border p-3 text-sm ${isSelected(bucket, index) ? 'border-primary' : 'border-border'}`} data-testid="tests-calc-report">
      <p className="font-semibold">{item.kind} · {item.time_label ?? c.testsCalcDateMissing} · {item.source_reference ?? c.testsCalcSourceMissing}</p>
      <p className="text-xs text-muted">{item.provenance}</p>
      {item.official_report && <p className="mt-1 whitespace-pre-wrap">{item.official_report}</p>}
      <button type="button" className="btn-ghost mt-2" aria-pressed={isSelected(bucket, index)} disabled={props.busy} onClick={() => props.onSelect({ bucket, index })}>{c.testsCalcOriginal}</button>
    </li>)}</ul>

    {props.state && <div className="space-y-3 rounded-xl border border-border p-3" data-testid="tests-calc-review">
      <p className="text-sm font-semibold">{c.testsCalcSourceLine}: {props.state.candidate.source.reference ?? c.testsCalcSourceMissing} · {props.state.candidate.source.time_label ?? c.testsCalcDateMissing} · {props.state.candidate.source.provenance}</p>
      {!props.stateCurrent && <p role="status" className="text-sm font-semibold text-warn">{c.testsCalcStale}</p>}
      {Object.entries(props.state.candidate.fields).map(([key, field]) => {
        const text = current.values[key];
        const single = field.state === 'single' ? field.matches[0] : undefined;
        const shown = text ?? (single && finiteMatch(single.value) ? single.numeric_entry??String(single.value) : '');
        const invalid = text !== undefined && resolved?.invalid.includes(key);
        return <div key={key} className="space-y-2">
          <label className="block"><span className="label">{fieldName(key, c, f)} · {fieldStateText(field.state, c)}</span>
            {isChoice(field) ? <select className="input" value={typeof text==='string'?text:''} onChange={event => patch(base => ({ ...base, values: { ...base.values, [key]: event.target.value }, confirmed: false }))}>
              <option value="">{f.choices['']}</option>{(field.options ?? []).map(option => <option key={option} value={option}>{(f.choices as Record<string, string>)[option] ?? option}</option>)}</select>
            : <span className="flex items-center gap-2"><ClinicalNumericInput className="input" aria-label={fieldName(key,c,f)} scope={`tests:${token}:${key}`} contract={{unit:fieldUnit(field)??'',...(key==='weight_kg'?{minimum:'1',maximum:'180'}:{})}} aria-invalid={invalid || undefined} value={shown} onChange={value => {props.onNumericEdit?.();patch(base => ({ ...base, values: { ...base.values, [key]: value }, confirmed: false }));}}/><span className="text-sm text-muted">{fieldUnit(field)}</span></span>}
            {field.matches.length === 0 && field.state === 'missing' && (field.kind !== undefined) && <span className="mt-1 block text-xs text-muted">{f.reviewerOnly}</span>}
            {invalid && <span role="alert" className="mt-1 block text-sm text-danger">{c.prepInvalid}{key==='weight_kg'&&` ${c.testsCalcWeightRange}`}</span>}
          </label>
          {field.matches.length > 0 && <ul className="space-y-1 text-sm">{field.matches.map((match: TestCandidateMatch, index) => <li key={index} className="flex flex-wrap items-center gap-2">
            <span>“{match.raw}” → {!finiteMatch(match.value) ? '—' : formatCanonicalNumber(match.value, locale)} {match.unit ?? ''}</span>
            {finiteMatch(match.value) && <button type="button" className="btn-ghost" onClick={() => patch(base => ({ ...base, values: { ...base.values, [key]: match.numeric_entry??String(match.value) }, confirmed: false }))}>{c.testsCalcUse}</button>}
          </li>)}</ul>}
        </div>;
      })}
      {resolved && resolved.missing.length > 0 && <p className="text-sm text-warn">{c.testsCalcMissingField.replace('{field}', resolved.missing.map(key => fieldName(key, c, f)).join(', '))}</p>}
      <label className="flex min-h-[44px] items-start gap-3 text-sm"><input className="mt-1" type="checkbox" checked={current.confirmed} onChange={event => patch(base => ({ ...base, confirmed: event.target.checked }))}/><span>{calculator === 'anion-gap' ? c.testsCalcConfirm : f.confirm}</span></label>
      {/* Without any physician entry the unique candidates are used as they are; with entries all three values are sent. */}
      <button type="button" className="btn-primary" disabled={!ready} onClick={() => props.onCalculate(resolved?.explicit ? (resolved.resolved as ReviewedTestValues) : undefined)}>{props.busy ? c.preparing : c.testsCalcRun}</button>
    </div>}

    {props.issues.length > 0 && <ul className="space-y-1 text-sm text-danger" role="alert">{props.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}
    {props.error && <p role="alert" className="text-sm font-semibold text-danger">{props.error}</p>}

    {props.result && <section className="space-y-1 rounded-xl border border-border p-3 text-sm" data-testid="tests-calc-result">
      <p className="font-semibold">{props.result.calculator === 'anion-gap' ? c.testsCalcResultTitle : `${f.resultTitle} (${(f.calculators as Record<string, string>)[props.result.calculator] ?? props.result.calculator})`}: {formatCanonicalNumber(props.result.value, locale)} {props.result.unit}</p>
      {props.result.calculator === 'anion-gap'
        ? <p>{c.testsCalcInputs}: Na {formatCanonicalNumber(typeof props.result.inputs.Na==='number'?props.result.inputs.Na:NaN, locale)} · Cl {formatCanonicalNumber(typeof props.result.inputs.Cl==='number'?props.result.inputs.Cl:NaN, locale)} · HCO₃ {formatCanonicalNumber(typeof props.result.inputs.HCO3==='number'?props.result.inputs.HCO3:NaN, locale)} mmol/L</p>
        : <p>{c.testsCalcInputs}: {Object.entries(props.result.inputs).map(([key, value]) => `${fieldName(key, c, f)} ${typeof value === 'number' ? formatCanonicalNumber(value, locale) : ((f.choices as Record<string, string>)[value] ?? value)}`).join(' · ')}</p>}
      <p className="text-muted">{c.testsCalcResultNote}</p>
      <p className="text-xs text-muted">{c.testsCalcCalculator}: {props.result.calculator} · {c.testsCalcRevision}: {props.result.calculator_revision} · {c.testsCalcReviewedAt}: {props.result.reviewed_at}</p>
      {!props.resultCurrent && <p role="status" className="font-semibold text-warn">{c.testsCalcResultStale}</p>}
    </section>}
  </section>;
}
