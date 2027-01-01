import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

/**
 * Pending clinical validation, shown the same way on every screen and every viewport. It is part of the sticky
 * header so it never scrolls out of sight. It states the status only: it neither promotes nor changes any content.
 */
export function ValidationStrip() {
  const { t } = useTranslation();
  return (
    <div role="note" aria-label={t('draft.title')} data-testid="validation-strip" className="ux-strip border-t border-warn/30 bg-warn-bg">
      <div className="ux-strip-inner mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-4 py-1 text-[11px] font-bold leading-snug text-warn sm:px-6 sm:text-xs">
        <Icon name="alert" size={14} className="shrink-0" />
        <span>{t('draft.short')}</span>
        <Link to="/about" className="relative ms-auto inline-flex min-h-6 items-center underline underline-offset-2 after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-['']">{t('draft.more')}</Link>
      </div>
    </div>
  );
}
