import copyTable from '../clinical-guides/guideLanguageCopy.json';
import { languageEntry } from '.';

type Copy = (typeof copyTable)['es'];
/** Coverage notices already used by the guides, in the 14 languages. */
export const draftCopy = (lang: string): Copy => (copyTable as Record<string, Copy>)[lang] ?? copyTable.en;
export const fillCopy = (text: string, values: Record<string, string>): string => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
export const activeLanguage = (code: string | undefined): string => languageEntry(code)?.code ?? 'en';
