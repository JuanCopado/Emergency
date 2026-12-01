import { OCR_UNSUPPORTED, alignmentFor } from './agreement';
import { supportOf, type EngineSupport } from '../integration/docinfo';

/**
 * Declared reliability per language. The four axes are INDEPENDENT and never inferred from one another:
 * interface language, language of the source document, language of the output note, country of practice.
 */
export type LanguageAxes = { interface: string; document: string; output: string; country: string | null };

export type OcrEvidence = 'measured' | 'indicative' | 'none';
export type LanguageDeclaration = {
  language: string;
  /** Text extraction of digital documents (engine.ts / docinfo.ts). */
  extraction: EngineSupport;
  /** Scanned documents: 'label' aligns analyte names, 'order' aligns rows by position, 'unsupported' proposes nothing. */
  ocr: 'label' | 'order' | 'unsupported';
  /** measured: 20+ synthetic documents; indicative: a single synthetic document (no conclusion possible); none: not measured. */
  ocrEvidence: OcrEvidence;
  /** The interface may be translated; a machine translation of clinical content is never presented as validated. */
  machineTranslationValidated: false;
};

/** Number of synthetic documents the two-engine measurement covered, per language (Work/Claude bank, 2026-12-01). */
const MEASURED_DOCS: Readonly<Record<string, number>> = { es: 20, pt: 20 };
const INDICATIVE = new Set(['en', 'fr', 'de', 'it', 'tr', 'id', 'ru', 'zh', 'ja', 'ko', 'ar', 'hi']);

export const SUPPORTED_LANGUAGES = ['es', 'pt', 'en', 'zh', 'fr', 'de', 'it', 'ru', 'ja', 'ko', 'hi', 'tr', 'id', 'ar'] as const;

export function declarationOf(language: string): LanguageDeclaration {
  const code = language.toLowerCase().split('-')[0] ?? '';
  const ocr = OCR_UNSUPPORTED.has(code) ? 'unsupported' : alignmentFor(code);
  const ocrEvidence: OcrEvidence = (MEASURED_DOCS[code] ?? 0) >= 20 ? 'measured' : INDICATIVE.has(code) ? 'indicative' : 'none';
  return { language: code, extraction: supportOf(code), ocr, ocrEvidence, machineTranslationValidated: false };
}

/** Languages whose extraction is NOT yet reliable for clinical use: must be declared to the physician before reading any proposal. */
export const unreliableLanguages = (): string[] => SUPPORTED_LANGUAGES.filter(code => {
  const declaration = declarationOf(code);
  return declaration.extraction !== 'verified' || declaration.ocr === 'unsupported' || declaration.ocrEvidence !== 'measured';
});
