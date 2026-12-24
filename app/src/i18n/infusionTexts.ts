import { useEffect, useSyncExternalStore } from 'react';
import esPt from './infusionReferences.json';

/**
 * Clinical texts of the infusion calculator and drug sheets in every active language (owner decision, 22/12/2026).
 * Same contract as the guide drafts: a translation is a machine draft without medical review, it is labelled as such, and
 * it is withheld when its source text changed or its numbers no longer match. The English text is never shown as if it
 * were translated: it appears only when the user asks for it.
 */
type DraftFile = { review: 'machine_draft_unreviewed'; date: string; texts: Record<string, string> };
export type InfusionText =
  | { state: 'source'; text: string }
  | { state: 'draft'; text: string }
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'blocked' };

const ES_PT_DATE = '2026-12-22';
const pairs = esPt as Record<string, string[]>;
const fromPairs = (index: number): DraftFile => ({
  review: 'machine_draft_unreviewed',
  date: ES_PT_DATE,
  texts: Object.fromEntries(Object.entries(pairs).map(([source, translations]) => [source, translations[index] ?? ''])),
});

// Each language is its own chunk, precached by the PWA, so the main bundle does not carry the other languages.
const loaders = import.meta.glob<DraftFile>('./infusionTexts/*.json', { import: 'default' });
const files: Record<string, DraftFile> = { es: fromPairs(0), pt: fromPairs(1) };
const failed = new Set<string>();
const pendingLoads = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let revision = 0;
const notify = () => { revision += 1; listeners.forEach((listener) => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const infusionDraftLanguages = (): string[] =>
  [...Object.keys(files), ...Object.keys(loaders).map((path) => path.replace(/^.*\/(.+)\.json$/, '$1'))].filter((code, i, all) => all.indexOf(code) === i).sort();

export function loadInfusionDraft(lang: string): Promise<void> {
  const load = loaders[`./infusionTexts/${lang}.json`];
  if (files[lang] || !load) return Promise.resolve();
  const running = pendingLoads.get(lang);
  if (running) return running;
  failed.delete(lang);
  const started = load()
    .then((file) => { files[lang] = file; failed.delete(lang); }, () => { failed.add(lang); })
    .then(() => { pendingLoads.delete(lang); notify(); });
  pendingLoads.set(lang, started);
  return started;
}

const NUM = String.raw`\d+(?:\.\d+)?`;
const UNIT = String.raw`(?:(?:µg|ng|mg|mL|kcal|kg|g|L|U|mmHg)(?:/(?:kg|min|h|mL|L|m2))*|min|h|%)`;
/** The word for insulin-type "units" in each language; every other unit keeps its international symbol. */
const UNITS_WORD = /(?<![\p{L}\p{M}])(?:units?|UI|unidade?s?|unités?|Einheit(?:en)?|unità|единиц[аы]?|ünite)(?![\p{L}\p{M}])|单位|単位|단위|यूनिट/gu;

/**
 * Every number of a text with its unit, in reading order per unit. Two texts with the same result state the same values,
 * with the same units, in the same order. It does not prove clinical equivalence (negation, drug, population), and it does
 * not compare the order between different units, because word order changes with the language: that is for the reader.
 */
export function doseSignature(text: string, language: 'en' | 'draft'): string {
  // Native digits (٥, ५) are never read as numbers here, so a text that has them must not pass as equal.
  if (/(?![0-9])\p{Nd}/u.test(text)) return `native digits: ${text}`;
  // A decimal without its leading zero (.5) is easy to misread, so it is never accepted.
  if (/(?<![\p{L}\p{N}.,])[.,]\d/u.test(text)) return `bare decimal: ${text}`;
  let plain = text.replace(/doi:[\s\u200e]*10\.\S+/gi, ' ').replace(/\u200e/g, '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[–−]/g, '-').replace(/m²/g, 'm2').replace(/μ/g, 'µ').replace(/ {2,}/g, ' ');
  plain = language === 'en'
    ? plain.replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    : plain.replace(/(?<![\d.,])(\d{1,3}) (?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
  plain = plain
    .replace(/\b(?:microgram(?:s|os?|as?)?|mcg)\b/gi, 'µg')
    .replace(/(\d)-(?=(?:minutes?|hours?)\b)/g, '$1 ')
    .replace(/\bminut(?:es?|os?)\b/gi, 'min')
    .replace(/\b(?:hours?|horas?)\b/gi, 'h')
    .replace(/mm Hg/g, 'mmHg')
    .replace(/(?<![\p{L}])ml(?![\p{L}])/gu, 'mL')
    .replace(UNITS_WORD, 'U')
    .replace(new RegExp(`%(${NUM})`, 'g'), '$1%');
  const values = new Map<string, string[]>();
  for (const match of plain.matchAll(new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}_.])(-?${NUM}(?:-${NUM})?)\s?(${UNIT})?(?![A-Za-zÀ-ɏ0-9])`, 'gu'))) {
    const unit = match[2] ?? '';
    values.set(unit, [...(values.get(unit) ?? []), match[1]!]);
  }
  const comparators = (plain.replace(/->/g, ' ').replace(/<-/g, '←').match(/<=|>=|[<>≤≥←]/g) ?? []).map((sign) => sign.replace('<=', '≤').replace('>=', '≥'));
  if (comparators.length) values.set('comparators', comparators);
  return [...values.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([unit, list]) => `${unit}:${list.join(',')}`).join(' | ');
}

const checked = new Map<string, boolean>();
function sameDoses(source: string, translation: string): boolean {
  const key = `${source}\u0000${translation}`;
  let result = checked.get(key);
  if (result === undefined) { result = doseSignature(source, 'en') === doseSignature(translation, 'draft'); checked.set(key, result); }
  return result;
}

export function infusionText(source: string, lang: string): InfusionText {
  if (lang === 'en') return { state: 'source', text: source };
  const file = files[lang];
  if (!file) return failed.has(lang) || !loaders[`./infusionTexts/${lang}.json`] ? { state: 'missing' } : { state: 'loading' };
  const translation = Object.hasOwn(file.texts, source) ? file.texts[source] : undefined;
  if (!translation?.trim()) return { state: 'missing' };
  return sameDoses(source, translation) ? { state: 'draft', text: translation } : { state: 'blocked' };
}

/** Loads the draft of the language in use and re-renders when it arrives. */
export function useInfusionDraft(lang: string): { date?: string } {
  useSyncExternalStore(subscribe, () => revision, () => revision);
  useEffect(() => { void loadInfusionDraft(lang); }, [lang]);
  return files[lang] ? { date: files[lang].date } : {};
}

let sourceVisible = false;
/** "Show the English original" applies to every clinical text on screen; it is off by default and never stored. */
export function setInfusionSourceVisible(visible: boolean): void {
  if (sourceVisible !== visible) { sourceVisible = visible; notify(); }
}
export function useInfusionSourceVisible(): boolean {
  return useSyncExternalStore(subscribe, () => sourceVisible, () => sourceVisible);
}
