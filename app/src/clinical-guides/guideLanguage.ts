import type { CanonicalGuide } from './canonical';

/**
 * Issue #209 (owner, 07/12/2026): the treatment of a guide follows the ACTIVE language of Emergency.
 * Coverage per (guide, language) is one of three states, never inferred from the UI language scope:
 *  - complete: canonical text in that language, or a translation with a recorded clinical review;
 *  - pending: no verified complete treatment in that language (a machine draft may exist and is labelled);
 *  - blocked: a draft exists but its canonical source changed or its numbers/identifiers no longer match.
 * No silent fallback: text in another language is only shown when the user chooses it.
 */
export type Coverage = 'complete' | 'pending' | 'blocked';
export type TranslationReview = 'machine_draft_unreviewed' | 'clinically_reviewed';
type TranslationLocale = { review: TranslationReview; translatedBy: string; date: string; reviewedBy: string | null; blocks: { source: string; text: string }[] };
export type TranslationFile = { guideId: string; sourcePath: string; sourceLanguage: string; locales: Record<string, TranslationLocale> };
export type GuideLanguageState = {
  coverage: Coverage;
  reason: 'source_language' | 'reviewed' | 'draft' | 'no_translation' | 'source_changed' | 'protected_tokens_mismatch';
  blocks?: string[];
  date?: string;
  sourceLanguage: string;
};

const files = import.meta.glob<TranslationFile>('./clinicalTranslations/*.json', { eager: true, import: 'default' });
export const translationCatalog: Record<string, TranslationFile> = Object.fromEntries(Object.values(files).map((file) => [file.guideId, file]));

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
/** Numbers (decimal comma or point) and route identifiers in backticks must survive translation unchanged. */
export function protectedTokens(text: string): string {
  const numbers = (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '.')).sort();
  const routes = (text.match(/`([a-z0-9-]+)`/g) ?? []).sort();
  return [...numbers, '|', ...routes].join(' ');
}

/** `canonicalLanguage` overrides the source language for the few guides whose canonical section is written in Spanish. */
export function guideLanguageState(guide: Pick<CanonicalGuide, 'id' | 'sectionBody'>, lang: string, canonicalLanguage?: string): GuideLanguageState {
  const file = translationCatalog[guide.id];
  const sourceLanguage = canonicalLanguage ?? file?.sourceLanguage ?? 'en';
  if (lang === sourceLanguage) return { coverage: 'complete', reason: 'source_language', sourceLanguage };
  const entry = file?.locales[lang];
  if (!entry) return { coverage: 'pending', reason: 'no_translation', sourceLanguage };
  const source = canonicalBlocks(guide.sectionBody);
  if (source.length !== entry.blocks.length || source.some((block, i) => blockHash(block) !== entry.blocks[i]?.source)) return { coverage: 'blocked', reason: 'source_changed', sourceLanguage };
  if (source.some((block, i) => protectedTokens(block) !== protectedTokens(entry.blocks[i]?.text ?? ''))) return { coverage: 'blocked', reason: 'protected_tokens_mismatch', sourceLanguage };
  const blocks = entry.blocks.map((block) => block.text);
  if (entry.review === 'clinically_reviewed' && entry.reviewedBy) return { coverage: 'complete', reason: 'reviewed', blocks, date: entry.date, sourceLanguage };
  return { coverage: 'pending', reason: 'draft', blocks, date: entry.date, sourceLanguage };
}
