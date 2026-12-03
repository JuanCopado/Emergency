import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { readStorage } from '../lib/storage';
import manifest from './locales/languages.json';

/**
 * Language registry. A new language is added by dropping `<code>.json` (and optionally
 * `<code>.clinical.json`) into ./locales and one entry into locales/languages.json:
 * no other source file needs editing.
 *  - scope "full": complete interface + reviewed clinical interface copy.
 *  - scope "ui_subset": interface chrome only; every other key falls back to the reviewed
 *    English master (clinical content, doses, alerts are NEVER machine-translated here).
 */
export type LanguageEntry = {
  code: string;
  label: string;
  htmlLang: string;
  intl: string;
  dir: 'ltr' | 'rtl';
  scope: 'full' | 'ui_subset';
  review: 'maintained' | 'clinically_reviewed' | 'machine_draft_unreviewed';
};
export const LANGUAGES: readonly LanguageEntry[] = manifest as LanguageEntry[];
export type LangCode = string;
export const DEFAULT_LANG: LangCode = 'es';
export const FALLBACK_LANG: LangCode = 'en';
export const LANG_STORAGE_KEY = 'emergency.lang';

export function isLang(x: unknown): x is LangCode {
  return LANGUAGES.some((l) => l.code === x);
}

export function intlLocale(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.intl ?? 'en-GB';
}

type Tree = Record<string, unknown>;
const modules = import.meta.glob<Tree>('./locales/*.json', { eager: true, import: 'default' });
const pick = (file: string): Tree | undefined => modules[`./locales/${file}.json`];
/** Clinical interface copy of a language is loaded only once the manifest says it was reviewed; a dropped file never activates itself. */
export const clinicalResourceAllowed = (entry: Pick<LanguageEntry, 'review'>): boolean => entry.review !== 'machine_draft_unreviewed';
export const resources: Record<string, { translation: Tree; clinicalUi?: Tree }> = Object.fromEntries(
  LANGUAGES.map((l) => [l.code, { translation: pick(l.code) ?? {}, ...(clinicalResourceAllowed(l) && pick(`${l.code}.clinical`) ? { clinicalUi: pick(`${l.code}.clinical`) } : {}) }]),
);

export function languageEntry(code: string | undefined): LanguageEntry | undefined {
  const base = (code ?? '').split('-')[0];
  return LANGUAGES.find((l) => l.code === code || l.code === base);
}
export function textDirection(code: string | undefined): 'ltr' | 'rtl' {
  return languageEntry(code)?.dir ?? 'ltr';
}
export function isUnreviewedLanguage(code: string | undefined): boolean {
  const e = languageEntry(code);
  return !!e && e.review === 'machine_draft_unreviewed';
}

const requestedReviewLanguage = import.meta.env.DEV && typeof window!=='undefined' ? new URLSearchParams(window.location.search).get('reviewLang') : null;
const stored = requestedReviewLanguage!==null && ['pt','es','en','zh'].includes(requestedReviewLanguage) ? requestedReviewLanguage : readStorage(LANG_STORAGE_KEY);
void i18n.use(initReactI18next).init({
  resources,
  lng: isLang(stored) ? stored : DEFAULT_LANG,
  fallbackLng: FALLBACK_LANG,
  supportedLngs: LANGUAGES.map((l) => l.code),
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
