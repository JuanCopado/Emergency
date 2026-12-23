import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY, languageEntry } from '../i18n';
import { writeStorage } from '../lib/storage';
import type { CanonicalGuide } from './canonical';
import copyTable from './guideLanguageCopy.json';
import { guideLanguageState, useTranslationCatalog } from './guideLanguage';
import { InlineSource } from './InlineSource';

type Copy = (typeof copyTable)['es'];
const fill = (text: string, values: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');

/** Issue #209: the treatment block of a guide in the active language, with its real coverage state and no silent fallback. */
export function ActiveLanguageTreatment({ guide, lang, source, sourceLanguage }: { guide: CanonicalGuide; lang: string; source?: ReactNode; sourceLanguage?: string }) {
  const { i18n } = useTranslation();
  const [showSource, setShowSource] = useState(false);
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
  const notice = state.coverage === 'blocked' ? copy.blocked : state.reason === 'draft' ? copy.pendingDraft : state.coverage === 'complete' ? copy.completeReviewed : copy.pendingMissing;
  const tone = state.coverage === 'complete' ? 'border-emerald-700' : state.coverage === 'blocked' ? 'border-danger' : 'border-amber-600';
  return (
    <section className={`my-4 rounded-xl border-2 ${tone} p-4`} data-testid="guide-locale-treatment" data-coverage={state.coverage} data-reason={state.reason} lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'}>
      <h2 className="text-lg font-bold">{fill(copy.heading, { language })}</h2>
      <p className="mt-1 font-semibold" role={state.coverage === 'complete' ? undefined : 'status'} data-testid="guide-locale-notice">{fill(notice, { language })}</p>
      {state.blocks && state.coverage !== 'blocked' && <>
        {state.reason === 'draft' && <p className="mt-1 text-xs text-muted" data-testid="guide-locale-draft-meta">{fill(copy.draftMeta, { date: state.date ?? '' })}</p>}
        <ol className="mt-3 space-y-2 text-sm leading-relaxed" data-testid="guide-locale-blocks">
          {/* Every block is in the active language: a line that opens with "PA-01" or "ESGE" must still read right-to-left in Arabic. */}
          {state.blocks.map((block, i) => <li key={i} className="border-s-2 border-sky-200 ps-3" style={{ unicodeBidi: 'isolate' }}><InlineSource text={block} /></li>)}
        </ol>
      </>}
      {state.coverage !== 'complete' && <div className="no-print mt-3 flex flex-wrap gap-2">
        <button type="button" className="inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" data-testid="guide-locale-switch" onClick={switchToSource}>{fill(copy.switchTo, { language: sourceLabel })}</button>
        {source && !state.blocks?.length && <button type="button" className="inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" aria-expanded={showSource} data-testid="guide-locale-show-source" onClick={() => setShowSource(!showSource)}>{showSource ? copy.hideSource : fill(copy.showSource, { language: sourceLabel })}</button>}
      </div>}
      {source && showSource && <div className="mt-3" data-testid="guide-locale-source"><h3 className="text-sm font-bold">{fill(copy.sourceHeading, { language: sourceLabel })}</h3>{source}</div>}
    </section>
  );
}
