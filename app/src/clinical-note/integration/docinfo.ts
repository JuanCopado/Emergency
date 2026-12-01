/**
 * Document-level recognition that needs no clinical rule: what kind of document it looks like (from its own title) and
 * which language it is written in. Both are shown to the clinician and can be overridden; neither changes any value.
 */
import { fold } from '../textStructuring';
import type { DocType } from './engine';

const BANNER = /^[*\s]*documento sintetico/;

/** The title lines of a document (the first two non-empty lines that are not the synthetic banner). */
const titleOf = (text: string): string => fold(text.split(/\r?\n/).filter(line => line.trim() && !BANNER.test(fold(line))).slice(0, 2).join(' ')).slice(0, 220);

const RULES: [DocType, RegExp][] = [
  ['correction', /^\W*(?:correccion|rectificacion|correccao|retificacao)\b/],
  ['allergies', /^\W*lista de alergias\b/],
  ['blood_gas', /^\W*gasometri/],
  ['ecg', /^\W*(?:ecg|ekg|electrocardiograma|eletrocardiograma)\b/],
  ['ultrasound', /^\W*(?:pocus|ecograf|ecoscop)/],
  ['radiology', /^\W*(?:radiograf|rx\b|tc\b|tac\b|tomograf|resonanc)/],
  ['labs', /^\W*(?:laboratorio|analises|analitica|hemograma)\b/],
  ['discharge', /^\W*(?:informe de alta|carta de alta|alta\b|nota de alta)/],
  ['meds', /(?:receta electronica|receita electronica|lista de medicacao|lista de medicacion|medicacion activa|medicacao activa|dispensacion de farmacia|dispensa de farmacia)/],
  ['history', /^\W*(?:nota|consulta|urgencias?|triagem|triaje|processo clinico|historia previa|historia clinica|nefrologia|cardiologia|ficha|observacao|t0\b|t\+\d+)/],
];

export function documentTypeOf(text: string): DocType | null {
  const title = titleOf(text);
  if (!title) return null;
  for (const [type, re] of RULES) if (re.test(title)) return type;
  return null;
}

/** Support of the extraction engine per input language. Anything not listed is unsupported. */
export type EngineSupport = 'verified' | 'partial' | 'unsupported';
export const ENGINE_LANGUAGE_SUPPORT: Readonly<Record<string, EngineSupport>> = {
  // verified: exercised by an independent synthetic bank (es, pt); NOT a clinical or linguistic validation
  es: 'verified', pt: 'verified',
  // partial: section aliases and common abbreviations exist, but no independent measurement
  en: 'partial',
  zh: 'unsupported', fr: 'unsupported', de: 'unsupported', it: 'unsupported', ru: 'unsupported', ja: 'unsupported',
  ko: 'unsupported', hi: 'unsupported', tr: 'unsupported', id: 'unsupported', ar: 'unsupported',
};
export const supportOf = (language: string | null | undefined): EngineSupport => {
  const code = (language ?? '').toLowerCase().split('-')[0] ?? '';
  return ENGINE_LANGUAGE_SUPPORT[code] ?? 'unsupported';
};

const STOPWORDS: Record<string, string[]> = {
  es: ['de', 'la', 'el', 'que', 'y', 'en', 'los', 'con', 'por', 'una', 'para', 'sin', 'del', 'se', 'las', 'refiere', 'paciente'],
  pt: ['de', 'o', 'a', 'que', 'e', 'do', 'da', 'em', 'os', 'com', 'para', 'uma', 'nao', 'sem', 'ha', 'dos', 'doente', 'utente', 'ao', 'no', 'na', 'por', 'dor', 'mantem', 'colheita', 'urgencia', 'consulta'],
  en: ['the', 'of', 'and', 'with', 'for', 'was', 'is', 'patient', 'no', 'in', 'to', 'denies', 'history'],
  fr: ['le', 'la', 'les', 'des', 'et', 'du', 'de', 'un', 'une', 'pour', 'avec', 'sans', 'est', 'patient', 'depuis'],
  de: ['der', 'die', 'das', 'und', 'mit', 'ohne', 'nicht', 'von', 'ist', 'bei', 'patient', 'seit', 'ein'],
  it: ['il', 'lo', 'la', 'di', 'che', 'e', 'con', 'per', 'una', 'senza', 'non', 'del', 'paziente', 'da'],
  tr: ['ve', 'bir', 'ile', 'icin', 'degil', 'hasta', 'olarak', 'bu', 'da', 'de'],
  id: ['yang', 'dan', 'dengan', 'untuk', 'tidak', 'pasien', 'di', 'dari', 'ini', 'pada'],
};

/** Best-effort language of a document: script first, then stop-word counts. Returns null when it cannot tell. */
export function detectLanguage(text: string): string | null {
  const sample = text.slice(0, 4000);
  if (/[぀-ヿ]/.test(sample)) return 'ja';
  if (/[가-힯]/.test(sample)) return 'ko';
  if (/[一-鿿]/.test(sample)) return 'zh';
  if (/[Ѐ-ӿ]/.test(sample)) return 'ru';
  if (/[؀-ۿ]/.test(sample)) return 'ar';
  if (/[ऀ-ॿ]/.test(sample)) return 'hi';
  const words = fold(sample).split(/[^\p{L}]+/u).filter(Boolean);
  if (words.length < 6) return null;
  const scores = Object.entries(STOPWORDS).map(([code, list]) => [code, words.filter(word => list.includes(word)).length] as const).sort((a, b) => b[1] - a[1]);
  const [best, second] = scores;
  if (!best || best[1] < 3 || (second && best[1] < second[1] * 1.3)) return null;
  return best[0];
}

/** A re-issued, corrected version of a report ("corrigido", "corregido", "v2"…), recognised from its own title. */
export const isCorrectedReissue = (text: string): boolean => /\b(?:corrigid[oa]|corregid[oa]|corrected|reemitid[oa]|rectificad[oa]|retificad[oa]|v2)\b/.test(titleOf(text).replace(/[_-]/g, ' '));
