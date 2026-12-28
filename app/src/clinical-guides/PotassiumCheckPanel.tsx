import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {numericText,type NumericEntry} from '../lib/clinicalNumber';
import { useState } from 'react';
import { languageEntry } from '../i18n';
import type { CanonicalGuide } from './canonical';
import { canonicalBlocks, guideLanguageState, translationCatalog, useTranslationCatalog } from './guideLanguage';
import { InlineSource } from './InlineSource';
import copyTable from './potassiumCheckCopy.json';
import protocol from './hypokalaemiaProtocol.json';
import { checkPotassium, ORDER_GATE, parsePositive, POTASSIUM_BLOCKS, potassiumPopulation, type AgeGroup, type HypoSeverity, type Population, type PotassiumUnit } from './potassiumCheck';

type Copy = (typeof copyTable)['es'];
type Step = { id: string; phase: string; sources: string[]; text: Record<string, string> };
const SOURCES = protocol.sources as Record<string, { label: string; title: string; version: string; url: string }>;
const SEVERITY_KEY: Record<HypoSeverity, keyof Copy> = { mild: 'sevMild', moderate: 'sevModerate', severe: 'sevSevere', critical: 'sevCritical', below_interval: 'sevBelow' };
const GATE_KEY: Record<string, keyof Copy> = { age: 'gateAge', weight: 'gateWeight', renal: 'gateRenal', urine: 'gateUrine', magnesium: 'gateMagnesium', ecg: 'gateEcg', product: 'gateProduct', interval: 'gateInterval' };
const ACTIONS: (keyof Copy)[] = ['actAbcde', 'actEcg', 'actRenal', 'actUrine', 'actMg', 'actCauses', 'actConsult', 'actConfirm'];
const severitySource = (population: Population) => (population === 'adult' ? 'SPS' : 'RCH');

/** Full hypokalaemia algorithm for the guide population, in the active language only; no silent English fallback. */
export function ProtocolSteps({ population, lang, copy }: { population: Population; lang: string; copy: Copy }) {
  const steps = (population === 'adult' ? protocol.adult : protocol.pediatric) as Step[];
  const available = steps.every((step) => typeof step.text[lang] === 'string');
  return (
    <div className="mt-3" data-testid="potassium-protocol" data-lang={available ? lang : ''}>
      <h3 className="font-bold">{copy.protocolTitle} · {population === 'adult' ? copy.protocolAdult : copy.protocolPediatric}</h3>
      {lang !== protocol._meta.sourceLanguage && <p className="text-xs text-muted" data-testid="potassium-protocol-draft">{copy.draftTag}</p>}
      {available ? <ol className="mt-1 list-decimal space-y-2 ps-5 text-sm leading-relaxed">
        {steps.map((step) => <li key={step.id} data-step={step.id} data-phase={step.phase}>
          <span>{step.text[lang]}</span>{' '}
          <span className="text-xs text-muted" data-testid="potassium-step-sources">[{step.sources.map((key) => SOURCES[key]!.label).join(' · ')}]</span>
        </li>)}
      </ol> : <p className="text-sm font-semibold" data-testid="potassium-protocol-pending">{copy.blocksPending}</p>}
      <details className="mt-2 text-xs"><summary>{copy.sourcesTitle}</summary>
        <ul className="list-disc ps-5" data-testid="potassium-sources">{Object.entries(SOURCES).map(([key, source]) => <li key={key} lang="en" dir="ltr">{source.label}: {source.title} ({source.version})</li>)}</ul>
      </details>
    </div>
  );
}

const ITEM_KEY: Record<string, keyof Copy> = { age: 'age', weight: 'weightItem', renal: 'renal', urine: 'urine', ecg: 'ecg', magnesium: 'magnesium', formulation: 'formulation', access: 'access', contraindications: 'contraindications' };

/** Canonical blocks of one branch in the active language: source text, translation (draft or reviewed) or nothing. */
function branchBlocks(guide: CanonicalGuide, lang: string, indices: number[], sourceLanguage?: string): { texts: string[]; draft: boolean; gaps: number } | undefined {
  const state = guideLanguageState(guide, lang, sourceLanguage);
  if (state.reason === 'source_language') { const all = canonicalBlocks(guide.sectionBody); return { texts: indices.map((i) => all[i]!).filter(Boolean), draft: false, gaps: 0 }; }
  if (state.coverage === 'blocked' || !translationCatalog[guide.id]) return undefined;
  // 28/12/2026 (HK-01 a HK-13): con la traducción parcial, la rama muestra lo traducido y declara cuántos párrafos le faltan,
  // sin rellenarlos con el inglés, que sigue leyéndose solo donde el aviso de cobertura de la guía lo ofrece.
  if (state.coverage === 'partial' && state.partial) {
    const picked = indices.map((i) => state.partial![i]).filter(Boolean);
    return { texts: picked.flatMap((b) => b!.text ?? []), draft: true, gaps: picked.filter((b) => b!.text === null).length };
  }
  if (!state.blocks) return undefined;
  return { texts: indices.map((i) => state.blocks![i]!).filter(Boolean), draft: state.reason === 'draft', gaps: 0 };
}

/** Issue #209 · K check: critical alert and complete algorithm without forms; interval optional; orders stay blocked (CLINICALLY_PENDING). */
export function PotassiumCheck({ guide, lang, sourceLanguage }: { guide: CanonicalGuide; lang: string; sourceLanguage?: string }) {
  useTranslationCatalog();
  const population = potassiumPopulation(guide.id);
  const [value, setValue] = useState<NumericEntry>('');
  const [unit, setUnit] = useState<PotassiumUnit>('mmol/L');
  const [lower, setLower] = useState<NumericEntry>('');
  const [upper, setUpper] = useState<NumericEntry>('');
  const [weightKg, setWeight] = useState<NumericEntry>('');
  const [doubtful, setDoubtful] = useState(false);
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>('');
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  if (!population) return null;
  const copy: Copy = (copyTable as unknown as Record<string, Copy>)[lang] ?? copyTable.en;
  const entry = languageEntry(lang);
  const touched = numericText(value).trim() !== '';
  const result = touched ? checkPotassium({ population, value, unit, lower, upper, weightKg, doubtful, ageGroup: ageGroup || undefined }) : undefined;
  const map = POTASSIUM_BLOCKS[population];
  const indices = result?.kind === 'hypo' ? [...map.general, ...map.hypo] : result?.kind === 'hyper' ? [...map.general, ...map.hyper] : [];
  const blocks = indices.length ? branchBlocks(guide, lang, indices, sourceLanguage) : undefined;
  const field = 'mt-1 min-h-[44px] w-full rounded-lg border border-border px-2';
  // Work retest 7494872663: the gate uses the same validator as checkPotassium (an overflowing weight is never valid).
  const weightOk = parsePositive(weightKg,'kg',true) !== undefined;
  const gateMissing = ORDER_GATE[population].filter((item) => (item === 'age' ? ageGroup !== 'child' : item === 'weight' ? !weightOk : !confirmed[item]));
  // An erroneous or contradictory interval blocks the order outright: it cannot be cleared by confirming the gate.
  if (result && (result.kind === 'hypo' || result.kind === 'hyper') && (result.intervalInvalid || result.intervalConflict || (result.kind === 'hypo' && result.intervalImplausible))) gateMissing.push('interval');
  return (
    <section className="my-4 rounded-xl border-2 border-sky-700 p-4" data-testid="potassium-check" data-population={population} lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'}>
      <h2 className="text-lg font-bold">{copy.title}</h2>
      <p className="text-sm font-semibold" data-testid="potassium-population">{population === 'adult' ? copy.popAdult : copy.popPediatric}</p>
      <p className="mt-1 text-sm font-semibold text-danger" data-testid="potassium-no-order">{copy.noOrder}</p>
      <div className="no-print mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-sm">{copy.value}<ClinicalNumericInput className={field} aria-label={copy.value} retainSourceTextOnUnitChange scope={`potassium:${guide.id}:value`} contract={{unit:unit,minimum:'0',exclusiveMinimum:true}} data-testid="potassium-value" value={value} onChange={setValue} /></label>
        <label className="text-sm">{copy.unit}<select className={field} data-testid="potassium-unit" value={unit} onChange={(e) => setUnit(e.target.value as PotassiumUnit)}>
          <option value="mmol/L">mmol/L</option><option value="mEq/L">mEq/L</option><option value="other">{copy.unitOther}</option>
        </select></label>
        <label className="text-sm">{copy.lower}<ClinicalNumericInput className={field} aria-label={copy.lower} retainSourceTextOnUnitChange scope={`potassium:${guide.id}:lower`} contract={{unit:unit,minimum:'0',exclusiveMinimum:true}} data-testid="potassium-lower" value={lower} onChange={setLower} /></label>
        <label className="text-sm">{copy.upper}<ClinicalNumericInput className={field} aria-label={copy.upper} retainSourceTextOnUnitChange scope={`potassium:${guide.id}:upper`} contract={{unit:unit,minimum:'0',exclusiveMinimum:true}} data-testid="potassium-upper" value={upper} onChange={setUpper} /></label>
        {population === 'pediatric' && <label className="text-sm">{copy.ageGroup}<select className={field} data-testid="potassium-age" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as AgeGroup | '')}>
          <option value="">{copy.ageUnset}</option><option value="child">{copy.ageChild}</option><option value="neonate">{copy.ageNeonate}</option>
        </select></label>}
        {population === 'pediatric' && <label className="text-sm">{copy.weight}<ClinicalNumericInput className={field} aria-label={copy.weight} scope={`potassium:${guide.id}:weightKg`} contract={{unit:'kg',minimum:'1',maximum:'180'}} data-testid="potassium-weight" value={weightKg} onChange={setWeight} /></label>}
        <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" data-testid="potassium-doubtful" checked={doubtful} onChange={(e) => setDoubtful(e.target.checked)} />{copy.doubtful}</label>
      </div>
      {result && <div className="mt-3" role="status" data-testid="potassium-result" data-kind={result.kind}>
        {result.kind === 'invalid' && <p className="font-semibold text-danger">{result.issue === 'unit' ? copy.invalidUnit : result.issue === 'value' ? copy.invalidValue : copy.invalidInterval}</p>}
        {result.kind === 'normal' && <p className="font-semibold">{copy.normal}</p>}
        {result.kind === 'needs_interval' && <p className="font-semibold" data-testid="potassium-needs-interval">{copy.needsInterval}</p>}
        {(result.kind === 'needs_interval' || result.kind === 'hypo') && result.intervalImplausible && <p className="text-sm font-semibold text-danger" role="alert" data-testid="potassium-interval-implausible">{copy.intervalImplausible}</p>}
        {result.kind === 'out_of_scope' && <p className="font-semibold text-danger" data-testid="potassium-out-of-scope">{copy.outOfScope}</p>}
        {(result.kind === 'hypo' || result.kind === 'hyper') && <>
          <p className="text-base font-bold" data-testid="potassium-direction">{result.kind === 'hypo' ? copy.hypo : copy.hyper}</p>
          {result.kind === 'hyper' && result.ukkaSevere && <p className="font-semibold" data-testid="potassium-ukka">{copy.ukka}</p>}
          {result.intervalInvalid && <p className="text-sm font-semibold text-danger" data-testid="potassium-interval-warning">{copy.invalidInterval}</p>}
          {result.intervalConflict && <p className="text-sm font-semibold text-danger" role="alert" data-testid="potassium-interval-conflict">{copy.intervalConflict}</p>}
          {result.kind === 'hypo' && <p className="text-sm font-semibold" data-testid="potassium-severity" data-severity={result.severity}>{copy[SEVERITY_KEY[result.severity]]}{result.severity !== 'below_interval' && ` (${severitySource(population)})`}</p>}
          {result.kind === 'hypo' && result.immediate && <div className="mt-2 rounded-lg border-2 border-danger bg-red-50 p-3" role="alert" data-testid="potassium-immediate">
            <p className="font-bold text-danger">{copy.immediateTitle}</p>
            <ul className="mt-1 list-disc ps-5 text-sm">{ACTIONS.map((key) => <li key={key} data-action={key}>{copy[key]}</li>)}</ul>
          </div>}
          {result.doubtful && <p className="text-sm font-semibold text-amber-800" data-testid="potassium-doubtful-note">{copy.doubtfulNote}</p>}
          {result.missing.includes('weight') && <p className="font-semibold text-danger" data-testid="potassium-no-weight">{copy.noWeight}</p>}
          {result.weightUnusual && <p className="text-sm font-semibold text-amber-800" data-testid="potassium-weight-unusual">{copy.weightUnusual}</p>}
          <h3 className="mt-3 font-bold" data-testid="potassium-clinical-title">{copy.clinicalTitle}</h3>
          <p className="mt-1 text-sm font-semibold">{copy.missingTitle}</p>
          <ul className="list-disc ps-5 text-sm" data-testid="potassium-missing">{result.missing.map((item) => <li key={item} data-item={item}>{copy[ITEM_KEY[item]!]}</li>)}</ul>
          {result.kind === 'hypo' && <ProtocolSteps population={population} lang={lang} copy={copy} />}
          {result.kind === 'hypo' && <div className="mt-3 rounded-lg border border-border p-3" data-testid="potassium-order">
            <h3 className="font-bold">{copy.orderTitle}</h3>
            <ul className="no-print mt-1 space-y-1 text-sm">{ORDER_GATE[population].filter((item) => item !== 'age' && item !== 'weight').map((item) => <li key={item}>
              <label className="inline-flex min-h-[44px] items-center gap-2"><input type="checkbox" data-testid={`potassium-gate-${item}`} checked={!!confirmed[item]} onChange={(e) => setConfirmed({ ...confirmed, [item]: e.target.checked })} />{copy[GATE_KEY[item]!]}</label>
            </li>)}</ul>
            {gateMissing.length > 0 && <p className="mt-1 text-sm font-semibold text-danger" data-testid="potassium-order-blocked" data-missing={gateMissing.join(' ')}>{copy.orderBlocked}: {gateMissing.map((item) => copy[GATE_KEY[item]!]).join(' · ')}</p>}
            <p className="mt-1 text-sm font-semibold" data-testid="potassium-order-pending">{copy.orderPending}</p>
          </div>}
          <h3 className="mt-3 font-bold">{result.kind === 'hypo' ? copy.canonicalTitle : copy.blocksTitle}</h3>
          {blocks ? <>
            {blocks.draft && <p className="text-xs text-muted" data-testid="potassium-draft-tag">{copy.draftTag}</p>}
            <ol className="mt-1 space-y-2 text-sm leading-relaxed" data-testid="potassium-blocks">{blocks.texts.map((text, i) => <li key={i} className="border-s-2 border-sky-200 ps-3"><InlineSource text={text} /></li>)}</ol>
            {blocks.gaps > 0 && <p className="mt-1 text-sm font-semibold text-amber-800" data-testid="potassium-blocks-gaps" data-gaps={blocks.gaps}>{copy.branchGaps.replace('{{missing}}', String(blocks.gaps))}</p>}
          </> : <p className="text-sm font-semibold" data-testid="potassium-blocks-pending">{copy.blocksPending}</p>}
        </>}
      </div>}
    </section>
  );
}
