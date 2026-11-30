import { loadContext, type ReferenceContext } from './reference-context';

/**
 * Three variables that never determine one another: the interface/document language, the country the physician declared
 * in the reference-context selector (Settings), and the provenance of the guideline or engine a result comes from.
 * The language never selects a country; an undeclared country stays unknown; provenance is read from the result itself
 * and states which source was applied, without choosing a regimen. This is context metadata only.
 */
export type GuidelineProvenance = {
  /** "international-core": the common canonical engine/guideline; "unstated": the result did not carry a source. */
  origin: 'international-core' | 'unstated';
  authority: string | null; version: string | null; url: string | null;
};
export type ClinicalContextView = {
  language: string;
  country: { code: string | null; declared: boolean };
  provenance: GuidelineProvenance | null;
};

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 300) : null);

/** Provenance as the canonical engine states it (source.authority / version / url); anything else is "unstated". */
export function provenanceFromResult(result: Record<string, unknown> | null | undefined): GuidelineProvenance | null {
  if (!result) return null;
  const source = result.source;
  if (!source || typeof source !== 'object') return { origin: 'unstated', authority: null, version: null, url: null };
  const record = source as Record<string, unknown>;
  const url = text(record.url);
  return { origin: 'international-core', authority: text(record.authority), version: text(record.version), url: url && /^https:\/\//.test(url) ? url : null };
}

/** The country comes only from what was declared in the selector; the language is passed through untouched. */
export function describeContext(language: string, reference: ReferenceContext, result?: Record<string, unknown> | null): ClinicalContextView {
  const declared = reference.mode === 'declared' && reference.countryCode !== null;
  return { language, country: { code: declared ? reference.countryCode : null, declared }, provenance: provenanceFromResult(result) };
}

export const currentContext = (language: string, result?: Record<string, unknown> | null): ClinicalContextView => describeContext(language, loadContext().value, result);
