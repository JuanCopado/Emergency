import table from './directAccessCopy.json';

/** Interface copy of the direct-access flow (#209). Non-clinical text only; plans and treatments are never translated here. */
export type CoveredLang = 'es' | 'pt' | 'en';
export const COVERED_LANGS: readonly CoveredLang[] = ['es', 'pt', 'en'];
export const HTML_LANG: Record<CoveredLang, string> = { es: 'es', pt: 'pt-PT', en: 'en' };
export type CopyKey = keyof typeof table.es;
export const baseLang = (code?: string) => ((code ?? '').split('-')[0] ?? '').toLowerCase();
/** Returns the covered language for a locale, or null: uncovered locales never fall back silently. */
export const coveredLang = (code?: string): CoveredLang | null => {
  const base = baseLang(code);
  return (COVERED_LANGS as readonly string[]).includes(base) ? base as CoveredLang : null;
};
export type Copy = (key: CopyKey, values?: Record<string, string | number>) => string;
export function copyFor(lang: CoveredLang): Copy {
  const strings = table[lang] as Record<CopyKey, string>;
  return (key, values) => strings[key].replace(/{{(\w+)}}/g, (token, name: string) => String(values?.[name] ?? token));
}
export const copyTable = table as Record<CoveredLang, Record<CopyKey, string>>;
