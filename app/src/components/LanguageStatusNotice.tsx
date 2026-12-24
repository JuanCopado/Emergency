import { useTranslation } from 'react-i18next';
import { isUnreviewedLanguage } from '../i18n';

/** Shown for interface languages whose translation is a machine draft: alerts and untranslated clinical content stay in English. */
export function LanguageStatusNotice() {
  const { t, i18n } = useTranslation();
  if (!isUnreviewedLanguage(i18n.resolvedLanguage ?? i18n.language)) return null;
  return (
    <aside role="note" data-testid="language-status-notice" className="mb-4 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
      <p className="font-semibold">{t('languageStatus.title')}</p>
      <p className="mt-1">{t('languageStatus.body')}</p>
    </aside>
  );
}
