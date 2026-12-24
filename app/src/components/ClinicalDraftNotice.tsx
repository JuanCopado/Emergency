import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { languageEntry } from '../i18n';
import { activeLanguage, draftCopy, fillCopy } from '../i18n/draftCopy';
import { setInfusionSourceVisible, useInfusionDraft, useInfusionSourceVisible } from '../i18n/infusionTexts';
import { Icon } from './Icon';

/** Shown once per screen that uses ClinicalText, in every language but English (the source). */
export function ClinicalDraftNotice() {
  const { i18n } = useTranslation();
  const lang = activeLanguage(i18n.resolvedLanguage);
  const { date } = useInfusionDraft(lang);
  const showSource = useInfusionSourceVisible();
  useEffect(() => () => setInfusionSourceVisible(false), []);
  if (lang === 'en') return null;
  const copy = draftCopy(lang);
  const entry = languageEntry(lang);
  return (
    <aside role="note" data-testid="clinical-draft-notice" lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'} className="rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
      <p className="flex gap-2 font-semibold"><Icon name="globe" size={18} className="mt-0.5 shrink-0" /><span>{copy.pendingDraft}</span></p>
      {date && <p className="mt-1 text-xs text-muted">{fillCopy(copy.draftMeta, { date })}</p>}
      <button type="button" data-testid="clinical-source-toggle" className="no-print mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" aria-pressed={showSource} onClick={() => setInfusionSourceVisible(!showSource)}>
        {showSource ? copy.hideSource : fillCopy(copy.showSource, { language: 'English' })}
      </button>
    </aside>
  );
}
