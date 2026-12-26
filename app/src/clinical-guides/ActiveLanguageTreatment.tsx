import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY, languageEntry } from '../i18n';
import { writeStorage } from '../lib/storage';
import type { CanonicalGuide } from './canonical';
import copyTable from './guideLanguageCopy.json';
import { canonicalBlocks, guideLanguageState, useTranslationCatalog } from './guideLanguage';
import { guidelineGroup } from './guidelineGroups';
import { InlineSource } from './InlineSource';
import { OtherGuideline } from './OtherGuideline';

type Copy = (typeof copyTable)['es'];
const fill = (text: string, values: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');

type PartialRow = { index: number; text: string } | { index: number; text: null; sources: string[] };
/** Identifier that opens a canonical block ("**3G-CA20 | ERC 2025 | …"), when it has one. */
const blockIds = (sources: string[]) => sources.flatMap((text) => text.match(/^(?:Other guideline position \([^)]*\): )?\*\*(\d[A-Z]-[A-Z]+\d+) \|/)?.[1] ?? []);
/** Canonical order kept; consecutive untranslated blocks share one marker at the place where they belong. */
function partialRows(blocks: { source: string; text: string | null; index: number }[]): PartialRow[] {
  const rows: PartialRow[] = [];
  blocks.forEach(({ source, text, index }) => {
    const last = rows.at(-1);
    if (text !== null) rows.push({ index, text });
    else if (last && last.text === null) last.sources.push(source);
    else rows.push({ index, text: null, sources: [source] });
  });
  return rows;
}

/** Issue #209: the treatment block of a guide in the active language, with its real coverage state and no silent fallback. */
export function ActiveLanguageTreatment({ guide, lang, source, sourceLanguage }: { guide: CanonicalGuide; lang: string; source?: ReactNode; sourceLanguage?: string }) {
  const { i18n } = useTranslation();
  // The choice to read another language belongs to one guide in one active language; it never carries over to another.
  const [sourceFor, setSourceFor] = useState('');
  const [untranslatedFor, setUntranslatedFor] = useState('');
  useTranslationCatalog();
  const state = guideLanguageState(guide, lang, sourceLanguage);
  const copy: Copy = (copyTable as Record<string, Copy>)[lang] ?? copyTable.en;
  const entry = languageEntry(lang);
  const sourceEntry = languageEntry(state.sourceLanguage);
  const language = entry?.label ?? lang;
  const sourceLabel = sourceEntry?.label ?? state.sourceLanguage;
  const switchToSource = () => { void i18n.changeLanguage(state.sourceLanguage); writeStorage(LANG_STORAGE_KEY, state.sourceLanguage); };
  if (state.reason === 'source_language') {
    return <p className="my-2 text-xs font-semibold text-emerald-800" data-testid="guide-locale-treatment" data-coverage="complete" data-reason={state.reason}>{copy.completeSource}</p>;
  }
  const selection = `${guide.id}/${lang}`;
  const showSource = sourceFor === selection;
  const showUntranslated = untranslatedFor === selection;
  const toggleUntranslated = () => setUntranslatedFor(showUntranslated ? '' : selection);
  const untranslatedId = `untranslated-${guide.id}`;
  const missing = state.partial?.filter((block) => block.text === null).length ?? 0;
  // Block indices are the canonical ones, translated or not, so the group is always found in the canonical text.
  const group = guidelineGroup(guide.id, canonicalBlocks(guide.sectionBody));
  const inOther = (index: number) => group !== null && index >= group.start && index < group.end;
  const partial = state.partial?.map((block, index) => ({ ...block, index }));
  const partialList = (blocks: NonNullable<typeof partial>) => partialRows(blocks).map((row) => row.text !== null
    ? <li key={row.index} className="border-s-2 border-sky-200 ps-3" style={{ unicodeBidi: 'isolate' }}><InlineSource text={row.text} /></li>
    : <li key={row.index} className="rounded-lg border-2 border-amber-600 bg-amber-50 p-3 text-amber-950" data-testid="guide-locale-missing" data-count={row.sources.length}>
      <p className="text-base font-bold"><span aria-hidden="true">⚠ </span>{fill(copy.missingHere, { count: String(row.sources.length) })}</p>
      {/* Canonical identifiers are the same in every language: they tell the reader, also on paper, what to look up. */}
      {blockIds(row.sources).length > 0 && <p className="mt-1 text-xs" dir="ltr" data-testid="guide-locale-missing-ids">{blockIds(row.sources).join(', ')}</p>}
      <button type="button" className="no-print mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-amber-700 px-3 text-sm underline" aria-expanded={showUntranslated} data-testid="guide-locale-show-here" onClick={toggleUntranslated}>{fill(showUntranslated ? copy.hideMissing : copy.showMissing, { language: sourceLabel })}</button>
      {showUntranslated && <div className="mt-1 space-y-2" lang={sourceEntry?.htmlLang ?? state.sourceLanguage} dir={sourceEntry?.dir ?? 'ltr'} data-testid="guide-locale-untranslated">
        {row.sources.map((text, i) => <p key={i}><InlineSource text={text} /></p>)}
      </div>}
    </li>);
  // Every block is in the active language: a line that opens with "PA-01" or "ESGE" must still read right-to-left in Arabic.
  const fullList = (state.blocks ?? []).map((block, i) => <li key={i} className="border-s-2 border-sky-200 ps-3" style={{ unicodeBidi: 'isolate' }}><InlineSource text={block} /></li>);
  const notice = state.coverage === 'blocked' ? copy.blocked : state.coverage === 'partial' ? copy.partial : state.reason === 'draft' ? copy.pendingDraft : state.coverage === 'complete' ? copy.completeReviewed : copy.pendingMissing;
  const tone = state.coverage === 'complete' ? 'border-emerald-700' : state.coverage === 'blocked' ? 'border-danger' : 'border-amber-600';
  return (
    <section className={`my-4 rounded-xl border-2 ${tone} p-4`} data-testid="guide-locale-treatment" data-coverage={state.coverage} data-reason={state.reason} lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'}>
      <h2 className="text-lg font-bold">{fill(copy.heading, { language })}</h2>
      <p className="mt-1 font-semibold" role={state.coverage === 'complete' ? undefined : 'status'} data-testid="guide-locale-notice">{fill(notice, { language: state.partial ? sourceLabel : language, missing: String(missing), total: String(state.partial?.length ?? 0) })}</p>
      {state.partial && <>
        <button type="button" className="no-print mt-3 inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" aria-expanded={showUntranslated} aria-controls={untranslatedId} data-testid="guide-locale-show-untranslated" onClick={toggleUntranslated}>{fill(showUntranslated ? copy.hideMissing : copy.showMissing, { language: sourceLabel })}</button>
        <p className="mt-1 text-xs text-muted" data-testid="guide-locale-draft-meta">{fill(copy.draftMeta, { date: state.date ?? '' })}</p>
        <ol id={untranslatedId} className="mt-3 space-y-2 text-sm leading-relaxed" data-testid="guide-locale-blocks">
          {partialList(partial!.filter((block) => !inOther(block.index)))}
        </ol>
        {/* A gap must stay in view: the other guideline opens by itself when some of it has no translation. */}
        {group && <OtherGuideline key={selection} group={group} lang={lang} startOpen={partial!.some((block) => inOther(block.index) && block.text === null)}>
          <ol className="space-y-2 text-sm leading-relaxed" data-testid="guide-locale-other-blocks">{partialList(partial!.filter((block) => inOther(block.index)))}</ol>
        </OtherGuideline>}
      </>}
      {state.blocks && state.coverage !== 'blocked' && <>
        {state.reason === 'draft' && <p className="mt-1 text-xs text-muted" data-testid="guide-locale-draft-meta">{fill(copy.draftMeta, { date: state.date ?? '' })}</p>}
        <ol className="mt-3 space-y-2 text-sm leading-relaxed" data-testid="guide-locale-blocks">
          {fullList.filter((_, i) => !inOther(i))}
        </ol>
        {group && <OtherGuideline key={selection} group={group} lang={lang}>
          <ol className="space-y-2 text-sm leading-relaxed" data-testid="guide-locale-other-blocks">{fullList.slice(group.start, group.end)}</ol>
        </OtherGuideline>}
      </>}
      {state.coverage !== 'complete' && <div className="no-print mt-3 flex flex-wrap gap-2">
        <button type="button" className="inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" data-testid="guide-locale-switch" onClick={switchToSource}>{fill(copy.switchTo, { language: sourceLabel })}</button>
        {source && !state.blocks?.length && <button type="button" className="inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" aria-expanded={showSource} data-testid="guide-locale-show-source" onClick={() => setSourceFor(showSource ? '' : selection)}>{showSource ? copy.hideSource : fill(copy.showSource, { language: sourceLabel })}</button>}
      </div>}
      {source && showSource && <div className="mt-3" data-testid="guide-locale-source"><h3 className="text-sm font-bold">{fill(copy.sourceHeading, { language: sourceLabel })}</h3>{source}</div>}
    </section>
  );
}
