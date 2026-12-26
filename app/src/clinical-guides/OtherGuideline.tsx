import { useId, useState, type ReactNode } from 'react';
import { languageEntry } from '../i18n';
import copyTable from './guideLanguageCopy.json';
import type { GuidelineGroup } from './guidelineGroups';

type Copy = (typeof copyTable)['es'];

/**
 * A guideline that was not selected: boxed apart from the selected one and folded on screen. Its name and the warning not to
 * mix both are always in view. On paper it is printed unfolded, inside its box, so nothing is missing without notice.
 */
export function OtherGuideline({ group, lang, startOpen = false, children }: { group: GuidelineGroup; lang: string; startOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const contentId = useId();
  const copy: Copy = (copyTable as Record<string, Copy>)[lang] ?? copyTable.en;
  const entry = languageEntry(lang);
  const fill = (text: string) => text.replace('{{guideline}}', group.guideline).replace('{{selected}}', group.selected);
  return (
    <section className="mt-6 rounded-xl border-2 border-dashed border-amber-600 p-3" data-testid="other-guideline" data-guideline={group.guideline}>
      <div lang={entry?.htmlLang ?? lang} dir={entry?.dir ?? 'ltr'}>
        <h3 className="break-after-avoid text-base font-bold">{fill(copy.otherGuideline)}</h3>
        <button type="button" className="no-print mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm underline" aria-expanded={open} aria-controls={contentId} data-testid="other-guideline-toggle" onClick={() => setOpen(!open)}>{fill(open ? copy.hideOther : copy.showOther)}</button>
      </div>
      <div id={contentId} className={open ? 'mt-3' : 'mt-3 hidden print:block'} data-testid="other-guideline-content">{children}</div>
    </section>
  );
}
