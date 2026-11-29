import { useState } from 'react';
import type { ClinicalNotePayload, ReviewedTestResult, ReviewedTestValues, TestCalculationCandidate, TestCandidateMatch, TestReportReference } from './types';
import { useTherapyCopy } from './therapyCopy';
import { formatCanonicalNumber, parseFiniteDecimal } from '../lib/format';
import { useFormat } from '../lib/useFormat';

/** A prepared candidate bound to the note snapshot it was prepared from. Its metadata is signed: it is never edited here. */
export type TestsCalcState = { report: TestReportReference; candidate: TestCalculationCandidate; snapshot: string };
export type TestFieldKey = 'Na' | 'Cl' | 'HCO3';
export const TEST_FIELD_KEYS: TestFieldKey[] = ['Na', 'Cl', 'HCO3'];
type Draft = { token: string; values: Partial<Record<TestFieldKey, string>>; confirmed: boolean };
type Copy = ReturnType<typeof useTherapyCopy>;

export type TestsCalcProps = {
  reports: ClinicalNotePayload['complementary_tests'];
  selected: TestReportReference | null;
  onSelect: (report: TestReportReference) => void;
  state: TestsCalcState | null;
  stateCurrent: boolean;
  busy: boolean;
  issues: string[];
  error: string | null;
  onCalculate: (values: ReviewedTestValues | undefined) => void;
  result: ReviewedTestResult | null;
  resultCurrent: boolean;
};

/**
 * Canonical resolution of the three inputs. A unique, valid candidate is used as it is; nothing is chosen silently
 * among several matches. Values are sent only when the physician entered or selected at least one of them.
 */
export function resolveTestValues(candidate: TestCalculationCandidate, values: Partial<Record<TestFieldKey, string>>) {
  const resolved: ReviewedTestValues = {} as ReviewedTestValues;
  const missing: TestFieldKey[] = [];
  const invalid: TestFieldKey[] = [];
  let explicit = false;
  for (const key of TEST_FIELD_KEYS) {
    const text = values[key];
    // Canonical finite decimal: an explicit 0 is a value; an empty entry is missing, never coerced to 0.
    if (text !== undefined && text.trim() !== '') {
      explicit = true;
      const value = parseFiniteDecimal(text.trim());
      if (value === null) invalid.push(key);
      else resolved[key] = { value, unit: 'mmol/L' };
      continue;
    }
    if (text !== undefined) { explicit = true; missing.push(key); continue; }
    const field = candidate.fields[key];
    const only = field.state === 'single' ? field.matches[0] : undefined;
    if (only && only.value !== null && only.unit === 'mmol/L') resolved[key] = { value: only.value, unit: 'mmol/L' };
    else missing.push(key);
  }
  return { resolved, explicit, missing, invalid };
}

function fieldName(key: TestFieldKey, c: Copy) {
  return key === 'Na' ? c.testsCalcNa : key === 'Cl' ? c.testsCalcCl : c.testsCalcHco3;
}

function fieldStateText(state: TestCalculationCandidate['fields'][TestFieldKey]['state'], c: Copy) {
  if (state === 'single') return c.testsCalcSingle;
  if (state === 'ambiguous') return c.testsCalcAmbiguous;
  if (state === 'unsupported_unit') return c.testsCalcUnsupported;
  return c.testsCalcMissing;
}

export default function TestsCalculationPanel(props: TestsCalcProps) {
  const c = useTherapyCopy();
  const { locale } = useFormat();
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
      {TEST_FIELD_KEYS.map(key => {
        const field = props.state!.candidate.fields[key];
        const text = current.values[key];
        const single = field.state === 'single' ? field.matches[0] : undefined;
        const shown = text ?? (single?.value != null ? String(single.value) : '');
        const invalid = text !== undefined && resolved?.invalid.includes(key);
        return <div key={key} className="space-y-2">
          <label className="block"><span className="label">{fieldName(key, c)} · {fieldStateText(field.state, c)}</span>
            <span className="flex items-center gap-2"><input className="input" inputMode="decimal" lang="en" aria-invalid={invalid || undefined} value={shown} onChange={event => patch(base => ({ ...base, values: { ...base.values, [key]: event.target.value }, confirmed: false }))}/><span className="text-sm text-muted">mmol/L</span></span>
            {invalid && <span role="alert" className="mt-1 block text-sm text-danger">{c.prepInvalid}</span>}
          </label>
          {field.matches.length > 0 && <ul className="space-y-1 text-sm">{field.matches.map((match: TestCandidateMatch, index) => <li key={index} className="flex flex-wrap items-center gap-2">
            <span>“{match.raw}” → {match.value === null ? '—' : formatCanonicalNumber(match.value, locale)} {match.unit ?? ''}</span>
            {match.value !== null && <button type="button" className="btn-ghost" onClick={() => patch(base => ({ ...base, values: { ...base.values, [key]: String(match.value) }, confirmed: false }))}>{c.testsCalcUse}</button>}
          </li>)}</ul>}
        </div>;
      })}
      {resolved && resolved.missing.length > 0 && <p className="text-sm text-warn">{c.testsCalcMissingField.replace('{field}', resolved.missing.map(key => fieldName(key, c)).join(', '))}</p>}
      <label className="flex min-h-[44px] items-start gap-3 text-sm"><input className="mt-1" type="checkbox" checked={current.confirmed} onChange={event => patch(base => ({ ...base, confirmed: event.target.checked }))}/><span>{c.testsCalcConfirm}</span></label>
      {/* Without any physician entry the unique candidates are used as they are; with entries all three values are sent. */}
      <button type="button" className="btn-primary" disabled={!ready} onClick={() => props.onCalculate(resolved?.explicit ? (resolved.resolved as ReviewedTestValues) : undefined)}>{props.busy ? c.preparing : c.testsCalcRun}</button>
    </div>}

    {props.issues.length > 0 && <ul className="space-y-1 text-sm text-danger" role="alert">{props.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}
    {props.error && <p role="alert" className="text-sm font-semibold text-danger">{props.error}</p>}

    {props.result && <section className="space-y-1 rounded-xl border border-border p-3 text-sm" data-testid="tests-calc-result">
      <p className="font-semibold">{c.testsCalcResultTitle}: {formatCanonicalNumber(props.result.value, locale)} {props.result.unit}</p>
      <p>{c.testsCalcInputs}: Na {formatCanonicalNumber(props.result.inputs.Na, locale)} · Cl {formatCanonicalNumber(props.result.inputs.Cl, locale)} · HCO₃ {formatCanonicalNumber(props.result.inputs.HCO3, locale)} mmol/L</p>
      <p className="text-muted">{c.testsCalcResultNote}</p>
      <p className="text-xs text-muted">{c.testsCalcCalculator}: {props.result.calculator} · {c.testsCalcRevision}: {props.result.calculator_revision} · {c.testsCalcReviewedAt}: {props.result.reviewed_at}</p>
      {!props.resultCurrent && <p role="status" className="font-semibold text-warn">{c.testsCalcResultStale}</p>}
    </section>}
  </section>;
}
