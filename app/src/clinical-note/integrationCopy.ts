import { useTranslation } from 'react-i18next';
import localizedCopy from './integrationCopy.locales.json';

type Copy = typeof localizedCopy.es;
export const INTEGRATION_COPY: Record<'es' | 'en' | 'pt' | 'zh', Copy> = localizedCopy;
export function useIntegrationCopy(): Copy {
  const { i18n } = useTranslation();
  return INTEGRATION_COPY[i18n.resolvedLanguage as keyof typeof INTEGRATION_COPY] ?? INTEGRATION_COPY.en;
}
export const fillCopy = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''));
