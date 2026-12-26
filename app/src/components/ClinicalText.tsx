import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { languageEntry } from '../i18n';
import { activeLanguage, draftCopy, fillCopy } from '../i18n/draftCopy';
import { infusionText, useInfusionDraft, useInfusionSourceVisible } from '../i18n/infusionTexts';

/** `backtick` module references become <code>. */
function Parts({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`)/g).map((p, i) => p.startsWith('`') && p.endsWith('`')
    ? <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.85em]">{p.slice(1, -1)}</code>
    : <Fragment key={i}>{p}</Fragment>)}</>;
}
const Source = ({ text }: { text: string }) => (
  <span lang="en" dir="ltr" data-testid="clinical-text-source" className="mt-1 block border-s-2 border-border ps-2 text-start text-[0.92em] text-muted"><Parts text={text} /></span>
);
/** Visible label of the English original, in the active language, next to every original on screen. */
const SourceLabel = ({ lang }: { lang: string }) => (
  <span className="mt-1 block text-xs font-semibold text-muted" data-testid="clinical-text-source-label">{fillCopy(draftCopy(lang).sourceHeading, { language: 'English' })}</span>
);

/**
 * A clinical text of the calculator or drug sheet in the active language. The page shows ClinicalDraftNotice once.
 * No silent fallback: without a usable draft it says so in the active language and offers the English original on request.
 */
export function ClinicalText({ text, className = '' }: { text: string; className?: string }) {
  const { i18n } = useTranslation();
  const lang = activeLanguage(i18n.resolvedLanguage);
  const [asked, setAsked] = useState(false);
  const allSources = useInfusionSourceVisible();
  useInfusionDraft(lang);
  const result = infusionText(text, lang);
  if (result.state === 'source') return <span lang="en" dir="ltr" className={className}><Parts text={text} /></span>;
  const entry = languageEntry(lang);
  if (result.state === 'draft') {
    return (
      <span className={className} data-testid="clinical-text" data-state="draft">
        <span lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'}><Parts text={result.text} /></span>
        {allSources && <><SourceLabel lang={lang} /><Source text={text} /></>}
      </span>
    );
  }
  if (result.state === 'loading') return <span className={className} aria-busy="true" data-testid="clinical-text" data-state="loading">…</span>;
  const copy = draftCopy(lang);
  const visible = asked || allSources;
  return (
    <span className={className} data-testid="clinical-text" data-state={result.state}>
      <span className="font-semibold text-warn">{fillCopy(result.state === 'blocked' ? copy.blocked : copy.pendingMissing, { language: entry?.label ?? lang })}</span>{' '}
      {!allSources && <button type="button" className="min-h-[44px] underline" aria-expanded={visible} onClick={() => setAsked(!asked)}>{visible ? copy.hideSource : fillCopy(copy.showSource, { language: 'English' })}</button>}
      {visible && <><SourceLabel lang={lang} /><Source text={text} /></>}
    </span>
  );
}
