import { useTranslation } from 'react-i18next';
import localizedCopy from './integrationCopy.locales.json';

type Copy = typeof localizedCopy.es;
/** The 14 interface languages. es/en/pt/zh are maintained; the other ten are machine drafts (see languages.json) and are never presented as validated. */
export type IntegrationLanguage = 'es' | 'en' | 'pt' | 'zh' | 'fr' | 'de' | 'it' | 'ru' | 'ja' | 'ko' | 'hi' | 'tr' | 'id' | 'ar';
export const INTEGRATION_COPY: Record<IntegrationLanguage, Copy> = localizedCopy as Record<IntegrationLanguage, Copy>;
export function useIntegrationCopy(): Copy {
  const { i18n } = useTranslation();
  return INTEGRATION_COPY[i18n.resolvedLanguage as keyof typeof INTEGRATION_COPY] ?? INTEGRATION_COPY.en;
}
export const fillCopy = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''));
