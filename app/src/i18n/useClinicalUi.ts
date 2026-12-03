import frGuideUi from '../clinical-guides/guideUi.fr.json';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** Static interface copy only. Never sends case data to a translation service. */
export function useClinicalUi() {
  const { t, i18n } = useTranslation('clinicalUi');
  return useCallback((source: string, values?: Record<string, string | number>) =>
    i18n.resolvedLanguage==='fr' && Object.hasOwn(frGuideUi,source)
      ? frGuideUi[source as keyof typeof frGuideUi].replace(/{{(\w+)}}/g,(token,key:string)=>String(values?.[key]??token))
      : t(source, { ...values, keySeparator: false, nsSeparator: false, defaultValue: source }), [t,i18n.resolvedLanguage]);
}
