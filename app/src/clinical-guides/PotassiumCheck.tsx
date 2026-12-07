import { useState } from 'react';
import { languageEntry } from '../i18n';
import type { CanonicalGuide } from './canonical';
import { canonicalBlocks, guideLanguageState, translationCatalog } from './guideLanguage';
import { InlineSource } from './InlineSource';
import copyTable from './potassiumCheckCopy.json';
import { checkPotassium, POTASSIUM_BLOCKS, type Population, type PotassiumUnit } from './potassiumCheck';

type Copy = (typeof copyTable)['es'];
const ITEM_KEY: Record<string, keyof Copy> = { age: 'age', weight: 'weightItem', renal: 'renal', urine: 'urine', ecg: 'ecg', magnesium: 'magnesium', formulation: 'formulation', access: 'access', contraindications: 'contraindications' };

export const potassiumPopulation = (id: string): Population | undefined =>
  (Object.keys(POTASSIUM_BLOCKS) as Population[]).find((population) => POTASSIUM_BLOCKS[population].guide === id);

/** Canonical blocks of one branch in the active language: source text, translation (draft or reviewed) or nothing. */
function branchBlocks(guide: CanonicalGuide, lang: string, indices: number[], sourceLanguage?: string): { texts: string[]; draft: boolean } | undefined {
  const state = guideLanguageState(guide, lang, sourceLanguage);
  if (state.reason === 'source_language') { const all = canonicalBlocks(guide.sectionBody); return { texts: indices.map((i) => all[i]!).filter(Boolean), draft: false }; }
  if (!state.blocks || state.coverage === 'blocked' || !translationCatalog[guide.id]) return undefined;
  return { texts: indices.map((i) => state.blocks![i]!).filter(Boolean), draft: state.reason === 'draft' };
}

/** Issue #209 · K check: direction only, against the interval the clinician enters. No dose, rate, volume or order. */
export function PotassiumCheck({ guide, lang, sourceLanguage }: { guide: CanonicalGuide; lang: string; sourceLanguage?: string }) {
  const population = potassiumPopulation(guide.id);
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState<PotassiumUnit>('mmol/L');
  const [lower, setLower] = useState('');
  const [upper, setUpper] = useState('');
  const [weightKg, setWeight] = useState('');
  const [doubtful, setDoubtful] = useState(false);
  if (!population) return null;
  const copy: Copy = (copyTable as unknown as Record<string, Copy>)[lang] ?? copyTable.en;
  const entry = languageEntry(lang);
  const touched = value.trim() !== '';
  const result = touched ? checkPotassium({ population, value, unit, lower, upper, weightKg, doubtful }) : undefined;
  const map = POTASSIUM_BLOCKS[population];
  const indices = result?.kind === 'hypo' ? [...map.general, ...map.hypo] : result?.kind === 'hyper' ? [...map.general, ...map.hyper] : [];
  const blocks = indices.length ? branchBlocks(guide, lang, indices, sourceLanguage) : undefined;
  const field = 'mt-1 min-h-[44px] w-full rounded-lg border border-border px-2';
  return (
    <section className="my-4 rounded-xl border-2 border-sky-700 p-4" data-testid="potassium-check" data-population={population} lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'}>
      <h2 className="text-lg font-bold">{copy.title}</h2>
      <p className="text-sm font-semibold" data-testid="potassium-population">{population === 'adult' ? copy.popAdult : copy.popPediatric}</p>
      <p className="mt-1 text-sm font-semibold text-danger" data-testid="potassium-no-order">{copy.noOrder}</p>
      <div className="no-print mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-sm">{copy.value}<input className={field} inputMode="decimal" data-testid="potassium-value" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        <label className="text-sm">{copy.unit}<select className={field} data-testid="potassium-unit" value={unit} onChange={(e) => setUnit(e.target.value as PotassiumUnit)}>
          <option value="mmol/L">mmol/L</option><option value="mEq/L">mEq/L</option><option value="other">{copy.unitOther}</option>
        </select></label>
        <label className="text-sm">{copy.lower}<input className={field} inputMode="decimal" data-testid="potassium-lower" value={lower} onChange={(e) => setLower(e.target.value)} /></label>
        <label className="text-sm">{copy.upper}<input className={field} inputMode="decimal" data-testid="potassium-upper" value={upper} onChange={(e) => setUpper(e.target.value)} /></label>
        {population === 'pediatric' && <label className="text-sm">{copy.weight}<input className={field} inputMode="decimal" data-testid="potassium-weight" value={weightKg} onChange={(e) => setWeight(e.target.value)} /></label>}
        <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" data-testid="potassium-doubtful" checked={doubtful} onChange={(e) => setDoubtful(e.target.checked)} />{copy.doubtful}</label>
      </div>
      {result && <div className="mt-3" role="status" data-testid="potassium-result" data-kind={result.kind}>
        {result.kind === 'invalid' && <p className="font-semibold text-danger">{result.issue === 'unit' ? copy.invalidUnit : result.issue === 'value' ? copy.invalidValue : copy.invalidInterval}</p>}
        {result.kind === 'normal' && <p className="font-semibold">{copy.normal}</p>}
        {(result.kind === 'hypo' || result.kind === 'hyper') && <>
          <p className="text-base font-bold" data-testid="potassium-direction">{result.kind === 'hypo' ? copy.hypo : copy.hyper}</p>
          {result.kind === 'hyper' && result.ukkaSevere && <p className="font-semibold" data-testid="potassium-ukka">{copy.ukka}</p>}
          {result.kind === 'hypo' && <p className="text-sm" data-testid="potassium-severity">{copy.severity}</p>}
          {result.doubtful && <p className="text-sm font-semibold text-amber-800" data-testid="potassium-doubtful-note">{copy.doubtfulNote}</p>}
          {result.missing.includes('weight') && <p className="font-semibold text-danger" data-testid="potassium-no-weight">{copy.noWeight}</p>}
          <p className="mt-2 text-sm font-semibold">{copy.missingTitle}</p>
          <ul className="list-disc ps-5 text-sm" data-testid="potassium-missing">{result.missing.map((item) => <li key={item} data-item={item}>{copy[ITEM_KEY[item]!]}</li>)}</ul>
          <h3 className="mt-3 font-bold">{copy.blocksTitle}</h3>
          {blocks ? <>
            {blocks.draft && <p className="text-xs text-muted" data-testid="potassium-draft-tag">{copy.draftTag}</p>}
            <ol className="mt-1 space-y-2 text-sm leading-relaxed" data-testid="potassium-blocks">{blocks.texts.map((text, i) => <li key={i} className="border-s-2 border-sky-200 ps-3"><InlineSource text={text} /></li>)}</ol>
          </> : <p className="text-sm font-semibold" data-testid="potassium-blocks-pending">{copy.blocksPending}</p>}
        </>}
      </div>}
    </section>
  );
}
