import { useSyncExternalStore } from 'react';
import type { CanonicalGuide } from './canonical';
import { sourceTargets } from './inlineSourceParts';

/**
 * Issue #209 (owner, 07/12/2026): the treatment of a guide follows the ACTIVE language of Emergency.
 * Coverage per (guide, language) is one of four states, never inferred from the UI language scope:
 *  - complete: canonical text in that language, or a translation with a recorded clinical review;
 *  - pending: no verified complete treatment in that language (a machine draft may exist and is labelled);
 *  - partial (owner, 23/12/2026, #209/8018410592): the source only GAINED blocks. Every drafted block is still in it, word for word
 *    and in order; the new ones have no translation and are reported in place, never omitted silently. `blocks` stays undefined,
 *    so a consumer that needs the whole treatment (potassium check) keeps treating the draft as unavailable.
 *  - blocked: a draft exists but a block it translates changed or left the source, or its numbers/identifiers no longer match.
 * No silent fallback: text in another language is only shown when the user chooses it.
 */
export type Coverage = 'complete' | 'pending' | 'partial' | 'blocked';
export type TranslationReview = 'machine_draft_unreviewed' | 'clinically_reviewed';
type TranslationLocale = { review: TranslationReview; translatedBy: string; date: string; reviewedBy: string | null; blocks: { source: string; text: string }[] };
/** `retired`: translations withdrawn by hand because their source block left the canon; each one keeps its hash, date and reason. */
export type TranslationFile = { guideId: string; sourcePath: string; sourceLanguage: string; retired?: { source: string; date: string; reason: string }[]; locales: Record<string, TranslationLocale> };
export type GuideLanguageState = {
  coverage: Coverage;
  reason: 'source_language' | 'reviewed' | 'draft' | 'draft_partial' | 'no_translation' | 'source_changed' | 'protected_tokens_mismatch';
  blocks?: string[];
  /** Only when coverage is 'partial': one entry per canonical block, in canonical order; `text` is null where no translation exists. */
  partial?: { source: string; text: string | null }[];
  date?: string;
  sourceLanguage: string;
};

// Each guide's drafts load as their own chunk (all precached by the PWA for offline use), so the growing catalog never pushes
// a bundle past the precache size limit. Until every file has loaded, a guide reads as having no translation: the treatment
// stays pending and no text in another language is shown (fail-safe; never a false "complete").
const loaders = import.meta.glob<TranslationFile>('./clinicalTranslations/*.json', { import: 'default' });
export const translationCatalog: Record<string, TranslationFile> = {};
let catalogLoaded = false;
const catalogListeners = new Set<() => void>();
export const translationCatalogReady: Promise<void> = Promise.all(
  Object.values(loaders).map((load) => load().then((file) => { translationCatalog[file.guideId] = file; })),
).then(() => { catalogLoaded = true; catalogListeners.forEach((listener) => listener()); });
const subscribeCatalog = (listener: () => void) => { catalogListeners.add(listener); return () => { catalogListeners.delete(listener); }; };
/** Re-renders the caller once the translation catalog has loaded. */
export function useTranslationCatalog(): boolean {
  return useSyncExternalStore(subscribeCatalog, () => catalogLoaded, () => catalogLoaded);
}

/** FNV-1a 32-bit over UTF-8; identical to the generator, used only to detect a changed canonical block. */
export function blockHash(text: string): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
export function canonicalBlocks(body: string): string[] {
  return body.trim().split(/\n(?=- )/).map((block) => block.trim().replace(/^- /, ''));
}
const NUM = String.raw`\d+(?:[.,]\d+)?`;
/** Language-invariant unit atoms; translated unit words (units, minutes, dose, day) stay outside this control (semantic review). */
const UNIT = String.raw`(?:mmol|mEq|mmHg|mcg|µg|ng|mg|kg|dL|mL|g|L|IU|min|h|%)(?:/(?:mmol|mEq|mcg|µg|ng|mg|kg|dL|mL|g|L|IU|min|h))*`;
const norm = (n: string) => n.replace(',', '.');
/**
 * Tokens that must survive translation unchanged: numbers (decimal comma or point), route identifiers in backticks,
 * value-unit pairs, signed values, operator-value-unit tuples and numeric ranges. Equal tokens do not prove clinical
 * equivalence (negations, populations, contraindications and translated unit words such as day/dose need semantic review).
 */
export function protectedTokens(text: string): string {
  const plain = text.replace(/\*\*/g, '').replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/[−‒]/g, '-').replace(/(\d)\s*(?:--|-|–|—)\s*(\d)/g, '$1-$2');
  const numbers = (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map(norm).sort();
  const routes = (text.match(/`([a-z0-9-]+)`/g) ?? []).sort();
  // The sign belongs to the value-unit tuple: '-2 mmol/L; 2 mg' must differ from '2 mmol/L; -2 mg'.
  const pairs = [...plain.matchAll(new RegExp(String.raw`(?:(?<![\w.,)\]-])(-))?(?<![\w.^])${NUM}(?:-${NUM})?\s?${UNIT}(?![A-Za-zÀ-ÿ0-9])`, 'g'))].map((m) => (m[1] ?? '') + norm(m[0].slice(m[1] ? 1 : 0).replace(/\s+/g, '').replace(',', '.'))).sort();
  const signed = [...plain.matchAll(new RegExp(String.raw`(?<![\w.,)\]-])-(${NUM})`, 'g'))].map((m) => '-' + norm(m[1]!)).sort();
  // Operator, value and unit are one tuple: '>5 mg; <5 g' must differ from '<5 mg; >5 g'.
  const operators = [...plain.matchAll(new RegExp(String.raw`([≤≥<>])\s?(-?${NUM})(?:\s?(${UNIT})(?![A-Za-zÀ-ÿ0-9]))?`, 'g'))].map((m) => m[1]! + norm(m[2]!) + (m[3] ?? '')).sort();
  const ranges = [...plain.matchAll(new RegExp(String.raw`(?<![\d.,^])${NUM}-${NUM}`, 'g'))].map((m) => m[0].replace(/,/g, '.')).sort();
  return [...numbers, '|', ...routes, '|', ...pairs, '|', ...signed, '|', ...operators, '|', ...ranges].join(' ');
}

/** `canonicalLanguage` overrides the source language for the few guides whose canonical section is written in Spanish. */
export function guideLanguageState(guide: Pick<CanonicalGuide, 'id' | 'sectionBody'>, lang: string, canonicalLanguage?: string): GuideLanguageState {
  const file = translationCatalog[guide.id];
  const sourceLanguage = canonicalLanguage ?? file?.sourceLanguage ?? 'en';
  if (lang === sourceLanguage) return { coverage: 'complete', reason: 'source_language', sourceLanguage };
  const entry = file?.locales[lang];
  if (!entry) return { coverage: 'pending', reason: 'no_translation', sourceLanguage };
  const source = canonicalBlocks(guide.sectionBody);
  // Walk the source once: each drafted block must reappear unchanged and in order. A source block that is not the next drafted
  // one is new (null). If the walk ends with drafted blocks left over, one of them changed, moved or was removed: block it all.
  let next = 0;
  const drafted = source.map((block) => (blockHash(block) === entry.blocks[next]?.source ? entry.blocks[next++]! : null));
  if (!entry.blocks.length || next !== entry.blocks.length) return { coverage: 'blocked', reason: 'source_changed', sourceLanguage };
  for (const [i, block] of source.entries()) {
    if (!drafted[i]) continue;
    const text = drafted[i].text;
    if (typeof text !== 'string' || !text.trim() || protectedTokens(block) !== protectedTokens(text)) {
      return { coverage: 'blocked', reason: 'protected_tokens_mismatch', sourceLanguage };
    }
    const expected = sourceTargets(block);
    const actual = sourceTargets(text);
    if (expected.length !== actual.length || expected.some((url, j) => url !== actual[j])) {
      return { coverage: 'blocked', reason: 'protected_tokens_mismatch', sourceLanguage };
    }
  }
  if (drafted.includes(null)) {
    return { coverage: 'partial', reason: 'draft_partial', partial: source.map((block, i) => ({ source: block, text: drafted[i]?.text ?? null })), date: entry.date, sourceLanguage };
  }
  const blocks = entry.blocks.map((block) => block.text);
  if (entry.review === 'clinically_reviewed' && typeof entry.reviewedBy === 'string' && entry.reviewedBy.trim()) return { coverage: 'complete', reason: 'reviewed', blocks, date: entry.date, sourceLanguage };
  return { coverage: 'pending', reason: 'draft', blocks, date: entry.date, sourceLanguage };
}
