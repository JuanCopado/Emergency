import { LANGUAGES } from '../i18n';
import type copy from './textWorkspaceReview.locales.json';

type Active = keyof typeof copy;
export type DocumentLanguage = Exclude<Active, 'pt' | 'es'> | 'pt-PT' | 'es-ES';

export function documentLanguage(code: string | undefined): DocumentLanguage {
  if (!LANGUAGES.some(entry => entry.code === code)) throw new Error('Unknown document language');
  return (code === 'pt' ? 'pt-PT' : code === 'es' ? 'es-ES' : code) as DocumentLanguage;
}
