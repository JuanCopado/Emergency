import { useTranslation } from 'react-i18next';
import copy from './referencesChrome.locales.json';

type Chrome = typeof copy.es;
/** Interface labels of the reference lists. Clinical content itself stays in its source language. */
export function useReferencesChrome(): Chrome {
  const { i18n } = useTranslation();
  return copy[i18n.resolvedLanguage as keyof typeof copy] ?? copy.en;
}
