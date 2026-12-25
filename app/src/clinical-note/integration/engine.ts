import {parseDecimal,NUMERIC_TOKEN_PATTERN} from '../../lib/format';
import { weightChange } from '../../lib/weightChange';
/**
 * Local, deterministic, EXTRACTIVE integration of clinical documents into one traceable note.
 *
 * Contract (tested in engine.test.ts and integration.eval.test.ts):
 *  - Every item is an exact substring of one source document (`raw === doc.text.slice(start, end)`); nothing is
 *    summarised, translated, completed or inferred, so no diagnosis, dose or result can appear that is not in a source.
 *  - Numbers and units are copied as written. A unit is never converted; an odd unit or value is flagged for re-reading.
 *  - A section with no data is "not documented". Absence is never interpreted as a normal finding.
 *  - Adding documents never removes earlier information; the clinician's corrections are kept in `overrides`/`manual`
 *    keyed by content, so they survive re-extraction and are listed (never dropped) if their source disappears.
 *  - No network, no model, no storage. Lines that carry a direct identifier label stay out of the structured note.
 */
import { hasLocalIdentifierLabel } from '../privacy';
import { fold } from '../textStructuring';
import { classifyFragment } from '../suggestFields';
import { detectLanguage, documentTypeOf, isCorrectedReissue, supportOf } from './docinfo';
import { judgeIdentities } from './identity';
import { classesOf, sameListedClass } from './drugClasses';
import { STATUS_ONLY_CLAUSE } from '../history/studyStatus';
import {
  ANALYTES, CORE_SECTIONS, DRUG_SYNONYMS, HEADING_ALIASES, KNOWN_UNITS, LIST_SECTIONS, PROVISIONAL_DIAGNOSIS_HEADINGS, VITAL_RANGES,
  type Analyte, type Section,
} from './terms';

export type Scope = 'current' | 'prior';
export type DocKind = 'paste' | 'text' | 'pdf' | 'dictation';
export type SourceDoc = {
  id: string; name: string; kind: DocKind; text: string; scope: Scope;
  /** ISO date written in the document ("Fecha: …"), or entered by the clinician. */
  docDate: string | null;
  /** HH:MM written next to the document date (collection or report time), when there is one. */
  docTime?: string | null;
  /** True when no text layer could be read (scanned image/PDF): the content is NOT in `text`. */
  scanned: boolean; pages: number | null;
  /** Text produced by OCR: its identifiers are never trusted without the clinician's confirmation. */
  ocr?: boolean;
  /** C47 FID06-v2: provenance of an OCR document (pages, image hashes, cross-page links, rows reviewed on the image). Never a value. */
  ocrEvidence?: OcrEvidence;
};
export type OcrEvidence = {
  pages: { page: number; imageSha256: string }[];
  links: { label: string; pages: number[]; imageSha256: string[]; fragments: { page: number; engine: string; fragment: string }[]; previousNotFound: boolean }[];
  reviewedRows: { page: number; imageSha256: string; engine: string; version: string; row: number; fragment: string; continuation: boolean; valueMissing: boolean; reviewer: string | null; reviewedAt: string | null }[];
};

export type Fact = {
  kind: 'vital' | 'lab' | 'gas'; key: string; name: string; value: string; unit: string | null; numeric: number | null; date: string | null;
  /** HH:MM of the collection/measurement when written, never the report time when a collection time exists. */
  time: string | null;
  /** Blood-gas sample as written (arterial, venous, capillary); null when the document does not say. */
  sample: 'arterial' | 'venous' | 'capillary' | null;
  /** Relative time written next to the value, e.g. "0 h". */
  relative: string | null;
  /** Standard unit of the parameter when the document gives none (shown marked as implied; `unit` stays null). */
  unitImplied: string | null;
};
export type MedStatus = 'habitual' | 'suspended' | 'prescribed' | 'administered' | 'unclear';
export type MedInfo = { drug: string; key: string; dose: string | null; freq: string | null; route: string | null; status: MedStatus; /** Explicit action wording (suspends, reintroduces, dose reduced). */ action: boolean };
export type AllergyInfo = { name: string; key: string; polarity: 'allergic' | 'none' | 'tolerates'; reaction: string | null };
export type ItemSource = { docId: string; start: number; end: number };
export type Correction = { kind: 'allergy' | 'med_dose'; subject: string; from: string; to: string; reaction: string | null };
export type DocType = 'labs' | 'blood_gas' | 'meds' | 'ecg' | 'ultrasound' | 'radiology' | 'allergies' | 'discharge' | 'history' | 'correction';
export type Item = {
  key: string; section: Section; docId: string; scope: Scope; start: number; end: number;
  /** Exact original fragment. */
  raw: string;
  /** Effective text: the clinician's correction when there is one. */
  text: string;
  edited: boolean; manual: boolean; guessed: boolean; negated: boolean;
  negations: string[]; date: string | null; time: string | null;
  /** Set when a medical correction replaced this record (the record stays visible, marked). */
  superseded: string | null;
  /** Set on the item that states a correction of an earlier record. */
  corrects: Correction | null;
  /** The record says the problem is resolved (with the resolution date when it is written). */
  resolved: { date: string | null } | null;
  facts: Fact[]; med: MedInfo | null; allergy: AllergyInfo | null;
  sources: ItemSource[];
  /** Quick free text only: the patient's age and/or sex exactly as written at the start of the fragment (document offsets). */
  demographics?: PatientDemographics;
  /** Quick free text only: the fragment is written with explicit hedging (posible, probable, sospecha, ¿…?).
   *  Also set for any diagnosis written under an explicit provisional heading (C43/W1). */
  uncertain?: true;
  /** C43/W1: written under a provisional / working-diagnosis heading. */
  provisional?: true;
  /** C43/W1: the heading exactly as written in the source («Diagnóstico provisional»), so it stays visible and traceable
   *  when the item text itself does not contain it (heading on its own line). */
  provisionalLabel?: string;
};
export type DemographicSpan = { raw: string; start: number; end: number };
/** Never inferred: only an explicit sex word (varón, mujer, homem, mulher…) and an explicit age (“72 años”, “72a”). */
export type PatientDemographics = {
  sex: (DemographicSpan & { value: 'male' | 'female' }) | null;
  age: (DemographicSpan & { value: number }) | null;
};

export type FlagCode =
  | 'scanned_no_text' | 'identifier_excluded' | 'prior_document' | 'doc_date_unknown' | 'section_inferred' | 'duplicate_merged'
  | 'unit_missing' | 'unit_unexpected' | 'value_implausible' | 'number_ambiguous' | 'lab_value_conflict' | 'lab_value_undated_conflict'
  | 'outdated' | 'negation_contradiction' | 'allergy_contradiction' | 'allergy_vs_med' | 'med_dose_discrepancy'
  | 'med_habitual_and_suspended' | 'med_status_unclear' | 'patient_mismatch' | 'orphan_correction'
  | 'identity_quarantined' | 'identity_unverified' | 'identity_absent' | 'unit_changed' | 'medical_correction' | 'correction_conflict'
  | 'doubtful_text' | 'unsupported_language' | 'med_status_conflict' | 'superseded_version' | 'allergy_tolerated_in_class' | 'identity_reference_needed';
export type Flag = {
  id: string; code: FlagCode; severity: 'info' | 'warn' | 'alert';
  itemKeys: string[]; docIds: string[]; params: Record<string, string>; acknowledged: boolean;
};

export type Override = { text?: string; deleted?: boolean; section?: Section };
export type ManualItem = { id: string; section: Section; text: string };
export type IntegrationState = {
  /** Exact pasted input explicitly removed by the clinician; kept only in the episode draft. */
  excludedPaste?: string;
  docs: SourceDoc[]; overrides: Record<string, Override>; manual: ManualItem[];
  acknowledged: string[];
  /** Documents the clinician confirmed as belonging to this patient despite an identity warning. */
  confirmedDocIds?: string[];
  /** The document the clinician declared as the episode patient (identity anchor). Never set by the engine. */
  referenceDocId?: string | null;
  /** Language of the imported documents as chosen by the clinician (independent of interface, output and country). */
  inputLanguage?: string | null;
  /** ISO date of the current episode; defaults to the latest date of the current documents. */
  episodeDate: string | null;
};
export type MedEntry = { itemKey: string; docId: string; scope: Scope; status: MedStatus; dose: string | null; freq: string | null; route: string | null; date: string | null; superseded: boolean; action: boolean };
export type MedRow = {
  key: string; display: string; entries: MedEntry[];
  /** Several active entries with different doses and no explicit later action: left for the clinician, never decided here. */
  conflict: boolean;
  /** Entry that reflects the most recent dated source (corrections win); null when the sources cannot be ordered. */
  current: MedEntry | null;
};
export type LabSeries = { key: string; name: string; points: { date: string | null; time?: string | null; value: string; unit: string | null; itemKey: string; docId: string }[] };
export type IntegratedNote = {
  /** Visible items (corrections applied, deleted ones removed), in document order. */
  items: Item[];
  /** Fragments removed from this draft, available for explicit restoration in the editor only. */
  removedItems: Pick<Item, 'key' | 'section' | 'text'>[];
  flags: Flag[]; meds: MedRow[]; series: LabSeries[]; missing: Section[];
  /** Corrections whose source fragment is no longer present: kept, never dropped. */
  orphans: { key: string; override: Override }[];
  /** True while a possible other-patient document has not been confirmed or removed. */
  blocking: boolean;
  referenceDate: string | null;
  /** Documents kept OUT of the note (items, series, medication) until the clinician confirms or removes them. */
  quarantined: { docId: string; reasons: string[]; level: 'incompatible' | 'unverified' }[];
  /** Conflicting identities and no episode patient declared by the clinician. */
  needsReference: boolean;
  referenceDocId: string | null;
  docTypes: Record<string, DocType | null>;
  corrections: (Correction & { docId: string; itemKey: string; date: string | null })[];
  /** Input language declared as not supported by the extraction engine (documents kept as unclassified text). */
  unsupported: string | null;
  /** Laboratory values replaced by a corrected re-issue of the same report (kept visible, marked as replaced). */
  replaced: { itemKey: string; factKey: string; byDocId: string }[];
};

export const emptyState = (): IntegrationState => ({ docs: [], overrides: {}, manual: [], acknowledged: [], confirmedDocIds: [], inputLanguage: null, episodeDate: null });

export function makeDoc(partial: Pick<SourceDoc, 'id' | 'name' | 'kind' | 'text'> & Partial<SourceDoc>): SourceDoc {
  return { scope: 'current', docDate: findDocDate(partial.text), docTime: findDocTime(partial.text), scanned: false, pages: null, ...partial };
}

/* ---------- small helpers ---------- */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
/** Accent- and case-folding that keeps every character position (no trimming or whitespace collapsing). */
export const foldPos = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const norm = (text: string) => fold(text).replace(/[^\p{L}\p{N}/%.,-]+/gu, ' ').replace(/\s+/g, ' ').trim();
const canonUnit = (unit: string) => fold(unit).replace(/μ/g, 'µ').replace(/\s+/g, '').replace(/^x/, '').replace(/10e(\d)/, '10^$1')
  .replace(/\/u(?=l$)/, '/µ').replace(/^ug\//, 'µg/').replace(/^umol\//, 'µmol/')
  .replace('mm³', 'mm3').replace(/^\/mm3$/, '/µl').replace(/^ui\/l$/, 'u/l');

/* ---------- headings ---------- */
const LOOKUP = new Map<string, Section>(
  (Object.entries(HEADING_ALIASES) as [Section, string[]][]).flatMap(([section, names]) => names.map(name => [fold(name), section] as const)),
);
/** `labelOffset`/`label`: where the written label starts and its literal text. `provisional`: the label states a
 *  provisional / working diagnosis (C43/W1); that label is never cut from the item it qualifies. */
type Heading = { section: Section; rest: string; restOffset: number; labelOffset: number; label: string; provisional: boolean };
const PROVISIONAL_LABELS = new Set(PROVISIONAL_DIAGNOSIS_HEADINGS.map(fold));
function detectHeading(text: string): Heading | null {
  const lead = /^[\s#*_>\-•·\d.)(]*/u.exec(text)?.[0].length ?? 0;
  const body = text.slice(lead);
  const colon = body.search(/(?<!\d)[:：]|[:：](?!\d)/);
  if (colon > 0 && colon <= 90) {
    const label = body.slice(0, colon).replace(/[*_\s]+$/u, '');
    const section = LOOKUP.get(fold(label)) ?? headingLabel(label);
    if (section) {
      const after = body.slice(colon + 1);
      const ws = /^[*_\s]*/u.exec(after)?.[0].length ?? 0;
      const provisional = section === 'diagnoses' && PROVISIONAL_LABELS.has(fold(label));
      return { section, rest: after.slice(ws), restOffset: lead + colon + 1 + ws, labelOffset: lead, label, provisional };
    }
  }
  const label = body.replace(/[*_:：.\-–—\s]+$/u, '');
  const whole = fold(label);
  const section = whole ? LOOKUP.get(whole) : undefined;
  return section ? { section, rest: '', restOffset: text.length, labelOffset: lead, label, provisional: section === 'diagnoses' && PROVISIONAL_LABELS.has(whole) } : null;
}

/* ---------- dates, negations, identity ---------- */
const DATE_RE = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b|\b(\d{4})-(\d{2})-(\d{2})\b/g;
const TIME_AFTER_DATE = /\s*(?:t|[-–,]\s*|h\s*|a\s+las\s+)?\s*([01]?\d|2[0-3]):([0-5]\d)/;
const TIME_AFTER = new RegExp(`^${TIME_AFTER_DATE.source}\\b`, 'i');
function dateFromMatch(match: RegExpMatchArray): string | null {
  let year: number; let month: number; let day: number;
  if (match[4]) { year = Number(match[4]); month = Number(match[5]); day = Number(match[6]); }
  else { day = Number(match[1]); month = Number(match[2]); year = Number(match[3]); if (year < 100) year += 2000; }
  if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1990 && year <= 2100) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}
export function hasMultipleDates(text: string): boolean {
  const dates = new Set<string>();
  for (const match of text.matchAll(DATE_RE)) {
    const date = dateFromMatch(match);
    if (date) dates.add(date);
    if (dates.size > 1) return true;
  }
  return false;
}
export function findDate(text: string): string | null {
  for (const match of text.matchAll(DATE_RE)) { const date = dateFromMatch(match); if (date) return date; }
  return null;
}
/** First valid date and, when written right after it, the time (HH:MM). */
export function findDateTime(text: string): { date: string; time: string | null; end: number } | null {
  for (const match of text.matchAll(DATE_RE)) {
    const date = dateFromMatch(match); if (!date) continue;
    const end = (match.index ?? 0) + match[0].length;
    const time = TIME_AFTER.exec(text.slice(end));
    return { date, time: time ? `${String(time[1]).padStart(2, '0')}:${time[2]}` : null, end: time ? end + time[0].length : end };
  }
  return null;
}
/** A date written in a fragment, unless it only points at ANOTHER study ("respecto a ECG previo de 2026-03-02"). */
const REFERENCE_BEFORE = /(?:previo|previa|anterior|respecto\s+a|respecto\s+al|comparad\w*|compar\w*|\bvs\.?|prior|previous|baseline|basal)\b[^.;]{0,30}$/;
function ownDateTime(text: string): { date: string; time: string | null } | null {
  for (const match of text.matchAll(DATE_RE)) {
    const before = fold(text.slice(0, match.index ?? 0));
    if (REFERENCE_BEFORE.test(before)) continue;
    const found = findDateTime(text.slice(match.index ?? 0));
    if (found) return { date: found.date, time: found.time };
  }
  return null;
}
const COLLECTION_WORD = /\b(?:extraccion|extracao|colheita|colecta|toma de muestra|sampled|collected|collection|recogida)\b/g;
const DOC_DATE_WORD = /\b(?:fecha|data|date|informe|alta|ingreso)\b/g;
const PRINT_DATE_LABEL = /^(?:fecha (?:de )?impresion|data (?:de )?impressao|print date)\b/;
/** Date (and time) of a document: collection first, then an explicit date label, then the heading line. Never a value. */
export function findDocDateTime(text: string): { date: string | null; time: string | null } {
  const lines = text.split(/\r?\n/).slice(0, 400).filter(line => !PRINT_DATE_LABEL.test(fold(line)));
  const labelled = (words: RegExp) => {
    for (const line of lines) {
      const folded = foldPos(line);
      if (folded.length !== line.length) continue;
      for (const word of folded.matchAll(words)) {
        let rest = line.slice(word.index ?? 0);
        const range = /^[^\d]{0,40}?(\d{4}-\d{2}-\d{2})\s*(?:a|al|to|-|–)\s*(?=\d{4}-\d{2}-\d{2})/.exec(rest);
        if (range) rest = rest.slice(range[0].length);
        const found = findDateTime(rest);
        const at = range ? 0 : rest.search(DATE_RE.source.length ? /\d/ : /\d/);
        if (found && (range || at <= 45)) return { date: found.date, time: found.time };
      }
    }
    return null;
  };
  const heading = lines.filter(line => line.trim() && !/^[*\s]*documento sintetico|^\s*\[/i.test(fold(line))).slice(0, 2).join('\n');
  return labelled(COLLECTION_WORD) ?? labelled(DOC_DATE_WORD)
    ?? (() => { const found = findDateTime(heading); return found ? { date: found.date, time: found.time } : null; })()
    ?? { date: null, time: null };
}
export const findDocDate = (text: string): string | null => findDocDateTime(text).date;
export const findDocTime = (text: string): string | null => findDocDateTime(text).time;
const NEG_RE = /\b(?:sin|niega(?:\s+haber\s+tenido)?|nega|nao\s+(?:toma|refere|apresenta|tem|ha)|no\s+(?:refiere|presenta|se\s+observa|hay|tiene|toma)|ausencia\s+de|(?<!\b(?:no|nao)\s+se\s+)descarta|sem|denies|without)\s+([^.;\n()]{2,90})/giu;
const UNKNOWN_DOCUMENTATION = /(?:^|(?<=[.;]\s))(?:no|nao) (?:consta|se documenta|se ha documentado)\b[^.;()]{0,90}/g;
const NEGATED_SIGNS = /^(?:signos|sinais) de /;
const negationTerm = (text: string) => {
  const clean = text.trim();
  return clean.split(' ').slice(0, NEGATED_SIGNS.test(clean) ? 5 : 3).join(' ');
};
function detectNegations(folded: string): { terms: string[]; spans: [number, number][] } {
  const terms: string[] = [];
  // An undocumented finding is neither explicitly absent nor evidence for an affirmation.
  const unknown = Array.from(folded.matchAll(UNKNOWN_DOCUMENTATION), (match): [number, number] => {
    const clause = match[0].split(/\b(?:pero|aunque|porem|but)\b/, 1)[0] ?? '';
    return [match.index, match.index + clause.length];
  });
  const spans = [...unknown];
  // A sentence that opens with "No <finding>" ("No elevacion del ST.") is a negation too.
  for (const lead of folded.matchAll(/(?:^|(?<=[.;]\s))no\s+(?!se\b|hay\b|es\b|ha\b|tiene\b)([^.;\n()]{3,60})/giu)) {
    if (unknown.some(([start]) => start === lead.index)) continue;
    const term = negationTerm(lead[1] ?? '');
    if (term.length >= 4) { terms.push(term); spans.push([lead.index ?? 0, (lead.index ?? 0) + lead[0].length]); }
  }
  for (const match of folded.matchAll(NEG_RE)) {
    if (unknown.some(([start, end]) => match.index >= start && match.index < end)) continue;
    let any = false;
    const listed = (match[1] ?? '').split(/\b(?:pero|aunque|mas|porem|con|but|tiene|presenta|refiere|apresenta|tem)\b/)[0] ?? '';
    for (const part of listed.trim().split(/\s*,\s*|\s+(?:y|e|o|ni|nem|sin|sem)\s+/)) {
      const term = negationTerm(part);
      if (term.length >= 4) { terms.push(term); any = true; }
    }
    if (any) spans.push([match.index ?? 0, (match.index ?? 0) + match[0].length]);
  }
  return { terms, spans };
}

function possiblyAffirms(folded: string, spans: [number, number][], finding: string): boolean {
  for (let start = folded.indexOf(finding); start >= 0; start = folded.indexOf(finding, start + 1)) {
    const end = start + finding.length;
    if (!spans.some(([a, b]) => a < end && b > start)) return true;
  }
  return false;
}
/** HC-CLASIF-01: «No se descarta TEP» / «Não se descarta» / «cannot exclude» is an open suspicion, never a negation. */
export const NOT_EXCLUDED = /^(?:no|nao|not)\s+(?:se\s+)?(?:(?:puede|pode|can|debe|deve)\s+(?:ser\s+)?)?(?:descarta|descartar|descartado|descartada|excluir|exclui|excluido|excluida|exclude|excluded)\b|^(?:cannot|can't)\s+(?:be\s+)?(?:exclude|excluded|ruled out)\b/;
const startsNegated = (text: string) => { const folded = fold(text); return !NOT_EXCLUDED.test(folded) && /^(?:sin|niega|nega|nao\s|no\s|ausencia\s+de|descarta|sem\s|denies|without)\b/.test(folded); };

/* ---------- facts (vitals, laboratory, blood gas) ---------- */
const NUM = '(-?\\d+(?:[.,]\\d+)?)';
const DATE_TOKEN = '(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4})';
const COLLECTION_TOKEN = '(?:extraccion|extracao|colheita|colecta|sampled|collected|recogida)';
type Ctx = { date: string | null; time: string | null; lang?: string | null };
const VITAL_PATTERNS: { key: string; name: string; re: RegExp; unit: string | null }[] = [
  { key: 'bp', name: 'TA', re: /(?<![\p{L}\p{N}])(?:ta|pa|tas?|bp)\s*[:=]?\s*(\d{2,3})\s*\/\s*(\d{2,3})(?!\d)(?:\s*(mmhg|kpa|hpa|mpa|pa|cmh2o|mmh2o|mbar|bar|psi)(?![\p{L}\p{N}/]))?/giu, unit: 'mmHg' },
  { key: 'hr', name: 'FC', re: /(?<![\p{L}\p{N}])(?:fc|hr|frecuencia cardiaca|pulso)\s*[:=]?\s*(\d{2,3})(?:\s*(lpm|bpm|\/min))?/giu, unit: 'lpm' },
  { key: 'rr', name: 'FR', re: /(?<![\p{L}\p{N}])(?:fr|rr|frecuencia respiratoria)\s*[:=]?\s*(\d{1,2})(?:\s*(rpm|\/min|resp\/min))?/giu, unit: 'rpm' },
  { key: 'spo2', name: 'SpO2', re: /(?<![\p{L}\p{N}])(?:sat(?:uracion)?(?:\s*o2)?|spo2|sato2)\s*[:=]?\s*(\d{2,3})\s*(%)?/giu, unit: '%' },
  // C47: the measurement site («Temperatura axilar 38,2 ºC») may follow the label; the value and unit are unchanged.
  { key: 'temp', name: 'T', re: /(?<![\p{L}\p{N}])(?:t[ªa°º]|temp(?:eratura)?)(?:\s+(?:axilar|timpanica|rectal|retal|oral|bucal|sublingual|central|periferica|esofagica|vesical|cutanea|frontal|axillary|tympanic|core))?\s*[:=]?\s*(3\d(?:[.,]\d)?|4[0-3](?:[.,]\d)?)\s*((?:º|°)\s*c?|c)?(?![\p{L}\p{N}])(?![.,]\d)(?!\s*(?:d[ií]as?|d|horas?|h|hs|hrs?|semanas?|sem|mes(?:es)?|a[ñn]os?|minutos?|min|segundos?|seg|days?|hours?|weeks?|months?|years?)(?![\p{L}]))/giu, unit: '°C' },
  // C47: a bare «T» is a temperature only with a written degree or Celsius unit («T 38,2 ºC»), never a bare number.
  { key: 'temp', name: 'T', re: /(?<![\p{L}\p{N}])t\s*[:=]?\s*(3\d(?:[.,]\d)?|4[0-3](?:[.,]\d)?)\s*((?:º|°)\s*c?|c)(?![\p{L}\p{N}])/giu, unit: '°C' },
  { key: 'temp', name: 'T', re: /(?<![\p{L}\p{N}])(?:febre|fiebre|fever)\s*(?:de\s+)?(3\d(?:[.,]\d)?|4[0-3](?:[.,]\d)?)\s*((?:º|°)?\s*c)(?![\p{L}\p{N}])/giu, unit: '°C' },
  { key: 'pr', name: 'PR', re: /(?<![\p{L}\p{N}])pr\s*[:=]?\s*(\d{2,3})\s*(ms)\b/giu, unit: 'ms' },
  { key: 'qrs', name: 'QRS', re: /(?<![\p{L}\p{N}])qrs\s*[:=]?\s*(\d{2,3})\s*(ms)\b/giu, unit: 'ms' },
  { key: 'qtc', name: 'QTc', re: /(?<![\p{L}\p{N}])qtc(?:\s*\(\s*[\p{L}]+\s*\))?\s*[:=]?\s*(\d{3})\s*(ms)\b/giu, unit: 'ms' },
  { key: 'st', name: 'ST', re: /(?<![\p{L}\p{N}])(descenso|infradesnivel\p{L}*|supradesnivel\p{L}*|elevacion|depresion)\s+(?:del\s+)?st\b[^.]{0,40}?(\d+(?:[.,]\d+)?)\s*(mm)/giu, unit: 'mm' },
  { key: 'gcs', name: 'GCS', re: /(?<![\p{L}\p{N}])(?:glasgow|gcs)\s*[:=]?\s*(\d{1,2})(?:\s*\/\s*15)?/giu, unit: null },
  { key: 'weight', name: 'Peso', re: new RegExp(`(?<![\\p{L}\\p{N}])(?:peso|weight)(?:\\s+(?:na|en la|en|no|in)\\s+(?:consulta|visita|ingreso)\\s+(?:de|del|of)\\s+${DATE_TOKEN})?\\s*(?:hoy|hoje|actual|today)?\\s*[:=]?\\s*(${NUMERIC_TOKEN_PATTERN})\\s*(kg)\\b`, 'giu'), unit: 'kg' },
];
const WEIGHT_NOT_MEASURED = /(?<![\p{L}\p{N}])(?:peso|weight)\s*(?:hoy|hoje|actual|today)?\s*[:=]?\s*(nao medido|no medido|no disponible|nao disponivel|not measured)/giu;
const toNumber = (value: string) => parseDecimal(value);
const ambiguousNumber = (value: string) => /^[1-9]\d*[.,]\d{3}$/.test(value);
const toIso = (raw: string): string | null => findDate(raw);

function parseVitals(folded: string, ctx: Ctx): Fact[] {
  const facts: Fact[] = [];
  const base = { sample: null, relative: null } as const;
  // `unit` is kept as written (null when absent); the parameter's own unit is carried apart as `unitImplied`; when the document gives none, the parameter's own unit is attached (never converted).
  const impliedUnit = (key: string): string | null => key === 'hr' ? (ctx.lang === 'pt' || ctx.lang === 'en' ? 'bpm' : 'lpm') : key === 'bp' ? 'mmHg' : key === 'rr' ? 'rpm' : key === 'spo2' ? '%' : key === 'temp' ? '°C' : null;
  const writtenUnit = (key: string, raw: string | undefined): string | null => {
    if (!raw) return null;
    const unit = raw.toLowerCase();
    return key === 'bp' && unit === 'mmhg' ? 'mmHg' : key === 'temp' ? '°C' : unit === '/min' ? '/min' : unit;
  };
  for (const pattern of VITAL_PATTERNS) {
    for (const match of folded.matchAll(pattern.re)) {
      if (pattern.key === 'weight') {
        // «Pérdida de peso: 5 kg» is a change of weight, not a weight.
        const end = match.index! + match[0].length;
        if (weightChange(folded, folded.lastIndexOf(match[2] ?? '', end), end)) continue;
        facts.push({ kind: 'vital', key: 'weight', name: pattern.name, value: match[2] ?? '', unit: 'kg', numeric: toNumber(match[2] ?? ''),
          date: match[1] ? toIso(match[1]) : ctx.date, time: match[1] ? null : ctx.time, unitImplied: null, ...base });
        continue;
      }
      if (pattern.key === 'st') {
        facts.push({ kind: 'vital', key: 'st', name: match[1] ?? 'ST', value: match[2] ?? '', unit: 'mm', numeric: toNumber(match[2] ?? ''), date: ctx.date, time: ctx.time, unitImplied: null, ...base });
        continue;
      }
      const value = pattern.key === 'bp' ? `${match[1]}/${match[2]}` : (match[1] ?? '');
      // C47 (Codex CHANGES_REQUIRED): the temperature patterns capture the unit as written (group 2), so «38,2 ºC» is
      // recorded with unit °C and no implied unit; «38,2» alone keeps unit null and the implied °C.
      const unitRaw = pattern.key === 'bp' ? match[3] : match[2];
      const written = writtenUnit(pattern.key, unitRaw);
      // Only imply mmHg at a measurement boundary. Preserve an uncertain suffix in the literal.
      const tail = pattern.key === 'bp' && !written ? folded.slice(match.index! + match[0].length).trimStart() : '';
      const ambiguousBPUnit = pattern.key === 'bp' && !written && tail !== '' &&
        !/^(?:[,;.!?](?!\d)|\(\s*\d{4}-\d\d-\d\d\)|(?:basal|actual|hoy|hoje|today)\b)/u.test(tail);
      facts.push({ kind: 'vital', key: pattern.key, name: pattern.name, value, unit: written, unitImplied: written || ambiguousBPUnit ? null : impliedUnit(pattern.key),
        numeric: pattern.key === 'bp' ? null : toNumber(value), date: ctx.date, time: ctx.time, ...base });
    }
  }
  for (const match of folded.matchAll(WEIGHT_NOT_MEASURED)) {
    facts.push({ kind: 'vital', key: 'weight', name: 'Peso', value: match[1] ?? 'no medido', unit: null, numeric: null, date: ctx.date, time: ctx.time, unitImplied: null, ...base });
  }
  return facts;
}

const analyteRegex = (analyte: Analyte) => {
  const names = analyte.names.map(name => fold(name).replace(/\./g, '\\.').replace(/ /g, '\\s+')).join('|');
  const gap = `(?:\\s*[-–(]?\\s*(?:${COLLECTION_TOKEN}\\s+)?${DATE_TOKEN}(?:\\s+(\\d{1,2}:\\d{2}))?\\s*\\)?)?(?:\\s*\\(\\s*(\\d+\\s*h)\\s*\\))?`;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${names})(?:\\s+(?:hs|us|ultrasensible|alta\\s+sensibilidad))?(?![\\p{L}\\p{N}])${gap}\\s*(?:[:=]|\\s(?:es|e|is|era|fue|foi|de|of)\\s)?\\s*(?:hoy|hoje|actual|ultimo|today)?\\s*([<>]?)\\s*${NUM}(?![\\d]|[.,]\\d|[-/]\\d)`, 'giu');
};
const ANALYTE_RES = ANALYTES.map(analyte => ({ analyte, re: analyteRegex(analyte) }));
const UNIT_RE = /^\s*((?:x\s*)?10\s*[\^e]\s*\d\s*\/\s*[µμu]?l|\/\s*(?:[µμu]l|mm3|mm³)|[a-zµμ%][a-zµμ0-9%/^.·]{0,12})/iu;
const COLLECTION_AFTER = new RegExp(`^\\s*\\(?\\s*${COLLECTION_TOKEN}\\s+(?:${DATE_TOKEN}\\s+)?(\\d{1,2}:\\d{2})`);
const sampleOf = (folded: string): Fact['sample'] =>
  /\b(?:arterial|gsa|abg)\b/.test(folded) ? 'arterial' : /\b(?:venos[ao]|venous|vbg)\b/.test(folded) ? 'venous' : /\b(?:capilar|capillary)\b/.test(folded) ? 'capillary' : null;

function parseLabs(folded: string, ctx: Ctx, gasOnly?: boolean): Fact[] {
  const facts: Fact[] = [];
  const sample = sampleOf(folded);
  for (const { analyte, re } of ANALYTE_RES) {
    for (const match of folded.matchAll(re)) {
      // groups: 1 date, 2 time, 3 relative, 4 sign, 5 number
      const value = match[5] ?? '';
      const after = folded.slice((match.index ?? 0) + match[0].length);
      const unitMatch = UNIT_RE.exec(after);
      const candidate = unitMatch ? canonUnit((unitMatch[1] ?? '').replace(/[.,;:]+$/, '')) : '';
      const known = candidate && (KNOWN_UNITS.has(candidate) || candidate in (analyte.units ?? {})) ? candidate : null;
      if (gasOnly === true && !analyte.gas) continue;
      // HC-CLS-03: «aclaramiento de creatinina 60 mL/min» is a clearance, never a creatinine value.
      if (analyte.key === 'creat' && /(?:aclaramiento|depuracion|depuracao|clearance)\s+(?:de\s+)?$/.test(folded.slice(0, match.index ?? 0))) continue;
      const tail = COLLECTION_AFTER.exec(unitMatch ? after.slice(unitMatch[0].length) : after);
      const own = match[1] ? toIso(match[1]) : null;
      facts.push({
        kind: analyte.gas ? 'gas' : 'lab', key: analyte.key, name: analyte.label, value: `${match[4] ?? ''}${value}`, unit: known,
        numeric: ambiguousNumber(value) ? null : toNumber(value),
        date: own ?? (tail?.[1] ? toIso(tail[1]) : null) ?? ctx.date, time: match[2] ? match[2].padStart(5, '0') : tail?.[2] ?? (own ? null : ctx.time),
        sample: analyte.gas ? sample : null, relative: match[3] ? match[3].replace(/\s+/g, ' ') : null, unitImplied: null,
      });
    }
  }
  // A value that the source marks as unreadable (e.g. a scanned report): kept as an explicit «ILEGIBLE» fact, never guessed or dropped.
  for (const { analyte } of ANALYTE_RES) {
    if (gasOnly === true && !analyte.gas) continue;
    const names = analyte.names.map(name => fold(name).replace(/\./g, '\\.').replace(/ /g, '\\s+')).join('|');
    const illegible = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names})(?![\\p{L}\\p{N}])\\s*[:=]?\\s*(?:valor\\s+)?(?:ilegible|ilegivel|illegible|no\\s+legible)(?![\\p{L}])`, 'iu');
    if (!illegible.test(folded)) continue;
    facts.push({ kind: analyte.gas ? 'gas' : 'lab', key: analyte.key, name: analyte.label, value: 'ILEGIBLE', unit: null, numeric: null, date: ctx.date, time: ctx.time, sample: analyte.gas ? sample : null, relative: null, unitImplied: null });
  }
  return facts;
}

/* ---------- medication, allergy and correction parsing ---------- */
const DOSE_NUM = '\\d+(?:[.,]\\d+)?(?:\\/\\d+(?:[.,]\\d+)?)?';
const DOSE_RE = new RegExp(`(${DOSE_NUM})\\s*(mg|g|mcg|µg|ug|ui|u|ml|meq|mmol|%)(?![\\p{L}])`, 'iu');
const CUE_PREFIX = /^(?:se\s+(?:le\s+)?(?:administra|administro|pauta|pauto|prescribe|inicia|inicio|suspende|suspendio|retira|puso|pone|reintroduce)|reintroduce|reintroducir|administrad[oa]|pautad[oa]|prescrit[oa]|iniciar|iniciad[oa]|suspendid[oa]|suspender|habitual(?:mente)?|refiere\s+tomar|refere\s+tomar|toma(?:\s+actualmente)?|tomaba|tomava|mantiene|mantem|en tratamiento con|em\s+tratamento\s+com|medicad[oa]\s+com|recibio|recibe|retirad[oa]|suspendio|ha suspendido|dejo de tomar|deixou de tomar|suspendeu|stopped)\b\s*(?:(?:de|con|el|la|o|a)\s+)?/;
// An aside about a missing regimen may refer to a previous prescription without stating a new action.
const MISSING_REGIMEN_ASIDE = /\((?:pauta|dosis) no consta\b[^)]*\)/g;
// Outside those asides, suppress only the missing-regimen wording and keep any separate prescription cue.
const MISSING_REGIMEN = /\b(?:sin (?:pauta|dosis)(?: (?:indicada|prescrita))?|no consta (?:la )?(?:pauta|dosis)|(?:pauta|dosis) (?:no consta|no documentada|no especificada|desconocida))\b/g;
const STATUS_CUES: [MedStatus, RegExp][] = [
  ['suspended', /\b(suspend\w*|retirad\w*|retira\w*|discontinu\w*|stop|stopped|dejo de|dejar de|deixou de)\b|\b(?:tomaba|tomava|took)\b[^.;]*\b(?:hasta|ate|until|hace|ha|el ano pasado|o ano passado|el mes pasado|o mes passado|anteriormente|previamente|last year|ago|en (?:19|20)\d{2}|em (?:19|20)\d{2})\b/],
  ['administered', /\b(administr\w*|recibi\w*|recibe|se\s+(?:le\s+)?(?:puso|pone)|puesto|bolo|perfusion|perfundid\w*|dosis unica)\b/],
  ['prescribed', /\b(paut\w*|prescri\w*|iniciar|se inicia|indicad\w*)\b/],
  ['habitual', /\b(habitual\w*|toma\b|tomaba|en tratamiento con|domicili\w*|reintroduc\w*|mantiene|mantem|terapeutica ao alta|tratamiento al alta)\b/],
];
const FREQ_RE = /\b(c\/\s*\d{1,2}\s*h|cada\s+\d{1,2}\s*(?:h|horas)|\/\s*\d{1,2}\s*h|\d-\d-\d(?:-\d)?|\d\s*x\s*\/?\s*(?:dia|d)\b|\d{1,2}\s*x\s*dia|qd|qid|bid|tid|od|diari[oa]|daily|twice daily|nightly|una vez al dia|cada dia|al dia|\/dia|cada noche|nocturn[oa]|si precisa|sos|a demanda|prn|dosis unica|bolo|\/\d{1,2}h)\b|(?<=\s)(\/dia|\/24h|\/12h)/;
const ROUTE_RE = /\b(vo|iv|sc|im|inh|sl|oral|v\.o\.|i\.v\.|intravenos[oa]|subcutane[oa]|intramuscular|inhalad[oa]|sublingual)\b/;
/** Wording that states an explicit medication action (start, suspension, reintroduction): it outranks plain list entries. */
const MED_ACTION = /\b(suspend\w*|retirad\w*|retira\w*|reintroduc\w*|discontinu\w*|dosis reducida|ajust\w*)\b/;
const GENERIC_HEAD = /^(?:pauta|pauta actual|dosis|dosis actual|dose|posologia|toma|refiere tomar|refere tomar|actual)$/;

const drugKey = (drug: string) => {
  const folded = norm(drug).replace(/\s*[/+]\s*/g, '/');
  return folded.split(' ').map(word => DRUG_SYNONYMS[word] ?? word).join(' ').trim();
};
function defaultStatus(section: Section): MedStatus {
  return section === 'meds' ? 'habitual' : section === 'treatments_given' ? 'administered' : section === 'plan' ? 'prescribed' : 'unclear';
}
function statusOf(folded: string, section: Section): MedStatus {
  for (const [status, re] of STATUS_CUES) if (re.test(folded)) return status;
  return defaultStatus(section);
}
function parseMed(text: string, section: Section, inherit?: { written: string; key: string } | null): MedInfo | null {
  let folded = foldPos(text);
  // "No toma anticoagulantes", "tomó apixabán hace un año": a negation or a past exposure, never a current medication.
  if (MED_NEGATED.test(fold(text)) || MED_PAST.test(fold(text))) return null;
  // A time label followed by a percentage supplies neither a drug nor a dose for the preceding drug.
  if (/^(?:basal|actual|ahora)\s*[:=]?\s*\d+(?:[.,]\d+)?\s*%/u.test(folded)) return null;
  const dose = DOSE_RE.exec(folded);
  if (!dose && section !== 'meds' && section !== 'treatments_given') return null;
  let head = dose ? folded.slice(0, dose.index) : folded;
  for (let i = 0; i < 3; i += 1) head = head.replace(CUE_PREFIX, '');
  head = head.replace(/^[\s\-•*:,]+/, '').replace(/\s+(?:suspendid[oa]s?|retirad[oa]s?|habitual\w*|por|desde|segun|según|hasta|ate|até|until|hace|ha|há)\b.*$/, '').replace(/[\s,:;(-]+$/, '');
  if (!dose) head = head.split(/[,(;:\d]/)[0]?.trim() ?? '';
  let written: string; let key: string;
  if (inherit && dose && (!head || GENERIC_HEAD.test(head))) { written = inherit.written; key = inherit.key; }
  else {
    if (!/^[\p{L}][\p{L}\-/+ .]{2,48}$/u.test(head) || head.split(' ').length > 5) return null;
    if (dose && /^(?:con|de|en|por|para|y)\b/.test(head)) return null;
    // Show the drug as written (with accents and case) when the folded text maps one-to-one onto the original.
    const at = folded.indexOf(head);
    written = at >= 0 && folded.length === text.length ? text.slice(at, at + head.length) : head;
    key = drugKey(head);
  }
  // "Sintrom 4 mg (acenocumarol)": the generic named in parentheses right after the dose is the drug's name.
  const generic = dose ? /^\s*\(([\p{L}-]{5,30})\)/u.exec(folded.slice((dose.index ?? 0) + dose[0].length))?.[1] : undefined;
  if (generic && !/^(?:oral|inhalad[oa]|sublingual|intravenos[oa]|subcutane[oa]|base|sal)$/.test(generic)) {
    const at2 = folded.indexOf(generic, dose?.index ?? 0);
    written = at2 >= 0 && folded.length === text.length ? text.slice(at2, at2 + generic.length) : generic;
    key = drugKey(generic);
  }
  folded = folded.replace(/\s+/g, ' ');
  const statusText = folded.replace(MISSING_REGIMEN_ASIDE, ' ').replace(MISSING_REGIMEN, ' ');
  const freq = (FREQ_RE.exec(folded)?.[1] ?? FREQ_RE.exec(folded)?.[2] ?? null)?.replace(/^\//, '') ?? null;
  const route = ROUTE_RE.exec(folded)?.[1] ?? null;
  return { drug: written, key, dose: dose ? `${dose[1]} ${dose[2]}` : null, freq, route, status: statusOf(statusText, section), action: MED_ACTION.test(folded) };
}
const ALLERGY_NONE = /\b(sin alergias(?:\s+medicamentosas)?(?:\s+conocidas)?|nkda|namc|niega alergias|no alergias|ninguna(?:\s+conocida)?|nenhuma(?:\s+conhecida)?|sem alergias?(?:\s+medicamentosas)?(?:\s+conhecidas)?|sem alergia\s+conhecida|no known(?:\s+drug)? allerg\w*|no alergico|no conocidas?|negativas?)\b/;
/** "RESOLVIDA em consulta de 2026-05-30", "resuelta", "resolved": the record closes the problem it describes. */
function resolvedOf(text: string): { date: string | null } | null {
  const folded = fold(text);
  const at = folded.search(/\b(?:resolvid[oa]s?|resuelt[oa]s?|resolved|resolucao completa)\b/);
  if (at < 0) return null;
  const date = findDate(text.slice(at));
  return { date };
}
/** A completed course with no reaction ("cumpriu ciclo de amoxicilina ... sem reaccoes"): tolerance of that exact drug. */
const COURSE_TOLERANCE = /\b(?:cumpriu|completou|terminou|tomou|tolerou|completo|termino|tomo|tolero)\s+(?:um\s+|o\s+|el\s+|un\s+)?(?:ciclo\s+de\s+|curso\s+de\s+|tratamiento\s+con\s+)?([\p{L}-]{5,30})\b[^.;]*?\b(?:sem|sin)\s+reac\w*/u;
const reactionOf = (text: string): string | null => /\(([^)]{3,40})\)/.exec(text)?.[1]?.trim() ?? null;
/** "Pendiente de confirmar alergias", "alergias desconocidas": unknown, which is neither an allergy nor a negation. */
export const ALLERGY_UNKNOWN = /\b(?:pendiente de (?:confirmar|aclarar|verificar)|por (?:confirmar|aclarar|esclarecer)|a confirmar|desconocid[oa]s?|desconhecid[oa]s?|no (?:se )?(?:puede|pudo) (?:confirmar|obtener)|nao (?:foi possivel|e possivel) confirmar|unknown|not known|no consta)\b/;
/** C47: a written statement that denies allergies in general («no conocidas», «NKDA») and names no allergen; same reading as the history's allergyGeneral. */
export const isGeneralAllergyNegation = (text: string): boolean => { const a = parseAllergy(text); return !!a && a.polarity === 'none' && !a.name.trim(); };
/** Exception clause after a general negation: «salvo/excepto/exceto/except (a) X»; «pero/mas/but/aunque/embora reacción|alergia a X». */
const ALLERGY_EXCEPTION = /\b(?:(?:salvo|excepto|exceto|except|menos)\s+(?:(?:a|al|ao|to)\s+(?:la\s+|o\s+|a\s+)?)?|(?:pero|mas|but|aunque|embora|salvo|excepto|exceto|except)\s+(?:(?:una?|um|uma|a)\s+)?(?:reaccion(?:es)?|reacao|reacoes|reaction|alergia|alergias|allergy|intolerancia)\s+(?:alergicas?\s+)?(?:a\s+la|a|al|ao|con|to)\s+)([\p{L}][\p{L}\-/ ]{2,40})/u;
function parseAllergy(text: string): AllergyInfo | null {
  const folded = fold(text);
  if (ALLERGY_UNKNOWN.test(folded) && !/\balergi\p{L}*\s+(?:a|al|ao)\s+\p{L}/u.test(folded)) return null;
  // "Se descarta alergia a penicilina", "niega alergia a X", "sin alergia a X": a negation about THAT drug, never a positive allergy.
  const denied = /\b(?:se\s+descarta|descarta(?:da|n)?|niega|nega|sin|sem|no\s+(?:presenta|refiere|hay|tiene)|ausencia\s+de)\s+(?:alergia|alergias|reaccion(?:es)?\s+alergica?s?)\s+(?:a\s+la|a|al|ao)\s+([\p{L}][\p{L}\-/ ]{2,40})/u.exec(folded);
  if (denied) return { name: (denied[1] ?? '').trim(), key: drugKey(denied[1] ?? ''), polarity: 'none', reaction: null };
  if (ALLERGY_NONE.test(folded)) {
    // C47: "sin alergias conocidas salvo penicilina", "NKDA pero reacción a contraste": the exception names an allergy;
    // it is never read as a general negation (the allergen is kept so medication review still sees it).
    const exception = ALLERGY_EXCEPTION.exec(folded);
    const excepted = (exception?.[1] ?? '').replace(/\(.*$/, '').replace(/[.:,;\s]+$/, '').trim();
    if (excepted.length >= 3) return { name: excepted, key: drugKey(excepted), polarity: 'allergic', reaction: reactionOf(text) };
    // "AINE: sem alergia conhecida" is a negation for that class only, never a general "no allergies".
    const scoped = /^\s*(?:[-•*]\s*)?([\p{L}][\p{L}\- ]{1,24}?)\s*:\s*(?:sem|sin|no)\s+alerg/u.exec(folded);
    return { name: scoped ? (scoped[1] ?? '').trim() : '', key: '', polarity: 'none', reaction: null };
  }
  const course = COURSE_TOLERANCE.exec(folded);
  if (course) return { name: course[1] ?? '', key: drugKey(course[1] ?? ''), polarity: 'tolerates', reaction: null };
  const tolerated = /\b([\p{L}][\p{L}\-/]{3,40})\s+tolerad[oa]s?\b/u.exec(folded);
  const tolerates = /\b(?:tolera|tolero|sin reaccion (?:a|con))\s+([\p{L}][\p{L}\-/ ]{2,40})/u.exec(folded);
  if (tolerates || tolerated) { const name = ((tolerates?.[1] ?? tolerated?.[1]) ?? '').trim(); return { name, key: drugKey(name), polarity: 'tolerates', reaction: null }; }
  const named = /\b(?:alergi[ac]o?s?\s*(?:a|:)?|alergia a|reaccion (?:alergica )?a)\s*([\p{L}][\p{L}\-/ ]{2,40})/u.exec(folded);
  const name = (named?.[1] ?? folded).replace(/\(.*$/, '').replace(/[.:,;\s]+$/, '').trim();
  return name.length >= 3 ? { name, key: drugKey(name), polarity: 'allergic', reaction: reactionOf(text) } : null;
}
/** A medical correction that names what it replaces ("the allergy to A is actually to B"; "the dose of D is X, not Y"). */
function parseCorrection(text: string): Correction | null {
  const folded = fold(text);
  const swap = /\balergia\s+(?:a|al|ao)\s+([\p{L}-]{4,30})\s+(?:es|e|é)\s+(?:en realidad|na realidade|realmente)\s+(?:a|al|ao)?\s*([\p{L}-]{4,30})/u.exec(folded);
  if (swap) return { kind: 'allergy', subject: 'alergia', from: swap[1] ?? '', to: swap[2] ?? '', reaction: reactionOf(text) };
  const dose = /\b(?:dosis|dose)\s+de\s+([\p{L}-]{4,30})\s+(?:es|e|é)\s+(\d+(?:[.,]\d+)?\s*(?:mg|g|mcg|ug|ui|u|ml))[^.]*?,?\s*no\s+(?:es\s+|e\s+)?(\d+(?:[.,]\d+)?\s*(?:mg|g|mcg|ug|ui|u|ml))/u.exec(folded);
  if (dose) return { kind: 'med_dose', subject: dose[1] ?? '', from: (dose[3] ?? '').replace(/\s+/g, ' '), to: (dose[2] ?? '').replace(/\s+/g, ' '), reaction: null };
  return null;
}
/** Splits a sentence that lists several drugs, each with its own dose ("toma A 5 mg y B 10 mg"). */
function splitMedClauses(text: string, from: number, to: number): [number, number][] {
  const slice = text.slice(from, to); const folded = foldPos(slice);
  if (folded.length !== slice.length) return [[from, to]];
  const doses = [...folded.matchAll(new RegExp(DOSE_RE.source, 'giu'))];
  if (doses.length < 2) return [[from, to]];
  const cuts: number[] = [];
  for (let i = 1; i < doses.length; i += 1) {
    const prevEnd = (doses[i - 1]?.index ?? 0) + (doses[i - 1]?.[0].length ?? 0);
    const gap = folded.slice(prevEnd, doses[i]?.index ?? prevEnd);
    const sep = [...gap.matchAll(/\s+(?:y|e)\s+|\s*[,;]\s*/g)].pop();
    if (sep && /[\p{L}]{3,}/u.test(gap.slice((sep.index ?? 0) + sep[0].length))) cuts.push(from + prevEnd + (sep.index ?? 0));
  }
  if (!cuts.length) return [[from, to]];
  const bounds = [from, ...cuts.flatMap(cut => [cut]), to];
  const out: [number, number][] = [];
  for (let i = 0; i < bounds.length - 1; i += 1) {
    const a = bounds[i] ?? from; const b = bounds[i + 1] ?? to;
    const piece = text.slice(a, b).replace(/^\s*(?:y|e)\s+|^\s*[,;]\s*/i, '');
    const offset = text.slice(a, b).length - piece.length;
    if (piece.trim()) out.push([a + offset, b]);
  }
  return out.length ? out : [[from, to]];
}

/* ---------- line classification and splitting ---------- */
type Line = { start: number; end: number; text: string };
function linesOf(text: string): Line[] {
  const out: Line[] = []; let start = 0;
  for (const part of text.split(/(?<=\n)/)) {
    const content = part.replace(/\r?\n$/, '');
    out.push({ start, end: start + content.length, text: content });
    start += part.length;
  }
  return out;
}
function splitOutside(text: string, delimiter: RegExp): [number, number][] {
  const pieces: [number, number][] = []; let depth = 0; let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '(') depth += 1; else if (char === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && delimiter.test(char ?? '')) { pieces.push([from, i]); from = i + 1; }
  }
  pieces.push([from, text.length]);
  return pieces;
}
function trimRange(text: string, from: number, to: number): [number, number] | null {
  let a = from; let b = to;
  while (a < b && /[\s\-•*·>]/u.test(text.charAt(a))) a += 1;
  const marker = /^\d+[.)]\s+/.exec(text.slice(a, b));
  if (marker) a += marker[0].length;
  while (b > a && /\s/u.test(text.charAt(b - 1))) b -= 1;
  return b > a ? [a, b] : null;
}
/** Sentences of a free-text line (a full stop followed by a capital or digit; decimals and "7.o" are not boundaries). */
function sentenceRanges(text: string, from: number, to: number): [number, number][] {
  const slice = text.slice(from, to); const out: [number, number][] = []; let start = 0;
  for (const match of slice.matchAll(/(?<=[\p{L}\p{N}%)\]])\.\s+(?=[\p{Lu}\d¿¡])/gu)) {
    out.push([start, (match.index ?? 0) + 1]); start = (match.index ?? 0) + match[0].length;
  }
  out.push([start, slice.length]);
  return out.flatMap(([a, b]) => { const range = trimRange(text, from + a, from + b); return range ? [range] : []; });
}
const ALLERGY_CUE = /^no known (?:drug )?allerg(?:y|ies)\b|\balerg|\bnkda\b|\bnamc\b|\bsem alergia|\bsin alergia|\b(?:sem|sin)\s+reac|^\p{L}[\p{L}\-/]{3,40}\s+tolerad[oa]s?\b/u;
const ADMINISTERED_IN_EPISODE = /^(?:durante (?:la )?(?:estancia en urgencias|observacion)[, ]+)?se (?:le )?administro\b/;
const HISTORY_NARRATIVE = /^(?:(?:antecedente de|episodios previos de)\s+|(?:summary\s*\(en\)\s*:\s*)?prior visit reported\b)/;
const SURGERY_NARRATIVE = /^(?:intervencion quirurgica|cirugia)\b[^.;]*\ben (?:19|20)\d{2}\b/;
const NOW_NARRATIVE = /^acude hoy por\b/;
const QUICK_PRESENT_NARRATIVE = /^desde (?:ayer|hoy|anoche|esta manana) (?:presenta|refiere|empezo|comenzo)\b/;
const QUICK_NEGATED_SYMPTOM = /^(?:niega|nega|denies)\s+(?:dolor|dor|tos|tosse|disnea|dispneia|fiebre|febre|pain|cough|fever|shortness of breath)\b/;
const ALLERGIES_UNDOCUMENTED = /^(?:(?:alergias?(?: medicamentosas)?|(?:drug )?allergies|reaccion|reacao|reaction)[: ]+)?(?:no aportad[oa]s?|no constan?|no documentad[oa]s?|nao constam?|nao documentad[oa]s?|not provided|not documented|unknown|desconocidas?|desconhecidas?)[.!]?$/;
const MEDS_UNDOCUMENTED = /^(?:(?:(?:medicacion|medicacao|tratamiento|tratamento) habitual|home medications?)[: ]+)?(?:no aportad[oa]s?|no constan?|no documentad[oa]s?|nao consta[m]?|nao documentad[oa]s?|not provided|not documented|unknown|desconocid[oa]s?|desconhecid[oa]s?)[.!]?$/;

function undocumentedHistory(text: string, section: Section): boolean {
  return (section === 'allergies' && ALLERGIES_UNDOCUMENTED.test(text)) || (section === 'meds' && MEDS_UNDOCUMENTED.test(text));
}

function quickNarrativeSection(text: string): 'hpi' | 'pmh' | null {
  if (QUICK_PRESENT_NARRATIVE.test(fold(text))) return 'hpi';
  const destination = classifyFragment(text);
  return destination === 'chief' ? 'hpi' : destination === 'hpi' || destination === 'pmh' ? destination : null;
}

/** C47 «NAC LID.»: a sentence that opens with a pneumonia diagnosis (the word itself, or NAC/NAV with a lobar site) is
 *  never an allergen; bare «NAC» stays where it is (it can name acetylcysteine). Positive evidence only. */
const EPISODE_PNEUMONIA = /^(?:(?:bronco)?(?:neumonia|pneumonia)s?\b|(?:nac|nacc|nav)\b[^.;]{0,40}?\b(?:lid|lii|lsd|lsi|lm|lingula|lobul\w*|lobar|basal(?:es)?|bibasal|bilateral)\b)/;
function startsQuickHistory(text: string): boolean {
  const literal = fold(text);
  return QUICK_PRESENT_NARRATIVE.test(literal) || QUICK_NEGATED_SYMPTOM.test(literal)
    || NOW_NARRATIVE.test(literal) || /^(?:antecedente(?: de)?|episodios previos de)\b/.test(literal)
    || EPISODE_PNEUMONIA.test(literal);
}
/** C47 «PA tras Alergias»: a line that OPENS with a measured vital sign (label + value of VITAL_PATTERNS, e.g.
 *  «PA 124/76 mmHg.», «FC 88 lpm», «Temperatura 38,2 ºC») is never an allergen or a drug. Positive evidence only: a line
 *  without a measured value at its start (any allergen name) keeps its section. */
const VITAL_LINE_STARTS = VITAL_PATTERNS.filter(p => !['st', 'pr', 'qrs', 'qtc'].includes(p.key))
  .map(p => new RegExp(`^[\\s\\-•*·>]*(?:${p.re.source})`, 'iu'));
/** C47 (Codex CHANGES_REQUIRED): a line that opens with a temperature label followed by a number («Temperatura de 38 días.»,
 *  «T 38.») is not an allergen or a drug either, even when the number is not a measured temperature: it leaves the
 *  allergy/medication section and is classified by sentence (it stays as text that requires classification). */
const TEMP_LABEL_NUMBER_START = /^[\s\-•*·>]*(?:(?:temp(?:eratura)?|t[ª°º])\.?(?:\s+\p{L}+)?\s*[:=]?\s*|t\s*[:=]\s*|t\s+)(?:de\s+)?\d/u;
/** C47 B1: classify a written basal/current SpO2 observation without changing numeric extraction or choosing a value.
 * The explicit qualifier, percentage and clause boundary keep missing values, targets and unrelated quantities out. */
const TEMPORAL_SPO2_START = /^[\s\-•*·>]*(?:(?:case|caso)\s+[a-z]?\d+\s*:\s*)?(?:spo[2₂]|sato[2₂]|sat(?:uracion)?(?:\s*o[2₂])?)\s+(?:basal|actual)\s*[:=]?\s*(?:100|[1-9]?\d)\s*%(?=\s*(?:;|\.(?:\s|$)|$))/u;
/** C47 B1/B2 after «Plan»: one whole written SpO2 observation with an explicit time qualifier, before («basal 94 %») or after
 *  the percentage («92 % basal y 88 % ahora»). Every percentage is captured so that a value above 100 % is never placed as
 *  an observation; it is left for the clinician to classify. */
const TEMPORAL_SPO2_OBSERVATION = /^[\s\-•*·>]*(?:(?:case|caso)\s+[a-z]?\d+\s*:\s*)?(?:spo[2₂]|sato[2₂]|sat(?:uracion)?(?:\s*o[2₂])?)\s*(?:(?:basal|actual)\s*[:=]?\s*(\d+)\s*%|[:=]?\s*(\d+)\s*%\s+(?:basal|actual|ahora)(?:\s+y\s+(\d+)\s*%\s+(?:basal|actual|ahora))?)\s*\.?\s*$/u;
function temporalSpo2Observation(text: string): 'valid' | 'invalid' | null {
  const match = TEMPORAL_SPO2_OBSERVATION.exec(foldPos(text));
  if (!match) return null;
  return match.slice(1).every(value => value === undefined || Number(value) <= 100) ? 'valid' : 'invalid';
}
function startsVitalMeasurement(text: string): boolean {
  const literal = foldPos(text);
  return VITAL_LINE_STARTS.some(re => re.test(literal)) || TEMP_LABEL_NUMBER_START.test(literal) || TEMPORAL_SPO2_START.test(literal);
}
/** C47 (Codex CHANGES_REQUIRED, 731c9109): after «Alergias:», a line that opens with a finding that names no allergen is
 *  classified by sentence too. Positive evidence only: the temperature word itself («Temperatura axilar normal.»), an ECG
 *  wave or interval («Onda T negativa…») or a thyroid laboratory result written alone («T4 libre 1,2 ng/dL.»). A drug with
 *  a concentration («Morfina 10 mg/mL: anafilaxia.») is never matched, and any other line keeps its section. Allergy
 *  section only, so nothing under medication is moved. */
const NON_ALLERGEN_STARTS = [
  /^[\s\-•*·>]*(?:temp(?:eratura)?|t[ª°º])\.?(?![\p{L}\p{N}])/u,
  /^[\s\-•*·>]*(?:ondas?|segmento|intervalo|complejos?)\s+(?:t|p|q|u|st|pr|qt|qtc|qrs|delta)(?![\p{L}\p{N}])/u,
  /^[\s\-•*·>]*(?:t3|t4|tsh)(?:\s+(?:libre|total))?\s*[:=]?\s*\d+(?:[.,]\d+)?\s*(?:ng|pg|µg|ug|mu|mui|µui|uui|pmol|nmol)\s*\/\s*(?:dl|l|ml)\s*[.;]?\s*$/u,
];
function leavesAllergySection(section: Section, text: string): boolean {
  if (section !== 'meds' && section !== 'allergies') return false;
  if (startsVitalMeasurement(text)) return true;
  const literal = foldPos(text);
  return section === 'allergies' && NON_ALLERGEN_STARTS.some(re => re.test(literal));
}
const ECG_NARRATIVE = /^(?:ecg|ekg|electrocardiograma)\b/;
/**
 * HC-LIBRE (issue #208): sentences of free text written WITHOUT headings. Lexical cues only (es/pt/en), applied to
 * otherwise unassigned sentences; every hit is marked as inferred (`section_inferred`) and stays an exact fragment.
 * Nothing is inferred about the patient: these rules only decide where an existing sentence is shown.
 */
const MED_NEGATED = /^(?:no|nao|not)\s+(?:toma|tomaba|refiere tomar|esta (?:con|en tratamiento)|faz|esta a tomar|takes?)\b|^(?:sin|sem|no)\s+(?:tratamiento|tratamento|medicacion|medicacao|medicamentos?)\b|^(?:niega|nega|denies)\s+(?:tomar|usar|taking|medicacion|medicacao|medicamentos?)\b/;
const MED_PAST = /^(?:tomo|tomou|tomaba|tomava|tomaba|habia tomado|took)\b[^.]*\b(?:hace|ha|há|ago|previamente|antes)\b/;
const NARRATIVE_RULES: readonly [RegExp, Section][] = [
  [/^(?:(?:paciente|varon|hombre|mujer|homem|mulher|doente|utente|nino|nina|crianca|male|female)\b[^.]{0,90}?)?\b(?:acude|consulta|vem|veio|recorre|traid[oa]|trazid[oa]|llega|chega|presents?)\b[^.]{0,60}?\b(?:por|ao su por|with|for)\b/u, 'chief'],
  [/\b(?:padre|madre|hermano|hermana|abuel[oa]|pai|mae|irmao|irma|antecedentes familiares|historia familiar|father|mother|family history)\b/u, 'pmh_family'],
  [/\b(?:fumador[a]?|exfumador[a]?|ex-fumador[a]?|ex fumador[a]?|tabaquismo|tabaco|fuma|fumaba|fumo|cigarrillos|paquetes[- ]ano|enolismo|alcohol|bebedor[a]?|drogas|cocaina|cannabis|fumante|ex-fumante|tabagismo|alcool|habitos toxicos|smoker)\b/u, 'habits'],
  [MED_NEGATED, 'meds'],
  [MED_PAST, 'pmh'],
  [/^(?:(?:ultima|last) (?:dosis|dose|toma) (?:de|do|da|of)\b|(?:en (?:su )?domicilio|em casa|no domicilio|at home)\s+(?:toma|tomaba|tomava|takes|took|was taking)\b|toma|tomando|toma habitualmente|toma diariamente|en tratamiento (?:con|habitual)|tratamiento (?:habitual|cronico)|medicacion habitual|faz|esta a tomar|takes)\b/u, 'meds'],
  [/^(?:suspendio|suspendido|ha suspendido|se suspendio|dejo de tomar|deixou de tomar|suspendeu|stopped|tomaba|tomava|took)\b/u, 'meds'],
  [/\b(?:\p{L}{3,}ectomia|\p{L}{3,}plastia|intervenid[oa]|operad[oa]|cirugia|cirurgia|bypass|protesis|protese|amputacion|amputacao)\b/u, 'pmh_surgical'],
  // REG-CONC-03B: a condition of the current episode written with its time of evolution («Ictus isquémico agudo de 90 min de
  // evolución») is the presenting illness, never a past history item, even when it names a chronic-sounding disease.
  [/\b\d+(?:[.,]\d+)?\s*(?:min|minutos|h|horas?|hours?|minutes?)\s+(?:de\s+evolucion|de\s+evolucao|of\s+evolution)\b|\b(?:agud[oa]|acute)\b[^.]{0,40}\b(?:de|com|with|of)\s+\d+(?:[.,]\d+)?\s*(?:min|minutos|h|horas?|hours?|minutes?)\b/u, 'hpi'],
  [/\b(?:hta|hipertens\p{L}*|dm|dm2|diabet\p{L}*|dislipemi\p{L}*|dislipidemi\p{L}*|hipercolesterolemi\p{L}*|epoc|dpoc|asma|fibrilacion auricular|fibrilhacao auricular|cardiopatia\p{L}*|insuficiencia (?:cardiaca|renal)|erc|irc|ictus|avc|acv|cancer|neoplasia|carcinoma|hipotiroidismo|hipertiroidismo|demencia|epilepsia|cirrosis|cirrose|vih|obesidad|obesidade|osteoporosis|conocid[oa] de|antecedentes? (?:de|personales)|diagnosticad[oa])\b/u, 'pmh'],
  [/^(?:consciente|orientad|desorientad|alerta|vigil|sudoros|palid|normocolorea|normohidrat|eupneic|taquipneic|bien perfundid|bem perfundid|corad|hidratad|ac\b|ap\b|auscultacion|auscultacao|abdomen|abdome|blando|depresible|mv\b|murmullo|rha\b|extremidades|edemas?\b|pulsos|neurologic|pupilas|exploracion|exame (?:fisico|objetivo)|(?:sin|sem) (?:edemas|focalidad|defice|soplos|crepitantes|rigidez|signos de))/u, 'exam'],
  [/^(?:se (?:le )?(?:administra|administran|administro|pauta|pautan|pauto|inicia|inicio|canaliza|realiza|coloca|activa|transfunde|pone)|recibe|recibio|administrou-se|foi administrad|e administrad|iniciou-se|inicia-se|fez|realizou-se|was given|given|(?:se ha |ha sido |foi |e )?(?:iniciad[oa]s?|administrad[oa]s?|pautad[oa]s?|colocad[oa]s?|started|administered)\b)/u, 'treatments_given'],
  [/^(?:evolucion|evoluciona|evolui|a evolucao|tras |apos |posteriormente|a las \d|as \d+ ?h|reevaluacion|reavaliacao|en (?:la )?reevaluacion|mejoria|mejora|empeora|persiste|se mantiene|mantiene|melhoria|melhora|piora|on reassessment)/u, 'evolution'],
  [/^(?:juicio clinico|impresion diagnostica|diagnostico|sospecha|suspeita|compatible con|probable|provavel|hipotese|orientacion diagnostica|impression)|^(?:no|nao|not)\s+(?:se\s+)?(?:(?:puede|pode|can)\s+(?:ser\s+)?)?(?:descarta|descartar|excluir|exclui|exclude)\b|^(?:cannot|can't)\s+(?:be\s+)?(?:exclude|ruled out)/u, 'diagnoses'],
  [/^(?:plan|se decide|decidimos|ingres[ao]|ingresa|alta\b|traslado|se traslada|interconsulta|valoracion por|se comenta con|control (?:en|por)|derivacion|derivar|seguimiento|seguimento|internamento|internar|transferencia|transferir|pendiente de (?:resultado|valoracion|ingreso|cama)|observacion en)/u, 'plan'],
  [/^(?:no|nao|sin|sem)\s+(?:refiere|presenta|ha presentado|relata|refere|apresenta|tiene|nota)\b/u, 'hpi'],
  [/^(?:(?:el |la |o |a )?(?:paciente|doente|utente)\s+(?:refiere|refere|relata|conta|presenta|apresenta|niega|nega|cuenta)\b|refiere|presenta|cuenta|relata|niega|desde hace|hace \d|inicio|comenzo|comienza|refere|apresenta|conta|queixa|nega|ha \d|cuadro de|quadro de|episodio de|dolor|dor\b|disnea|dispneia|fiebre|febre|tos\b|nauseas|vomitos|sincope|reports?|denies)/u, 'hpi'],
  // Last resort: a sentence that names a symptom and matched nothing else is presenting-illness narrative.
  [/\b(?:sincope|presincope|hemoptisis|palpitaciones|mareos?|cefalea|vomitos|nauseas|diarrea|disuria|dolor|disnea|dispneia|fiebre|febre|tos|toracalgia|lipotimia)\b/u, 'hpi'],
];
/** Reported speech and run-on dictation are never structured, even in narrative mode. */
const REPORTED_SPEECH = /\b(?:pregunta(?:n)? (?:por|si)|comenta(?:n)? que|dice(?:n)? que|quiere(?:n)? saber|pergunta(?:m)? (?:por|se)|diz(?:em)? que|asks? about)\b/;
function narrativeEligible(sentence: string): boolean {
  const folded = fold(sentence);
  if (folded.length > 220 || REPORTED_SPEECH.test(folded)) return false;
  const hits = new Set(NARRATIVE_RULES.filter(([re]) => re.test(folded)).map(([, section]) => section));
  return hits.size <= 2;
}
function classifyNarrative(folded: string): Section | null {
  for (const [re, section] of NARRATIVE_RULES) if (re.test(folded)) return section;
  return null;
}
const DATED_PRIOR_ECG = /^(?:ecg|ekg|electrocardiograma) (?:previo|anterior) (?:de|del) /;
const UNKNOWN_EVENT_TIME = /\bhora (?:no|nao) (?:registrada|registada|documentada)\b/;
const UNKNOWN_TIME_SENTENCE = new RegExp(String.raw`^\(?${UNKNOWN_EVENT_TIME.source}\)?\.?$`);

/** A standalone time qualifier belongs to the preceding test on the same line. */
function testSentenceRanges(text: string, start: number, end: number): [number, number][] {
  const grouped: [number, number][] = [];
  for (const range of sentenceRanges(text, start, end)) {
    const previous = grouped.at(-1);
    if (previous && UNKNOWN_TIME_SENTENCE.test(fold(text.slice(...range)))) previous[1] = range[1];
    else grouped.push(range);
  }
  return grouped;
}

/** HC-LIBRE: a sentence that opens with a reassessment time is course of the episode, even if it carries vital signs. */
/** "Corrección: la creatinina es 1,6 mg/dL": a written correction of a laboratory value (shown with what it replaces). */
export const LAB_CORRECTION = /^(?:correccion|correcao|correction|corrected|rectificacion|retificacao|fe de erratas|errata)\b\s*[:,.-]?/;
const EVOLUTION_START = /^(?:a las \d|a la \d|as \d+ ?h|tras (?:\d|la|el|su)|apos (?:\d|a|o)|posteriormente|en (?:la )?reevaluacion|na reavaliacao|on reassessment|after \d)/;
function classifyLine(text: string, narrative = false): { section: Section; guessed: true; free?: true } | null {
  const folded = fold(text);
  if (narrative && (MED_NEGATED.test(folded) || MED_PAST.test(folded))) return { section: MED_PAST.test(folded) ? 'pmh' : 'meds', guessed: true, free: true };
  if (narrative && EVOLUTION_START.test(folded)) return { section: 'evolution', guessed: true, free: true };
  if (narrative && LAB_CORRECTION.test(folded) && parseLabs(folded, NO_CTX).some(fact => fact.kind === 'lab' || fact.kind === 'gas')) return { section: 'labs', guessed: true };
  // Preserve the baseline as a documentary observation, without adding a numeric current weight.
  if (/^(?:peso|weight)\s+basal\s*[:=]?\s*\d{1,3}(?:[.,]\d{1,2})?\s*kg\.?$/u.test(folded)) return { section: 'vitals', guessed: true };
  if (TEMPORAL_SPO2_START.test(folded)) return { section: 'vitals', guessed: true };
  if (narrative && /^(?:peso|weight|ta|pa|fc|fr|sat|spo2|sato2|t[ªa°º]?|temp(?:eratura)?|glasgow|gcs)(?![\p{L}\p{N}])/u.test(folded) && parseVitals(folded, NO_CTX).length >= 1) return { section: 'vitals', guessed: true };
  const correction = parseCorrection(text);
  if (correction) return { section: correction.kind === 'allergy' ? 'allergies' : 'meds', guessed: true };
  if (parseVitals(folded, NO_CTX).length >= 2) return { section: 'vitals', guessed: true };
  if (ECG_NARRATIVE.test(folded)) return { section: 'ecg', guessed: true };
  if (/^(gasometr|gsa\b|abg\b|vbg\b)/.test(folded) || parseLabs(folded, NO_CTX, true).length >= 2) return { section: 'blood_gas', guessed: true };
  if (/^(rx|radiograf|tc\b|tac\b|angio-?ta?c\b|tomograf|resonanc|rm\b|ct\b|ctpa\b|cta\b|mri\b|(?:chest )?x-?ray\b)/.test(folded)) return { section: 'radiology', guessed: true };
  if (/^(eco\b|ecograf|pocus|ecoscop)/.test(folded)) return { section: 'ultrasound', guessed: true };
  if (folded.length <= 200 && ALLERGY_CUE.test(folded)) return { section: 'allergies', guessed: true };
  if (parseLabs(folded, NO_CTX).some(fact => fact.kind === 'lab')) return { section: 'labs', guessed: true };
  if (ADMINISTERED_IN_EPISODE.test(folded)) return { section: 'treatments_given', guessed: true };
  if (HISTORY_NARRATIVE.test(folded)) return { section: 'pmh', guessed: true };
  if (SURGERY_NARRATIVE.test(folded)) return { section: 'pmh_surgical', guessed: true };
  if (NOW_NARRATIVE.test(folded)) return { section: 'hpi', guessed: true };
  const med = parseMed(text, 'unassigned');
  if (med && med.status !== 'unclear') {
    const section: Section = med.status === 'administered' ? 'treatments_given' : med.status === 'prescribed' ? 'plan' : 'meds';
    return { section, guessed: true };
  }
  const free = narrative ? classifyNarrative(folded) : null;
  return free ? { section: free, guessed: true, free: true } : null;
}
const NO_CTX: Ctx = { date: null, time: null };

const STRICT_START = new RegExp(`^(?:[-•*]\\s*)?(?:${[...ANALYTES.flatMap(analyte => analyte.names), 'ta', 'pa', 'fc', 'fr', 'sat', 'spo2', 'sato2', 'glasgow', 'gcs']
  .map(name => fold(name).replace(/\./g, '\\.').replace(/ /g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])\\s*[:=]?\\s*[<>]?\\s*\\d`, 'iu');
const FACT_LABELS = new Set([...ANALYTES.flatMap(analyte => analyte.names), 'ta', 'pa', 'fc', 'fr', 'sat', 'spo2', 'sato2', 'glasgow', 'gcs', 'temperatura', 'temp'].map(fold));
const NARRATIVE = (section: Section) => !LIST_SECTIONS.includes(section);
/** A line that follows a heading but is clearly another kind of data (vitals, a laboratory line, an ECG, a drug given). */
function reclassify(text: string, current: Section): { section: Section; guessed: true } | null {
  // UX-PR220-01/FLX-03: after an inline «Analítica: …» label, a line without any laboratory value that reads as a treatment
  // given or an evolution note («Iniciado O2 en cánula nasal 3 L/min, paracetamol 1 g EV.») is not a laboratory result.
  if ((current === 'labs' || current === 'blood_gas') && !parseLabs(fold(text), NO_CTX).length) {
    const narrative = classifyLine(text, true);
    if (narrative && (narrative.section === 'treatments_given' || narrative.section === 'evolution')) return { section: narrative.section, guessed: true };
  }
  const found = classifyLine(text);
  if (!found || found.section === current) return null;
  if ((current === 'ecg' || current === 'ultrasound' || current === 'radiology') && (found.section === 'vitals' || found.section === 'labs' || found.section === 'blood_gas')) return null;
  const family = (section: Section) => (section === 'labs' || section === 'blood_gas' ? 'lab' : section);
  if (family(found.section) === family(current)) return null;
  if (NARRATIVE(current) && !STRICT_START.test(fold(text)) && !/^(ecg|ekg|electrocardiograma|rx|radiograf|eco\b|ecograf|pocus)/.test(fold(text))) return null;
  return found;
}

/* ---------- HC-CLS-01..04 (06/12/2026): literal refinement of extracted fragments ----------
 * Applied once to the fragments of every extraction mode (history, note, quick paste). It only moves cut points and
 * destinations: every resulting fragment is an exact substring of the immutable original, with its own offsets.
 * A sentence with a negation, an uncertainty or a past/suspension cue is left untouched. */
const CLS_STUDY = /(?<=^|[.,;:]\s{0,3}|\s)(ecg|ekg|electrocardiograma|rx|radiografia|tc|tac|ecografia|ecocardiograma|eco|pocus)(?![\p{L}\p{N}])/gu;
const CLS_STUDY_SECTION = (label: string): Section => (/^(?:ecg|ekg|electro)/.test(label) ? 'ecg' : /^(?:rx|radio|tc|tac)/.test(label) ? 'radiology' : 'ultrasound');
const CLS_TREATED = /^(?:(?:el |la |o |a )?(?:paciente|doente|utente|varon|mujer|homem|mulher)\s+)?(?:con|com)\s+(.+?),?\s+(?:en tratamiento|em tratamento)(?:\s+(?:habitual|cronico|domiciliario|domiciliario))?\s+(?:con|com)\s+(.+?)\s*\.?$/du;
const CLS_UNSAFE = /\b(?:sin|sem|no|nao|niega|nega|ni|nem|descart\w*|posibles?|probables?|sospecha|suspeita|tomaba|tomava|previ[oa]s?|previamente|anteriormente|hasta|ate|hace|ha \d|suspend\w*|retirad\w*|dejo|deixou|antiguo|antigo|antes)\b|[¿?]/u;
const CLS_ACRONYM = /^[A-ZÁÉÍÓÚÑÇ][A-ZÁÉÍÓÚÑÇ0-9-]{1,7}$/u;
const CLS_ARRIVAL = /^(?:(?:el |la |o |a )?(?:paciente|doente|utente)\s+)?(?:acude|consulta|viene|vem|veio|recorre|llega|chega)\s+(?:(?:a|al|ao)\s+(?:urgencias|su|servicio de urgencias|servico de urgencia)\s+)?por\b/u;
const CLS_PERTINENT_NEGATIVE = /\b(?:sin|sem|niega|nega|no|nao|ni|nem|without|denies)\b/u;
const CLS_ARRIVAL_SOURCES: readonly Section[] = ['hpi', 'unassigned', 'pmh'];
const CLS_TREATED_SOURCES: readonly Section[] = ['pmh', 'unassigned', 'meds', 'hpi'];

function refineRaws(text: string, raws: Raw[]): Raw[] {
  const out: Raw[] = [];
  const piece = (raw: Raw, start: number, end: number, section: Section): Raw | null => {
    let a = start; let b = end;
    while (a < b && /[\s,;]/u.test(text.charAt(a))) a += 1;
    while (b > a && /[\s,;]/u.test(text.charAt(b - 1))) b -= 1;
    return b > a ? { ...raw, start: a, end: b, section, guessed: section === raw.section ? raw.guessed : true } : null;
  };
  for (const raw of raws) {
    const literal = text.slice(raw.start, raw.end);
    const folded = foldPos(literal);
    if (folded.length !== literal.length) { out.push(raw); continue; }
    // HC-CLS-02: a laboratory fragment never carries the ECG or imaging text written after it.
    // Only a fragment that starts with a laboratory value is cut; a run-on dictation stays whole (gold corpus behaviour).
    if ((raw.section === 'labs' || raw.section === 'blood_gas' || raw.section === 'other_tests') && STRICT_START.test(folded)) {
      const cuts = [...folded.matchAll(CLS_STUDY)].map(match => ({ at: match.index ?? 0, label: match[1] ?? '' }))
        .filter(cut => cut.at > 0 && parseLabs(folded.slice(0, cut.at), NO_CTX).length > 0);
      if (cuts.length) {
        const first = piece(raw, raw.start, raw.start + cuts[0]!.at, raw.section);
        if (first) out.push(first);
        cuts.forEach((cut, index) => {
          const next = piece(raw, raw.start + cut.at, raw.start + (cuts[index + 1]?.at ?? literal.length), CLS_STUDY_SECTION(cut.label));
          if (next) out.push(next);
        });
        continue;
      }
    }
    // HC-CLS-01: «Paciente con HTA y DM2 en tratamiento habitual con metformina 850 mg/12 h» → history + habitual drug.
    const treated = CLS_TREATED_SOURCES.includes(raw.section) && !CLS_UNSAFE.test(folded) ? CLS_TREATED.exec(folded) : null;
    const [dxSpan, medSpan] = treated?.indices?.slice(1) ?? [];
    if (treated && dxSpan && medSpan && parseMed(literal.slice(medSpan[0]), 'meds')?.drug) {
      const dxText = literal.slice(dxSpan[0], dxSpan[1]);
      // Split only a list of acronyms («HTA y DM2», «HTA, DL y FA»); any other wording stays one literal fragment.
      const parts = [...dxText.matchAll(/(?:^|,\s*|\s+(?:y|e)\s+)([^,\s]+)(?=\s*,|\s+(?:y|e)\s+|\s*$)/dgu)].map(match => match.indices![1]!);
      const rest = parts.reduceRight((acc, [a, b]) => acc.slice(0, a) + acc.slice(b), dxText).replace(/,|\s(?:y|e)\s|\s/gu, '');
      const acronyms = parts.length > 1 && rest === '' && parts.every(([a, b]) => CLS_ACRONYM.test(dxText.slice(a, b)));
      const dx = acronyms
        ? parts.map(([a, b]) => piece(raw, raw.start + dxSpan[0] + a, raw.start + dxSpan[0] + b, 'pmh'))
        : [piece(raw, raw.start + dxSpan[0], raw.start + dxSpan[1], 'pmh')];
      const med = piece(raw, raw.start + medSpan[0], raw.end, 'meds');
      if (med && dx.every(Boolean)) { out.push(...(dx as Raw[]), { ...med, medicationNegated: false }); continue; }
    }
    // HC-CLS-04: «Acude por disnea súbita de tres horas de evolución» is the reason for consultation. «Acude hoy por…»
    // keeps its validated present-illness destination (NOW_NARRATIVE, gold corpus FID-02), and so does an arrival sentence
    // that carries pertinent negatives («…, niega disnea»; quick-paste contract): the history references it as the reason.
    if (CLS_ARRIVAL_SOURCES.includes(raw.section)) {
      const sentences = sentenceRanges(text, raw.start, raw.end);
      const isArrival = ([a, b]: [number, number]) => CLS_ARRIVAL.test(foldPos(text.slice(a, b))) && !/[¿?]/u.test(text.slice(a, b));
      const arrival = sentences.filter(range => isArrival(range) && !CLS_PERTINENT_NEGATIVE.test(foldPos(text.slice(range[0], range[1]))));
      const withNegatives = raw.section === 'unassigned' ? sentences.filter(range => isArrival(range) && !arrival.includes(range)) : [];
      if (arrival.length || withNegatives.length) {
        for (const [a, b] of sentences) {
          const next = piece(raw, a, b, arrival.some(([x]) => x === a) ? 'chief' : withNegatives.some(([x]) => x === a) ? 'hpi' : raw.section);
          if (next) out.push(next);
        }
        continue;
      }
    }
    out.push(raw);
  }
  return out;
}

/* ---------- identity header and inline headings ---------- */
const IDENT_TOKEN = /\(?\s*(?:nhc|mrn|sns|nif|dni|nie|cip|nhs|processo|utente(?:\s*n\.?\s*[oº°]\.?)?|historia clinica)\s*[:#-]?\s*[a-z]{0,3}\d{3,}\s*\)?|\bsint-[a-z0-9]+(?:-[a-z0-9]+)*|(?:\bnac(?:\.|imiento)?|\bnasc(?:\.|imento)?|fecha de nacimiento|data de nascimento)\s*[:.]?\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4})|\b(?:paciente|nombre|nome|name)\s*:\s*[^\n]{0,60}?(?=\s+-\s|$)/giu;
const HEADER_JUNK = new RegExp(`^(?:[\\s,\\-–]+|${COLLECTION_TOKEN}|${DATE_TOKEN}|\\d{1,2}:\\d{2}|\\([^)]*\\)|\\d{1,3}\\s*(?:a|anos)\\b|\\b[mf]\\b)*`, 'iu');
const headingLabel = (label: string): Section | null => {
  const cleaned = fold(label).replace(/\([^)]*\)/g, ' ').replace(/\bsint-[a-z0-9-]+/g, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{1,2}:\d{2}\b/g, ' ').replace(/[,\-–]+/g, ' ').replace(/\s+[a-z]$/, '').replace(/\s+/g, ' ').trim();
  return LOOKUP.get(cleaned) ?? null;
};
type Header = { contentStart: number; section: Section | null; ctx: Ctx | null };
/** A line carrying identifiers (NHC, birth date, pseudonym, "Patient:") is an identity header: it stays out of the note, but
 *  its date, time and section label are used, and any clinical content after it on the same line is kept. */
function identityHeader(lineText: string): Header | null {
  const folded = foldPos(lineText);
  if (folded.length !== lineText.length) return null;
  const tokens = [...folded.matchAll(IDENT_TOKEN)];
  const last = tokens[tokens.length - 1]; const first = tokens[0];
  if (!last || !first) return null;
  const after = (last.index ?? 0) + last[0].length;
  const junk = HEADER_JUNK.exec(folded.slice(after))?.[0].length ?? 0;
  const rest = folded.slice(after + junk);
  let contentStart: number;
  if (rest.startsWith(':') || rest.startsWith('：')) contentStart = after + junk + 1;
  else contentStart = rest.trim() ? after + junk : lineText.length;
  const prefix = lineText.slice(0, first.index ?? 0);
  let section: Section | null = null;
  for (const segment of prefix.split(/\s+-\s+/)) { section = headingLabel(segment); if (section) break; }
  const range = /(\d{4}-\d{2}-\d{2})\s*(?:a|al|to|-|–)\s*(\d{4}-\d{2}-\d{2})/.exec(lineText);
  const found = findDateTime(range ? lineText.slice((range.index ?? 0) + (range[1]?.length ?? 0)).replace(/^\s*(?:a|al|to|-|–)\s*/, '') : lineText);
  return { contentStart, section, ctx: found ? { date: found.date, time: found.time } : null };
}
const INLINE_LABELS = [...LOOKUP.keys()].filter(label => label.length >= 4).sort((a, b) => b.length - a.length)
  .map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
const INLINE_RE = new RegExp(`(?<=^|[.;)]\\s+|\\s-\\s)(?:${INLINE_LABELS.join('|')})\\s*[:：]`, 'g');
/** Cut points where a known section label starts in the middle of a line ("… urticaria). Tratamiento: …"). */
function inlineSegments(text: string, from: number, to: number): [number, number][] {
  const slice = text.slice(from, to); const folded = foldPos(slice);
  if (folded.length !== slice.length) return [[from, to]];
  const cuts = [...folded.matchAll(INLINE_RE)].map(match => match.index ?? 0).filter(index => index > 0);
  if (!cuts.length) return [[from, to]];
  const bounds = [0, ...cuts, slice.length];
  return bounds.slice(0, -1).map((a, i) => [from + a, from + (bounds[i + 1] ?? slice.length)] as [number, number]);
}

/* ---------- quick free text (telegraphic ES/PT prose without headings) ---------- */
// Every marker is anchored at the START of a clause and is unambiguous on its own; a clause without one keeps the previous
// behaviour (lexical narrative cues or unassigned). Nothing is rewritten: markers only choose cut points and destinations.
const FAMILY_WORD = '(?:padre|madre|hermano|hermana|hermanos|hijo|hija|hijos|abuelo|abuela|tio|tia|primo|prima|pai|mae|irmao|irma|irmaos|filho|filha|avo|familiar(?:es)?(?: de primer grado| de primeiro grau)?)';
const FREE_FAMILY = new RegExp(String.raw`^(?:af\s*(?:[:.]|de\b)|antecedentes? familiares?\b|historia familiar\b|(?:(?:su|sus|el|la|o|a|os|as)\s+)?${FAMILY_WORD}\s+(?:con|com|de \d|fallecid|falecid|murio|morreu|tiene|tem|tuvo|teve|padece|diagnosticad|afect|portador|alergic))`);
const FAMILY_ALLERGY_LEAD = new RegExp(String.raw`^(?:(?:su|sus|el|la|o|a|os|as)\s+)?${FAMILY_WORD}\s+(?:(?:con|com|tiene|tem)\s+alergias?|alergic[oa]s?)\b`, 'u');
const FREE_MARKERS: [Section, RegExp][] = [
  ['pmh_surgical', /^(?:aq\s*[:.]|iqx\b|iq\s*:|intervenid[oa]s?\s+(?:de|por|em|en)\b|operad[oa]s?\s+(?:de|por|em|en)\b|antecedentes? (?:quirurgicos?|cirurgicos?)\b|cirugias? previas?\b|cirurgias? previas?\b)/],
  ['allergies', /^(?:alerg|namc\b|nkda\b|(?:sin|sem|niega|nega|no|nao)\s+(?:(?:refiere|tiene|presenta|tem|conocen?)\s+)?(?:alerg|reac\w* alergic))/],
  ['meds', /^(?:(?:ultima|last) (?:dosis|dose|toma) (?:de |do |da |of )?[a-z]|(?:en (?:su )?domicilio|em casa|no domicilio|at home)\s+(?:toma|tomaba|tomava|takes|took|was taking)\b|(?:no\s+|nao\s+)?(?:toma|tomaba)\b(?!\s+de\b)|en tratamiento con\b|em tratamento com\b|(?:tratamiento|tto\.?|medicacion|medicacao|terapeutica|tratamento) (?:habitual|cronic[oa]|domiciliari[oa])\b|medicad[oa] com\b|(?:sin|sem) (?:tratamiento|tratamento|medicacion|medicacao)(?: habitual| cronic[oa])?\b|habitualmente toma\b|refiere tomar\b|refere tomar\b)/],
  ['vitals', /^(?:(?:ta|pa|tas|fc|fr|sat\w*|spo2|sato2|glasgow|gcs)\s*[:=]?\s*[<>]?\s*\d|(?:(?:temp(?:eratura)?|t[ªa°])(?:\s+(?:axilar|timpanica|rectal|retal|oral|bucal|sublingual|central|periferica|esofagica|vesical|cutanea|frontal|axillary|tympanic|core))?\s*[:=]?\s*(?:3\d|4[0-2])(?:[.,]\d)?\s*(?:º|°|ºc|°c|c)?|t\s*[:=]?\s*(?:3\d|4[0-2])(?:[.,]\d)?\s*(?:(?:º|°)\s*c?|c))(?![\d/])(?![.,]\d)(?!\s*(?:dias?|d|horas?|h|hs|hrs?|semanas?|sem|mes(?:es)?|anos?|minutos?|min|segundos?|seg|days?|hours?|weeks?|months?|years?)(?![a-z])))/],
  ['exam', /^(?:a la exploracion\b|ao exame\b|exploracion(?: fisica)?\b|exame (?:fisico|objetivo|objectivo)\b|ef\s*[:.]|eo\s*[:.]|consciente\b|lucid[oa]\b|orientad[oa]\b|desorientad[oa]\b|ac\s*[:.]|acp\s*[:.]|auscultacion\b|auscultacao\b|ap\s*:?\s*(?:mvc|mv\b|murmullo|crepitantes|roncus|sibilancias)|abdomen\s*(?::|blando|depresible|globuloso|distendido|doloroso|no doloroso)|mmii\b|eeii\b|murmullo vesicular\b|eupneic|taquipneic|normocoloread|normohidratad|bien perfundid|bem perfundid|afebril\b|apiretic)/],
  ['ecg', /^(?:ecg|ekg|electrocardiograma|eletrocardiograma)\b/],
  ['radiology', /^(?:rx\b|radiografia\b|tc\b|tac\b|angio-?tc\b|angio-?tac\b|tomografia\b|rm\b|rmn\b|resonancia\b|ressonancia\b|ct\b|ctpa\b|cta\b|mri\b|(?:chest )?x-?ray\b)/],
  ['ultrasound', /^(?:pocus\b|eco\b|ecografia\b|ecoscopia\b|ecocardiograma\b|ecocardio\b)/],
  ['blood_gas', /^(?:gasometria\b|gsa\b|gsv\b)/],
  ['labs', /^(?:analitica\b|analisis de sangre\b|analises\b|laboratorio\b|labs?\b|hemograma\b|bioquimica\b|coagulacion\b)/],
  ['evolution', /^(?:evolucion\b|evoluciona\b|evolucao\b|evolui\b|durante (?:su |la |a )?(?:estancia|observacion|permanencia|internamento)\b|tras (?:el |la )?(?:tratamiento|analgesia|sueroterapia)\b|apos (?:o |a )?(?:tratamento|analgesia)\b|posteriormente\b|reevaluad[oa]\b|reavaliad[oa]\b|reevaluacion\b|reavaliacao\b|a las \d+\s*h\b|mejoria\b|melhoria\b|empeoramiento\b|agravamento\b)/],
  ['plan', /^(?:plan\b|plano\b|se (?:decide|solicita|cursa|deriva|pide)\b|solicito\b|pido\b|ingreso en\b|ingresa en\b|internamento\b|alta (?:a|al|con|com|para)\b|derivar\b|derivacion\b|control (?:en|por|em|pelo)\b|cita en\b|interconsulta\b|seguimiento\b|seguimento\b|vigilancia\b|pendiente de\b|pendente de\b)/],
  ['pmh', /^(?:ap\s*[:.]|app\s*[:.]|antecedentes?\b|(?:con|com|sin|sem|niega|nega|no|nao) antecedentes?\b|historia (?:previa )?de\b|como antecedentes?\b)/],
  ['hpi', /^(?:(?:acude|consulta|viene|ingresa|trasladad[oa]|derivad[oa]|traid[oa]|vem|veio|chega|recorre)\s+(?:por|a|al|ao|desde|com|con)\b|(?:cuadro de|quadro de|desde hace|ha cerca de|desde (?:ayer|hoy|anoche|ontem|hoje))\b|(?:refiere|refere)\s+(?:dolor|dor|disnea|dispneia|fiebre|febre|nauseas?|vomitos?|mareo|tontura|palpitaciones|palpitacoes|cefalea|cefaleia|tos|astenia|sincope)\b)/],
];
const HPI_ARRIVAL = /^(?:acude|consulta|viene|ingresa|trasladad[oa]|derivad[oa]|traid[oa]|vem|veio|chega|recorre)\s+(?:por|a|al|ao|desde|com|con)\b/;
const FREE_VITAL_LABEL =/^(?:ta|pa|fc|fr|sat|spo2|sato2|glasgow|gcs)\b/;
/** Destination announced by an unambiguous marker at the start of a folded clause, or null. */
function freeSectionOf(foldedClause: string): Section | null {
  const clause = foldedClause.replace(/^[\s\-•*·>]+/u, '');
  if (FREE_FAMILY.test(clause)) return 'pmh_family';
  for (const [section, marker] of FREE_MARKERS) if (marker.test(clause)) return section;
  if (STRICT_START.test(clause)) return FREE_VITAL_LABEL.test(clause) ? 'vitals' : 'labs';
  return null;
}
/** A new marker starts a new fragment unless it continues the same kind of data. Allergies and drugs are one entry each. */
function splitsFrom(current: Section | null, next: Section): boolean {
  if (current === null) return true;
  // Two radiology studies ("Rx tórax sin infiltrado, TC pendiente") are two literal entries.
  if (current === next) return next === 'allergies' || next === 'meds' || next === 'radiology';
  const family = (section: Section) => (section === 'blood_gas' ? 'labs' : section);
  if (family(current) === family(next)) return false;
  return !((current === 'ecg' || current === 'ultrasound' || current === 'radiology') && (next === 'vitals' || next === 'labs' || next === 'blood_gas'));
}

const DEMO_SUBJECT = /^(?:(?:el|la|o|a)\s+)?(?:paciente|pte\.?|doente|utente)(?![\p{L}])/u;
const DEMO_SEX = /^(?:sexo\s*:?\s*)?(varon|hombre|mujer|masculino|femenino|feminino|homem|mulher)(?![\p{L}])/u;
const DEMO_AGE = /^(?:de\s+|com\s+|(?:edad|idade)\s*:?\s*)?((\d{1,3})\s*(?:anos|ano|aa|a(?!\s*\d))(?![\p{L}\d]))\.?(?:\s+de\s+(?:edad|idade))?/u;
const DEMO_AGE_LABEL = /^(?:edad|idade)\b/;
const MALE = new Set(['varon', 'hombre', 'masculino', 'homem']);
/** Explicit age and sex at the very start of a fragment ("Varón de 72 años", "Mulher, 54 anos", "Paciente de 80 años").
 *  Offsets are relative to `text`; `leadEnd` is where the demographic lead ends. Nothing is inferred from pronouns,
 *  grammatical gender or kinship words. */
export function findDemographics(text: string): (PatientDemographics & { leadEnd: number }) | null {
  const folded = foldPos(text);
  if (folded.length !== text.length) return null;
  let at = /^[\s\-•*·>]*/u.exec(folded)?.[0].length ?? 0;
  let subject = false; let ageLabelled = false; let leadEnd = at;
  let sex: PatientDemographics['sex'] = null; let age: PatientDemographics['age'] = null;
  const skipSeparator = () => { at += /^\s*,?\s*/.exec(folded.slice(at))?.[0].length ?? 0; };
  const lead = DEMO_SUBJECT.exec(folded.slice(at));
  if (lead) { subject = true; at += lead[0].length; leadEnd = at; skipSeparator(); }
  for (let round = 0; round < 2; round += 1) {
    const rest = folded.slice(at);
    const sexMatch: RegExpExecArray | null = sex ? null : DEMO_SEX.exec(rest);
    if (sexMatch) {
      const word: string = sexMatch[1] ?? '';
      const start: number = at + sexMatch[0].length - word.length;
      sex = { value: MALE.has(word) ? 'male' : 'female', raw: text.slice(start, start + word.length), start, end: start + word.length };
      at += sexMatch[0].length; leadEnd = at; skipSeparator();
      continue;
    }
    const ageMatch: RegExpExecArray | null = age ? null : DEMO_AGE.exec(rest);
    if (ageMatch) {
      const value: number = Number(ageMatch[2]);
      if (!(value >= 0 && value <= 120)) break;
      if (DEMO_AGE_LABEL.test(rest)) ageLabelled = true;
      const start: number = at + ageMatch[0].indexOf(ageMatch[1] ?? '');
      const end: number = start + (ageMatch[1]?.length ?? 0);
      age = { value, raw: text.slice(start, end), start, end };
      at += ageMatch[0].length; leadEnd = at; skipSeparator();
      continue;
    }
    break;
  }
  // An age alone ("3 años de evolución") is not the patient's age without an explicit subject, sex or "edad".
  if (age && !sex && !subject && !ageLabelled) age = null;
  if (!sex && !age) return null;
  return { sex, age, leadEnd };
}
const FREE_UNCERTAIN = /\b(?:posibles?|probables?|sospecha|sospechos[oa]s?|a descartar|descartar|no se descarta|dudos[oa]s?|impresiona|parece|possive(?:l|is)|provave(?:l|is)|suspeita|duvidos[oa]s?|nao se exclui|a excluir|vs)\b|[¿?]/;

/** Clauses of quick free text: sentences and semicolons, then commas or lower-case full stops followed by an unambiguous
 *  marker of a different kind of data. Parentheses are never cut. */
const STATUS_CONTINUES: ReadonlySet<Section> = new Set<Section>(['radiology', 'ecg', 'ultrasound', 'other_tests', 'labs', 'blood_gas']);
/**
 * REG-TEST-01/05/07/08 (Gemini P1 matrix): a clause that only states the status of the test written just before it on the
 * same line ("TC no realizada; pendiente de realización", "CT performed; report pending", "Na 134 mmol/L; pendiente de
 * repetición") stays in that test's fragment, so the status is read on the whole statement with one provenance. It is never
 * a separate study, a plan item or unclassified text.
 */
function mergeStatusClauses(text: string, raws: Raw[]): Raw[] {
  const out: Raw[] = [];
  for (const raw of raws) {
    const last = out[out.length - 1];
    if (last && STATUS_CONTINUES.has(last.section) && raw.start >= last.end
      && /^[\s;,]*$/.test(text.slice(last.end, raw.start)) && STATUS_ONLY_CLAUSE.test(fold(text.slice(raw.start, raw.end)).trim())) {
      out[out.length - 1] = { ...last, end: raw.end };
      continue;
    }
    out.push(raw);
  }
  return out;
}
function freeClauses(text: string, from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of sentenceRanges(text, from, to)) {
    for (const [relativeStart, relativeEnd] of splitOutside(text.slice(a, b), /;/)) {
      const range = trimRange(text, a + relativeStart, a + relativeEnd);
      if (!range) continue;
      const [start, end] = range;
      const slice = text.slice(start, end); const folded = foldPos(slice);
      if (folded.length !== slice.length) { out.push(range); continue; }
      const cuts: [number, number][] = [];
      let current = freeSectionOf(folded);
      const demo = findDemographics(slice);
      if (demo && demo.leadEnd < folded.length) {
        const after = folded.slice(demo.leadEnd);
        const comma = /^\s*,\s*/.exec(after);
        const joined = /^\s+(?:con|com)\s+/.exec(after);
        if (comma && demo.leadEnd + comma[0].length < folded.length) {
          cuts.push([demo.leadEnd, demo.leadEnd + comma[0].length]);
          current = freeSectionOf(folded.slice(demo.leadEnd + comma[0].length));
        } else if (joined && classifyFragment(slice.slice(demo.leadEnd + joined[0].length)) === 'pmh') {
          const space = /^\s+/.exec(after)?.[0].length ?? 0;
          cuts.push([demo.leadEnd, demo.leadEnd + space]);
          current = 'pmh';
        }
      }
      let depth = 0;
      for (let i = cuts.at(-1)?.[1] ?? 0; i < folded.length; i += 1) {
        const char = folded[i];
        if (char === '(') { depth += 1; continue; }
        if (char === ')') { depth = Math.max(0, depth - 1); continue; }
        if (depth > 0 || (char !== ',' && char !== '.')) continue;
        const space = /^\s+/.exec(folded.slice(i + 1));
        if (!space) continue;
        const next = i + 1 + space[0].length;
        const section = freeSectionOf(folded.slice(next));
        if (!section || !splitsFrom(current, section)) continue;
        // "Dolor torácico, desde hace 2 h": a time course continues the complaint; only an arrival verb opens the episode.
        if (section === 'hpi' && !HPI_ARRIVAL.test(folded.slice(next))) continue;
        cuts.push([char === '.' ? i + 1 : i, next]); current = section;
      }
      let pieceStart = 0;
      for (const [pieceEnd, nextStart] of cuts) {
        const piece = trimRange(text, start + pieceStart, start + pieceEnd);
        if (piece) out.push(piece);
        pieceStart = nextStart;
      }
      const last = trimRange(text, start + pieceStart, end);
      if (last) out.push(last);
    }
  }
  return out;
}

type Raw = { section: Section; guessed: boolean; start: number; end: number; ctx: Ctx; medicationNegated?: boolean; /** C43/W1 */ provisionalLabel?: string; episodeDateHeader?: true; /** The entry's own date: dates written inside its text do not replace it. */ fixedDate?: string; /** Comes from the quick free-text input. */ free?: true };
const EPISODE_DATE_HEADER = new RegExp(`^(?:fecha del episodio|data do episodio|date of (?:the )?episode)\\s*[:：]\\s*${DATE_TOKEN}(?:${TIME_AFTER_DATE.source}(?:\\s*h)?)?\\.?$`);
/** "[2026-05-02] Urgencia: pneumonia …": a dated history entry with its own date and type label. */
const DATED_ENTRY = /^\s*\[?(\d{4}-\d{2}-\d{2})\]?\s*[-–:]?\s*([\p{L}][\p{L} ]{2,25}?)\s*:\s*(\S.*)$/u;
const PLAN_MEDICATION_ACTION = '(?:administrar|iniciar|pautar|prescr(?:ibir|ever)|indicar|dar|tomar|usar|reintrodu(?:cir|zir)|continuar)';
const PLAN_PROHIBITION_HEADING = new RegExp(String.raw`^(?:no|nao)\s+${PLAN_MEDICATION_ACTION}$`);
const PLAN_AFFIRMATIVE_ACTION = new RegExp(String.raw`^${PLAN_MEDICATION_ACTION}\b`);
const PLAN_LIST_PREFIX = /^([ \t]*)((?:[-•*·>]|\d+[.)])\s+)?/u;

function startsAffirmativePlanAction(text: string): boolean {
  const folded = fold(text);
  return CUE_PREFIX.test(folded) || PLAN_AFFIRMATIVE_ACTION.test(folded);
}

function extractRaw(doc: SourceDoc, docType: DocType | null, reference: string | null, effectivePlanStart?: number, quickPaste = false, narrative = false): { raws: Raw[]; excluded: number } {
  const raws: Raw[] = []; let excluded = 0;
  let section: Section = 'unassigned'; let guessed = false;
  let ctx: Ctx = { date: doc.docDate, time: doc.docTime ?? null };
  const text = doc.text;
  const modalityDoc = docType === 'ecg' || docType === 'ultrasound' || docType === 'radiology';
  // Quick text that opens with one modality and starts another sentence with a DIFFERENT modality is mixed free text,
  // not a monomodal report: it goes through pushFree instead of inheriting the document's modality.
  const leadModality = (a: number, b: number): Section | null => {
    const found = freeSectionOf(foldPos(text.slice(a, b)));
    return found === 'ecg' || found === 'ultrasound' || found === 'radiology' ? found : null;
  };
  const quickSentences: [number, number][] = quickPaste && modalityDoc ? sentenceRanges(text, 0, text.length) : [];
  const firstModality = quickSentences[0] ? leadModality(quickSentences[0][0], quickSentences[0][1]) : null;
  const mixedModalities = firstModality !== null && quickSentences.slice(1).some(([a, b]) => {
    const other = leadModality(a, b);
    return other !== null && other !== firstModality;
  });
  const defaultSection: Section | null = !mixedModalities && (docType === 'ecg' || docType === 'ultrasound' || docType === 'radiology') ? docType : null;
  let planProhibition: { listIndent: number | null } | null = null;
  // C43/W1: label of the provisional diagnosis heading in force; any other heading closes it.
  let provisionalHeading: string | null = null;
  const addRaw = (raw: Raw) => {
    const qualified = provisionalHeading !== null && raw.section === 'diagnoses' ? { ...raw, provisionalLabel: provisionalHeading } : raw;
    const marked = planProhibition ? { ...qualified, medicationNegated: true } : qualified;
    raws.push(quickPaste ? { ...marked, free: true } : marked);
  };
  let paragraph: { start: number; end: number; ctx: Ctx } | null = null;
  const flushParagraph = () => {
    if (paragraph) addRaw({ section, guessed, start: paragraph.start, end: paragraph.end, ctx: paragraph.ctx });
    paragraph = null;
  };
  const BACKGROUND: Section[] = ['pmh', 'pmh_surgical', 'pmh_family', 'habits'];
  /**
   * HC-LIBRE: a background paragraph ("Antecedentes: HTA, FA, histerectomía en 2010. Madre con cáncer de mama. No fuma.") is split
   * by sentence and clause so that family history, habits and surgery never read as the patient's own medical history.
   * Only moves between background sections; a clause without its own cue stays with the previous one.
   */
  const pushBackground = (start: number, end: number, sectionNow: Section, guessedNow: boolean) => {
    const groups: { section: Section; changed: boolean; start: number; end: number }[] = [];
    for (const [sa, sb] of sentenceRanges(text, start, end)) {
      const sentence = fold(text.slice(sa, sb));
      const hits = new Set(NARRATIVE_RULES.filter(([re]) => re.test(sentence)).map(([, section]) => section).filter(section => BACKGROUND.includes(section)));
      const [only] = [...hits];
      const sentenceSection = hits.size === 1 && only && only !== 'pmh' ? only : null;
      const pieces: [number, number][] = [];
      if (sentenceSection) pieces.push([sa, sb]);
      else {
        const slice = text.slice(sa, sb); let depth = 0; let from = 0;
        for (let i = 0; i < slice.length; i += 1) {
          const char = slice[i];
          if (char === '(') depth += 1; else if (char === ')') depth = Math.max(0, depth - 1);
          else if (depth === 0 && (char === ';' || (char === ',' && /\s/.test(slice[i + 1] ?? '')))) { pieces.push([sa + from, sa + i]); from = i + 1; }
        }
        pieces.push([sa + from, sb]);
      }
      let first = true;
      for (const [pa, pb] of pieces) {
        const range = trimRange(text, pa, pb);
        if (!range) continue;
        const cue = sentenceSection ?? classifyNarrative(fold(text.slice(range[0], range[1])));
        const own = cue && BACKGROUND.includes(cue) && cue !== 'pmh' ? cue : null;
        const last = groups.at(-1);
        const target = own ?? (first ? sectionNow : last?.section ?? sectionNow);
        if (last && last.section === target && !own && !first) { last.end = range[1]; continue; }
        if (last && last.section === target && target === sectionNow && !first && !own) { last.end = range[1]; continue; }
        groups.push({ section: target, changed: target !== sectionNow, start: range[0], end: range[1] });
        first = false;
      }
    }
    for (const group of groups) addRaw({ section: group.section, guessed: group.changed ? true : guessedNow, start: group.start, end: group.end, ctx });
  };
  const push = (start: number, end: number, sectionNow: Section, guessedNow: boolean) => {
    if (narrative && BACKGROUND.includes(sectionNow)) { flushParagraph(); pushBackground(start, end, sectionNow, guessedNow); return; }
    if (LIST_SECTIONS.includes(sectionNow)) {
      flushParagraph();
      const medLike = sectionNow === 'meds' || sectionNow === 'treatments_given' || sectionNow === 'plan';
      const bySentence = medLike || sectionNow === 'allergies' || sectionNow === 'diagnoses';
      const ranges = sectionNow === 'other_tests' ? testSentenceRanges(text, start, end)
        : bySentence ? sentenceRanges(text, start, end) : [[start, end] as [number, number]];
      for (const [sa, sb] of ranges) {
        const slice = text.slice(sa, sb);
        if (sectionNow === 'other_tests' && ECG_NARRATIVE.test(fold(slice))) {
          addRaw({ section: 'ecg', guessed: true, start: sa, end: sb, ctx });
          continue;
        }
        const abs = (pieces: [number, number][]) => pieces.map(([a, b]) => [sa + a, sa + b] as [number, number]);
        const semicolons = abs(splitOutside(slice, /;/));
        const commas = abs(splitOutside(slice, /[;,]/));
        // Commas split only where each piece is its own entry: an allergen under its own heading, or a drug with its own dose.
        let useful = sectionNow === 'allergies' && !guessedNow ? commas
          : medLike && commas.length > 1 && commas.every(([a, b]) => parseMed(text.slice(a, b), sectionNow) !== null) ? commas : semicolons;
        if (medLike) useful = useful.flatMap(([a, b]) => splitMedClauses(text, a, b));
        for (const [a, b] of useful) {
          const range = trimRange(text, a, b);
          if (!range) continue;
          // Inline plans can start with a drug before a separately labelled observation.
          if (narrative && sectionNow === 'plan' && !planProhibition) {
            const kind = temporalSpo2Observation(text.slice(...range));
            if (kind) {
              addRaw({ section: kind === 'valid' ? 'vitals' : 'unassigned', guessed: kind === 'valid', start: range[0], end: range[1], ctx });
              continue;
            }
          }
          const unknownLead = /^\s*([\p{L}][\p{L}./ ]{0,24}?)\s*[:：]\s*\S/u.exec(text.slice(range[0], range[1]));
          if (!guessedNow && sa > start && unknownLead && !FACT_LABELS.has(fold(unknownLead[1] ?? '')) && (unknownLead[1] ?? '').trim().split(/\s+/).length <= 3) {
            const found = classifyLine(text.slice(range[0], range[1]));
            addRaw({ section: found ? found.section : 'unassigned', guessed: Boolean(found), start: range[0], end: range[1], ctx });
            continue;
          }
          // A piece inferred as an allergy only because its sentence mentions one stays unclassified unless it is itself about allergy.
          const own = sectionNow === 'allergies' && guessedNow && !ALLERGY_CUE.test(foldPos(text.slice(range[0], range[1]))) && !parseCorrection(text.slice(range[0], range[1]));
          addRaw({ section: own ? 'unassigned' : sectionNow, guessed: own ? false : guessedNow, start: range[0], end: range[1], ctx });
        }
      }
      return;
    }
    const range = trimRange(text, start, end);
    if (!range) return;
    if (!paragraph || section !== sectionNow || guessed !== guessedNow) { flushParagraph(); section = sectionNow; guessed = guessedNow; paragraph = { start: range[0], end: range[1], ctx }; }
    else paragraph = { start: paragraph.start, end: range[1], ctx: paragraph.ctx };
  };
  const pushFree = (from: number, to: number) => {
    let previous: Section | null = paragraph && guessed ? section : null;
    for (const [clauseStart, end] of freeClauses(text, from, to)) {
      let start = clauseStart;
      let destination: Section | undefined;
      // A short label inside the paragraph ("…, AP: HTA", "ECG: RS") names its own data; the label is not part of the item.
      const found = detectHeading(text.slice(start, end));
      // "AP: MVC" is pulmonary auscultation, not "antecedentes personales".
      const heading = found && !(found.section === 'pmh' && freeSectionOf(foldPos(text.slice(start, end))) === 'exam') ? found : null;
      if (heading) {
        provisionalHeading = heading.provisional ? heading.label : null;
        if (!heading.rest.trim()) { previous = heading.section; continue; }
        // C43/W1: a provisional label stays in the item it qualifies.
        start += heading.provisional ? heading.labelOffset : heading.restOffset; destination = heading.section;
      }
      const literal = text.slice(start, end);
      const folded = fold(literal);
      const marker = freeSectionOf(foldPos(literal));
      const demographic = findDemographics(literal);
      if (!destination) {
        const onlyDemographic = demographic !== null && !literal.slice(demographic.leadEnd).replace(/[\s.,;:]+/gu, '');
        const missingMeds = /^(?:(?:medicacion|medicacao|tratamiento|tratamento) habitual|home medications?)\b/.test(folded) && undocumentedHistory(folded, 'meds');
        const continuedMed = previous === 'meds' && DOSE_RE.test(foldPos(literal)) && parseMed(literal, 'meds') !== null;
        // A hedged statement ("posible agudización de asma") is not an established antecedent.
        const narrative = quickNarrativeSection(literal);
        const narrativeSafe = narrative === 'pmh' && FREE_UNCERTAIN.test(foldPos(literal)) ? null : narrative;
        // Family history outranks every other cue: "madre alérgica a…" is never the patient's allergy.
        destination = (marker === 'pmh_family' ? marker : undefined) ?? classifyLine(literal)?.section ?? marker ?? narrativeSafe
          ?? (onlyDemographic ? 'hpi' : undefined) ?? (missingMeds ? 'meds' : undefined)
          ?? (continuedMed ? 'meds' : previous === 'hpi' && QUICK_NEGATED_SYMPTOM.test(folded) ? 'hpi' : undefined);
      }
      // A new demographic lead ("Mujer de 54 años. Mujer de 53 años.") or a new explicit radiology study opens its own
      // item: never merge it into the open paragraph, so no age or study is lost or mixed with another.
      if (paragraph && (demographic !== null || (destination === 'radiology' && marker === 'radiology'))) flushParagraph();
      push(start, end, destination ?? 'unassigned', Boolean(destination));
      previous = destination ?? null;
    }
  };
  /** First later clause of an inline-headed quick text that clearly starts another kind of data. */
  const freeBoundary = (start: number, end: number, current: Section): number | undefined => {
    for (const [a, b] of freeClauses(text, start, end).slice(1)) {
      const clause = text.slice(a, b);
      if ((current === 'meds' || current === 'allergies') && startsQuickHistory(clause)) return a;
      const next = freeSectionOf(foldPos(clause)) ?? detectHeading(clause)?.section ?? null;
      if (next && next !== current && splitsFrom(current, next) && (next !== 'hpi' || HPI_ARRIVAL.test(fold(clause)))) return a;
    }
    return undefined;
  };
  const pushHeadless = (from: number, to: number) => {
    if (quickPaste) { pushFree(from, to); return; }
    let previous: Section | null = null;
    for (const [a, b] of sentenceRanges(text, from, to)) {
      for (const [relativeStart, relativeEnd] of splitOutside(text.slice(a, b), /;/)) {
        const start = a + relativeStart; const end = a + relativeEnd;
        const literal = text.slice(start, end);
        const folded = fold(literal);
        const canonical = classifyLine(literal)?.section;
        const narrative = quickPaste ? quickNarrativeSection(literal) : null;
        const missingMeds = quickPaste && /^(?:(?:medicacion|medicacao|tratamiento|tratamento) habitual|home medications?)\b/.test(folded) && undocumentedHistory(folded, 'meds');
        const destination: Section | undefined = canonical ?? narrative
          ?? (missingMeds ? 'meds' : previous === 'hpi' && QUICK_NEGATED_SYMPTOM.test(folded) ? 'hpi' : undefined);
        push(start, end, destination ?? 'unassigned', Boolean(destination));
        previous = destination ?? null;
      }
    }
  };
  const handle = (from: number, to: number) => {
    const lineText = text.slice(from, to);
    if (!lineText.trim()) { flushParagraph(); return; }
    const inEffectivePlan = effectivePlanStart !== undefined && from >= effectivePlanStart;
    const heading = detectHeading(lineText);
    if (heading) {
      flushParagraph(); planProhibition = null;
      provisionalHeading = heading.provisional ? heading.label : null;
      // Reassessment is a subsection within an explicitly supplied plan.
      section = inEffectivePlan && heading.section === 'evolution' ? 'plan' : heading.section;
      guessed = false;
      const labelTime = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(lineText.slice(0, heading.restOffset));
      if (labelTime) ctx = { date: ctx.date, time: `${String(labelTime[1]).padStart(2, '0')}:${labelTime[2]}` };
      if (docType === 'discharge' && section === 'plan' && /^\W*(?:tratamiento|tratamento)\b/i.test(fold(lineText))) section = 'meds';
      // Quick text "AP: MVC sin ruidos" is pulmonary auscultation, not "antecedentes personales".
      if (quickPaste && section === 'pmh' && freeSectionOf(foldPos(lineText)) === 'exam') section = 'exam';
      if (heading.rest.trim()) {
        // C43/W1: a provisional label stays in the item it qualifies.
        const start = from + (heading.provisional ? heading.labelOffset : heading.restOffset);
        // A sentence clearly about the current illness or history does not inherit
        // an inline medication/allergy heading from an earlier sentence.
        const quickBoundary = quickPaste && (section === 'meds' || section === 'allergies')
          ? sentenceRanges(text, start, to).slice(1).find(([a, b]) => startsQuickHistory(text.slice(a, b)))?.[0] : undefined;
        // Telegraphic quick text: the label covers its own data only, up to the next unambiguous marker of other data.
        const markerBoundary = quickPaste ? freeBoundary(start, to, section) : undefined;
        const boundary = quickBoundary === undefined ? markerBoundary
          : markerBoundary === undefined ? quickBoundary : Math.min(quickBoundary, markerBoundary);
        let headEnd = boundary ?? to;
        if (boundary !== undefined) while (headEnd > start && /[\s,]/u.test(text.charAt(headEnd - 1))) headEnd -= 1;
        push(start, headEnd, section, false);
        if (boundary !== undefined) pushHeadless(boundary, to);
      }
      return;
    }
    const unknown = /^\s*(?:[-•*]\s*)?([\p{L}][\p{L}./ ]{0,24}?)\s*[:：]\s*([^\s\d<>].*)?$/u.exec(lineText);
    const label = unknown?.[1]?.trim();
    const unknownHeading = label && !FACT_LABELS.has(fold(label)) && label.split(/\s+/).length <= 3;
    let partOfProhibitedList = false;
    if (planProhibition) {
      const prefix = PLAN_LIST_PREFIX.exec(lineText);
      const indent = prefix?.[1]?.length ?? 0;
      if (prefix?.[2]) planProhibition.listIndent ??= indent;
      partOfProhibitedList = Boolean(prefix?.[2]) || (planProhibition.listIndent !== null && indent > planProhibition.listIndent);
      // Plain entries can follow an unbulleted prohibition until an independent medication action begins.
      if (!partOfProhibitedList && (planProhibition.listIndent !== null || startsAffirmativePlanAction(lineText))) {
        flushParagraph(); planProhibition = null;
      }
    }
    // Explicit prohibition headings scope their own entries. Documentary negations do not open a list.
    if (inEffectivePlan && unknownHeading && !partOfProhibitedList) {
      flushParagraph();
      planProhibition = PLAN_PROHIBITION_HEADING.test(fold(label)) ? { listIndent: null } : null;
    }
    if (planProhibition) {
      const fragments = sentenceRanges(text, from, to).flatMap(([start, end]) =>
        splitOutside(text.slice(start, end), /;/).map(([a, b]) => [start + a, start + b] as const));
      const affirmative = fragments.slice(1).find(([start, end]) => startsAffirmativePlanAction(text.slice(start, end)));
      if (affirmative) {
        handle(from, affirmative[0]);
        flushParagraph(); planProhibition = null;
        handle(affirmative[0], to);
        return;
      }
    }
    if (section === 'unassigned' && defaultSection) { section = defaultSection; guessed = true; }
    if (narrative && section === 'unassigned') { placeSentences(from, to); return; }
    // C47 B1/B2: a separate observation line can follow a plan. Its written SpO2 observations go to vitals (an
    // out-of-range one stays unclassified); any other sentence of the line, and every later line, keeps the plan heading.
    if (narrative && section === 'plan' && !planProhibition) {
      const clauses = (a: number, b: number) => splitOutside(text.slice(a, b), /;/)
        .map(([x, y]) => trimRange(text, a + x, a + y)).filter((range): range is [number, number] => range !== null)
        .map(range => ({ range, kind: temporalSpo2Observation(text.slice(...range)) }));
      const sentences = sentenceRanges(text, from, to);
      if (sentences[0] && clauses(...sentences[0])[0]?.kind) {
        flushParagraph();
        for (const [a, b] of sentences) {
          const parts = clauses(a, b);
          if (parts.every(part => part.kind === null)) { push(a, b, 'plan', guessed); continue; }
          for (const { range, kind } of parts) {
            if (kind === null) push(range[0], range[1], 'plan', guessed);
            else addRaw({ section: kind === 'valid' ? 'vitals' : 'unassigned', guessed: kind === 'valid', start: range[0], end: range[1], ctx });
          }
        }
        return;
      }
    }
    if (quickPaste && (section === 'meds' || section === 'allergies') && (startsQuickHistory(lineText) || leavesAllergySection(section, lineText))) {
      pushHeadless(from, to);
      return;
    }
    // C47 «PA tras Alergias», recorrido principal de HC (narrative): la misma evidencia positiva —la línea ABRE con etiqueta y valor
    // medido— la clasifica por frases en lugar de heredar alergias/medicación. La procedencia es el mismo rango literal.
    if (narrative && leavesAllergySection(section, lineText)) {
      flushParagraph();
      placeSentences(from, to);
      return;
    }
    // C47 (Codex CHANGES_REQUIRED, 731c9109): the same evidence for an imported document (file/PDF/dictation, neither quick
    // paste nor narrative), which feeds the classic plan: the line is classified by sentence instead of inheriting allergies.
    if (!quickPaste && !narrative && leavesAllergySection(section, lineText)) {
      flushParagraph();
      pushHeadless(from, to);
      return;
    }
    if (section === 'unassigned' || (quickPaste && guessed && defaultSection === null)) {
      pushHeadless(from, to);
      return;
    }
    // An unrecognised "Label: text" starts its own block instead of being absorbed into the previous section.
    if (unknown?.[2] && unknownHeading && !['ecg', 'ultrasound', 'radiology'].includes(section)) {
      flushParagraph(); section = 'unassigned'; guessed = false;
      const found = classifyLine(lineText);
      push(from, to, found ? found.section : 'unassigned', found ? true : false);
      return;
    }
    // HC-LIBRE: a headingless line after a test report ("Rx tórax: …") that is clearly other content ends the report and
    // is placed sentence by sentence, instead of inheriting the test section.
    if (narrative && (section === 'ecg' || section === 'radiology' || section === 'ultrasound')) {
      // The line's first sentence decides: a later vital sign ("… A las 2 h SatO2 94%") must not keep it inside the report.
      const [first] = sentenceRanges(text, from, to);
      const lead = first ? text.slice(first[0], first[1]) : lineText;
      const own = classifyLine(lead, narrativeEligible(lead));
      if (own && own.section !== section && !['vitals', 'labs', 'blood_gas', 'ecg', 'radiology', 'ultrasound', 'other_tests'].includes(own.section)) {
        flushParagraph(); section = 'unassigned'; guessed = false;
        placeSentences(from, to);
        return;
      }
    }
    // A line of its own can end a narrative heading. Reuse the classifier and
    // keep exact source boundaries instead of appending a measurement to the complaint.
    // The independent plan uses quick paste. Share the allergy boundary there
    // without changing how that route handles measurements.
    if ((narrative || quickPaste) && (section === 'chief' || section === 'hpi' || section === 'pmh')) {
      const lead = fold(lineText);
      const separateWeight = narrative && /^(?:peso|weight)\b/u.test(lead) && classifyLine(lead.split(';', 1)[0]!, true)?.section === 'vitals';
      if (separateWeight || freeSectionOf(lead) === 'allergies') {
        flushParagraph();
        placeSentences(from, to);
        return;
      }
    }
    // A simple relative-led allergy after a background heading belongs to
    // family history. Leave mixed clauses or a second subject to normal review.
    if (quickPaste && (section === 'pmh' || section === 'pmh_family') && FAMILY_ALLERGY_LEAD.test(fold(lineText)) &&
        !/[,;]|\b(?:paciente|enfermo|enferma|pero|mas|y|e)\b/u.test(fold(lineText)) && sentenceRanges(text, from, to).length === 1) {
      flushParagraph();
      push(from, to, 'pmh_family', true);
      return;
    }
    // Do not assign an explicitly family-scoped allergy to the patient.
    if (narrative && section === 'pmh_family' && FREE_FAMILY.test(fold(lineText)) &&
        ALLERGY_CUE.test(fold(lineText)) && sentenceRanges(text, from, to).length === 1 && !lineText.includes(';')) {
      push(from, to, section, guessed);
      return;
    }
    const moved = reclassify(lineText, section);
    if (moved && narrative && sentenceRanges(text, from, to).length > 1) {
      // HC-LIBRE: "TA …, FC … . Taquipneica, crepitantes …": each sentence goes to its own section.
      flushParagraph(); section = 'unassigned'; guessed = false;
      placeSentences(from, to);
      return;
    }
    if (moved) { flushParagraph(); push(from, to, moved.section, true); return; }
    push(from, to, section, guessed);
  };
  /**
   * HC-LIBRE: a run-on headingless sentence that mixes several kinds of data ("Mujer de 53 años, asma, alergia a …, Hb 12 g/dL,
   * ECG sin cambios, …") is placed clause by clause. Only clauses separated by ", " or ";" outside parentheses (never a decimal
   * comma); a clause without its own cue stays with the previous one. Applied only when it yields 3+ clauses in 3+ sections.
   */
  function placeClauses(a: number, b: number): boolean {
    const slice = text.slice(a, b); const cuts: [number, number][] = []; let depth = 0; let from = 0;
    for (let i = 0; i < slice.length; i += 1) {
      const char = slice[i];
      if (char === '(') depth += 1; else if (char === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0 && (char === ';' || (char === ',' && /\s/.test(slice[i + 1] ?? '')))) { cuts.push([from, i]); from = i + 1; }
    }
    cuts.push([from, slice.length]);
    const clauses = cuts.flatMap(([x, y]) => { const range = trimRange(text, a + x, a + y); return range ? [range] : []; });
    if (clauses.length < 3) return false;
    const groups: { section: Section | null; start: number; end: number }[] = [];
    for (const [start, end] of clauses) {
      const found = classifyLine(text.slice(start, end), true);
      const last = groups.at(-1);
      if (!found && last) { last.end = end; continue; }
      groups.push({ section: found?.section ?? null, start, end });
    }
    if (new Set(groups.map(group => group.section ?? 'unassigned')).size < 3) return false;
    flushParagraph();
    for (const group of groups) {
      const range = trimRange(text, group.start, group.end);
      if (range) addRaw({ section: group.section ?? 'unassigned', guessed: group.section !== null, start: range[0], end: range[1], ctx });
    }
    return true;
  }
  function placeSentences(from: number, to: number) {
    {
      for (const [a, b] of sentenceRanges(text, from, to)) {
        if (narrative && !narrativeEligible(text.slice(a, b)) && !REPORTED_SPEECH.test(fold(text.slice(a, b))) && placeClauses(a, b)) continue;
        for (const [start, end] of splitOutside(text.slice(a, b), /;/)) {
          const found = classifyLine(text.slice(a + start, a + end), narrative && narrativeEligible(text.slice(a + start, a + end)));
          // A headingless sentence placed by a lexical cue is its own item: it never opens a section for the next lines.
          if (found?.free && !LIST_SECTIONS.includes(found.section)) {
            const range = trimRange(text, a + start, a + end);
            if (range) { flushParagraph(); addRaw({ section: found.section, guessed: true, start: range[0], end: range[1], ctx }); }
            continue;
          }
          push(a + start, a + end, found?.section ?? 'unassigned', Boolean(found));
        }
      }
    }
  }
  for (const line of linesOf(text)) {
    if (line.start === effectivePlanStart) {
      flushParagraph(); section = 'plan'; guessed = false;
    }
    if (!line.text.trim()) { flushParagraph(); planProhibition = null; continue; }
    let from = line.start;
    const header = identityHeader(line.text);
    if (header) {
      excluded += 1; flushParagraph();
      if (header.ctx) ctx = header.ctx;
      if (header.section) { section = header.section; guessed = false; }
      if (header.contentStart >= line.text.length) continue;
      from = line.start + header.contentStart;
    } else if (PRINT_DATE_LABEL.test(fold(line.text))) {
      flushParagraph();
      const range = trimRange(text, line.start, line.end);
      if (range) addRaw({ section: 'unassigned', guessed: false, start: range[0], end: range[1], ctx: NO_CTX });
      continue;
    } else if (/^\s*(?:fecha|data|date)[^:：]{0,25}[:：]\s*[\d/.\-\s:hH]+$/iu.test(line.text)) {
      flushParagraph();
      const found = findDateTime(line.text);
      if (found) {
        ctx = { date: found.date, time: found.time };
        if (EPISODE_DATE_HEADER.test(fold(line.text))) {
          raws.push({ section: 'unassigned', guessed: false, start: line.start, end: line.end, ctx, episodeDateHeader: true });
        }
      }
      continue;
    } else if (hasLocalIdentifierLabel(line.text)) { excluded += 1; continue; }
    const dated = header ? null : DATED_ENTRY.exec(line.text);
    if (dated) {
      flushParagraph();
      const entryDate = dated[1] ?? '';
      const surgical = /\b(cirurgia|cirugia|surgery|intervencao|intervencion)\b/.test(fold(dated[2] ?? ''));
      const recent = reference !== null && Math.abs(Date.parse(reference) - Date.parse(entryDate)) <= 7 * 86400000;
      const range = trimRange(text, line.end - (dated[3]?.length ?? 0), line.end);
      if (range) addRaw({ section: surgical ? 'pmh_surgical' : recent ? 'hpi' : 'pmh', guessed: true, start: range[0], end: range[1], ctx: { date: entryDate, time: null }, fixedDate: entryDate });
      continue;
    }
    for (const [a, b] of inlineSegments(text, from, line.end)) handle(a, b);
  }
  flushParagraph();
  return { raws, excluded };
}

/* ---------- integration ---------- */
const TERM_STOP = new Set(['datos', 'cambios', 'alergias conocidas', 'antecedentes', 'sintomas', 'otros sintomas']);
function itemKeyOf(docId: string, section: Section, raw: string, seen: Map<string, number>): string {
  const base = `${docId}:${section}:${hashText(norm(raw))}`;
  const n = seen.get(base) ?? 0; seen.set(base, n + 1);
  return n === 0 ? base : `${base}:${n}`;
}
const flagId = (code: FlagCode, parts: string[]) => `${code}:${hashText(parts.join('|'))}`;

const dateTimeKey = (date: string | null | undefined, time: string | null | undefined) => (date ? `${date}T${time ?? '00:00'}` : '');
const COLLECTION_TIME = new RegExp(`${COLLECTION_TOKEN}\\s+(?:${DATE_TOKEN}\\s+)?(\\d{1,2}:\\d{2})`);
const doubtful = (text: string) => /\[[^\]]*(?:dudos|ilegible|ilegivel|illegible|manuscrit)[^\]]*\]|\bilegible\b|\bilegivel\b/.test(fold(text));

type IntegrationOptions = {
  /** The already selected plan field starts here, at the beginning of a source line. */
  effectivePlan?: { docId: string; start: number };
  /** Raw encounter prose from the quick-note input, never an imported record. */
  quickPasteId?: string;
  /**
   * HC-LIBRE (#208): place headingless sentences by lexical cues (marked as inferred). Off by default, so the
   * integration panel and its gold corpus keep their conservative behaviour (disordered text stays unclassified).
   */
  narrative?: boolean;
};

export function integrate(state: IntegrationState, options: IntegrationOptions = {}): IntegratedNote {
  const flagsMap = new Map<string, Flag>();
  const addFlag = (code: FlagCode, severity: Flag['severity'], itemKeys: string[], docIds: string[], params: Record<string, string> = {}) => {
    const id = flagId(code, [...itemKeys, ...docIds, ...Object.values(params)]);
    if (!flagsMap.has(id)) flagsMap.set(id, { id, code, severity, itemKeys, docIds, params, acknowledged: state.acknowledged.includes(id) });
  };
  const referenceDate = state.episodeDate
    ?? state.docs.filter(doc => doc.scope === 'current' && doc.docDate).map(doc => doc.docDate as string).sort().pop() ?? null;

  // Identity first: a document of another patient (or one that needs confirmation) never reaches the note.
  const verdict = judgeIdentities(state.docs.map(doc => ({ id: doc.id, text: doc.text, docDate: doc.docDate, ocr: doc.ocr })), state.referenceDocId ?? null);
  const confirmed = new Set(state.confirmedDocIds ?? []);
  const quarantined: IntegratedNote['quarantined'] = [];
  for (const entry of verdict.quarantined) {
    if (!(entry.reasons.length === 1 && entry.reasons[0] === 'ocr')) addFlag('patient_mismatch', entry.level === 'incompatible' ? 'alert' : 'warn', [], [verdict.reference ?? '', entry.docId].filter(Boolean), { reasons: entry.reasons.join(',') });
    // Confirmation is per document. An OCR document is released only when `ocr` is its sole reason: a confirmation never lifts an
    // incompatible or unverified identity of a document that was also read by OCR.
    const ocrDoc = state.docs.find(candidate => candidate.id === entry.docId)?.ocr === true;
    if (confirmed.has(entry.docId) && (!ocrDoc || entry.reasons.every(reason => reason === 'ocr'))) continue;
    quarantined.push(entry);
    addFlag('identity_quarantined', 'alert', [], [entry.docId], { reasons: entry.reasons.join(','), level: entry.level });
  }
  const quarantinedIds = new Set(quarantined.map(entry => entry.docId));
  if (verdict.needsReference && quarantined.length) addFlag('identity_reference_needed', 'alert', [], quarantined.map(entry => entry.docId), {});
  if (verdict.identifiedCount > 0 && verdict.withoutIdentity.length) addFlag('identity_absent', 'info', [], verdict.withoutIdentity, {});

  const docTypes: Record<string, DocType | null> = {};
  const items: Item[] = [];
  const dedupe = new Map<string, Item>();
  const corrections: IntegratedNote['corrections'] = [];
  let unsupported: string | null = null;
  for (const doc of state.docs) {
    const docType = documentTypeOf(doc.text);
    docTypes[doc.id] = docType;
    if (doc.scanned) addFlag('scanned_no_text', 'warn', [], [doc.id], { name: doc.name });
    if (doc.scope === 'prior') {
      addFlag('prior_document', 'info', [], [doc.id], { name: doc.name, date: doc.docDate ?? '' });
      if (!doc.docDate) addFlag('doc_date_unknown', 'warn', [], [doc.id], { name: doc.name });
    }
    if (quarantinedIds.has(doc.id)) continue;
    const language = state.inputLanguage ?? detectLanguage(doc.text);
    if (doc.text.trim() && language && supportOf(language) !== 'verified') {
      if (supportOf(language) === 'unsupported') unsupported = unsupported ?? language;
      addFlag('unsupported_language', supportOf(language) === 'unsupported' ? 'alert' : 'info', [], [doc.id], { language, status: supportOf(language) });
    }
    if (doubtful(doc.text)) addFlag('doubtful_text', 'warn', [], [doc.id], { name: doc.name });
    const effectivePlanStart = options.effectivePlan?.docId === doc.id ? options.effectivePlan.start : undefined;
    const quickPaste = doc.kind === 'paste' && options.quickPasteId === doc.id;
    const { raws: extracted, excluded } = extractRaw(doc, docType, referenceDate, effectivePlanStart, quickPaste, options.narrative === true);
    const raws = mergeStatusClauses(doc.text, refineRaws(doc.text, extracted));
    if (excluded) addFlag('identifier_excluded', 'warn', [], [doc.id], { name: doc.name, count: String(excluded) });
    const collect = COLLECTION_TIME.exec(fold(doc.text));
    const seen = new Map<string, number>();
    let previous: { text: string; med: MedInfo | null } | null = null as { text: string; med: MedInfo | null } | null;
    for (const raw of raws) {
      const text = doc.text.slice(raw.start, raw.end);
      const folded = fold(text);
      const own = raw.fixedDate ? { date: raw.fixedDate, time: null }
        : raw.section === 'ecg' && DATED_PRIOR_ECG.test(folded) ? findDateTime(text)
        : ownDateTime(text);
      const date = own?.date ?? raw.ctx.date ?? doc.docDate;
      const unknownTime = UNKNOWN_EVENT_TIME.test(folded);
      const time = own ? own.time : unknownTime ? null : raw.ctx.time ?? doc.docTime ?? null;
      const factCtx: Ctx = { date, time: own || unknownTime ? time : collect?.[2] ?? time, lang: (language ?? 'es').split('-')[0] ?? 'es' };
      const negated = startsNegated(text);
      const medicationNegated = raw.medicationNegated || (effectivePlanStart !== undefined && raw.start >= effectivePlanStart && negated);
      const parsedCorrection = parseCorrection(text);
      const correction = medicationNegated && parsedCorrection?.kind === 'med_dose' ? null : parsedCorrection;
      let section = raw.section;
      if (correction) section = correction.kind === 'allergy' ? 'allergies' : 'meds';
      const facts = section === 'vitals' || section === 'labs' || section === 'blood_gas' || section === 'unassigned' || section === 'other_tests' || section === 'ecg' || section === 'ultrasound'
        ? [...parseVitals(folded, { ...factCtx, time }), ...parseLabs(folded, factCtx)] : [];
      const negation = detectNegations(folded);
      const key = itemKeyOf(doc.id, section, text, seen);
      const dupKey = `${section}|${doc.scope}|${norm(text)}${medicationNegated ? '|medication-negated' : ''}`;
      const marked = /\bduplicad\w*|\bduplicate\b|registro duplicado/.test(folded);
      if (marked) {
        const core = norm(text).replace(/\(?\s*(?:duplicad\w*|registro duplicado|duplicate\w*)[^)]*\)?/g, '').replace(/[.\s]+$/, '');
        const twin = items.find(item => item.docId === doc.id && item.date === date && item.section === section && norm(item.raw).startsWith(core));
        if (twin) { twin.sources.push({ docId: doc.id, start: raw.start, end: raw.end }); addFlag('duplicate_merged', 'info', [twin.key], [doc.id]); continue; }
      }
      const existing = dedupe.get(dupKey);
      if (existing) { existing.sources.push({ docId: doc.id, start: raw.start, end: raw.end }); addFlag('duplicate_merged', 'info', [existing.key], [doc.id]); continue; }
      // A dose without its own drug name ("pauta actual 1 mg", "refiere tomar 2 mg") belongs to the drug named just before it.
      const bare = previous && /^[\p{L}][\p{L}\-/]{3,40}(?:\s+[\p{L}][\p{L}\-/]{2,20})?[\s.]*$/u.test(previous.text.trim()) ? previous.text.trim().replace(/[\s.]+$/, '') : null;
      const inherit: { written: string; key: string } | null = previous?.med ? { written: previous.med.drug, key: previous.med.key } : bare ? { written: bare, key: drugKey(bare) } : null;
      // An explicit absence of documentation is literal history, not a drug or
      // allergen. This also holds when applied fields are later re-read for review.
      const undocumented = undocumentedHistory(folded, section);
      // Quick free text: "no toma metformina", "sin tratamiento habitual" never become a drug entry.
      const freeNegated = raw.free === true && negated;
      let med: MedInfo | null = !undocumented && !medicationNegated && !freeNegated && ['meds', 'treatments_given', 'plan', 'unassigned'].includes(section) ? parseMed(text, section, inherit) : null;
      let allergy = !undocumented && section === 'allergies' ? parseAllergy(text) : null;
      if (correction?.kind === 'allergy') allergy = { name: correction.to, key: drugKey(correction.to), polarity: 'allergic', reaction: correction.reaction };
      if (correction?.kind === 'med_dose') med = { drug: correction.subject, key: drugKey(correction.subject), dose: correction.to, freq: FREQ_RE.exec(folded)?.[1] ?? null, route: null, status: 'habitual', action: true };
      // A date header between two medication lines does not interrupt their existing attribution.
      if (!raw.episodeDateHeader) previous = medicationNegated || undocumented ? null : { text, med };
      const item: Item = {
        key, section, docId: doc.id, scope: doc.scope, start: raw.start, end: raw.end, raw: text, text, edited: false, manual: false,
        guessed: raw.guessed, negated, negations: negation.terms, date, time, superseded: null,
        corrects: correction, resolved: resolvedOf(text), facts, med, allergy, sources: [{ docId: doc.id, start: raw.start, end: raw.end }],
      };
      if (raw.free) {
        // Family history describes relatives: an age or sex written there is never the patient's.
        const demographic = section === 'pmh_family' ? null : findDemographics(text);
        if (demographic) {
          const shift = <T extends DemographicSpan>(span: T | null): T | null => (span ? { ...span, start: raw.start + span.start, end: raw.start + span.end } : null);
          item.demographics = { sex: shift(demographic.sex), age: shift(demographic.age) };
        }
        if (FREE_UNCERTAIN.test(foldPos(text))) item.uncertain = true;
      }
      if (raw.provisionalLabel && section === 'diagnoses') { item.provisional = true; item.uncertain = true; item.provisionalLabel = raw.provisionalLabel; }
      dedupe.set(dupKey, item); items.push(item);
      if (correction) corrections.push({ ...correction, docId: doc.id, itemKey: key, date });
      if (raw.guessed && section !== 'unassigned') addFlag('section_inferred', 'info', [key], [doc.id], { section });
    }
  }
  for (const manual of state.manual) {
    items.push({ key: `manual:${manual.id}`, section: manual.section, docId: 'manual', scope: 'current', start: 0, end: manual.text.length, raw: manual.text,
      text: manual.text, edited: false, manual: true, guessed: false, negated: startsNegated(manual.text), negations: [], date: null, time: null, superseded: null, corrects: null, resolved: null,
      facts: [], med: null, allergy: null, sources: [] });
  }

  // Clinician corrections: applied by content key; kept and reported when their source has disappeared.
  const present = new Set(items.map(item => item.key));
  const orphans = Object.entries(state.overrides).filter(([key]) => !present.has(key)).map(([key, override]) => ({ key, override }));
  for (const orphan of orphans) addFlag('orphan_correction', 'warn', [orphan.key], [], {});
  const visible: Item[] = [];
  const removedItems: IntegratedNote['removedItems'] = [];
  for (const item of items) {
    const override = state.overrides[item.key];
    if (override?.deleted) {
      removedItems.push({ key: item.key, section: override.section ?? item.section, text: override.text?.trim() || item.raw });
      continue;
    }
    if (override?.section) item.section = override.section;
    if (override?.text !== undefined && override.text !== item.raw) { item.text = override.text; item.edited = true; }
    visible.push(item);
  }

  // A medical correction replaces what it names, in every document and whatever their order; both stay visible, marked.
  const docById = new Map(state.docs.map(doc => [doc.id, doc]));
  const tokensOf = (value: string) => drugKey(value).split(/[ /]/).filter(token => token.length >= 4);
  for (const correction of corrections) {
    const source = visible.find(item => item.key === correction.itemKey);
    if (!source) continue;
    const touched: Item[] = [];
    const fromTokens = tokensOf(correction.from);
    for (const item of visible) {
      if (item.key === correction.itemKey || item.superseded) continue;
      if (correction.kind === 'allergy' && item.allergy?.polarity === 'allergic' && item.allergy.key.split(/[ /]/).some(token => fromTokens.includes(token))) touched.push(item);
      if (correction.kind === 'med_dose' && item.med && item.med.key === drugKey(correction.subject) && item.med.status !== 'suspended' && item.med.dose && fold(item.med.dose).replace(/\s+/g, '') !== fold(correction.to).replace(/\s+/g, '')) touched.push(item);
    }
    for (const item of touched) {
      item.superseded = 'corrected';
      // Later than the correction in ANY of the documents that carry it (a repeated record is merged into one item).
      const later = item.sources.some(entry => { const sourceDoc = docById.get(entry.docId); return dateTimeKey(sourceDoc?.docDate ?? item.date, sourceDoc?.docTime ?? item.time) > dateTimeKey(source.date, source.time); });
      if (later) addFlag('correction_conflict', 'warn', [source.key, item.key], [source.docId, item.docId], { subject: correction.subject });
    }
    addFlag('medical_correction', 'info', [source.key, ...touched.map(item => item.key)], [...new Set([source.docId, ...touched.map(item => item.docId)])], { kind: correction.kind, subject: correction.subject, from: correction.from, to: correction.to });
  }
  const active = (item: Item) => item.superseded === null;

  // Unit / plausibility / ambiguity checks on every fact (never altering a value).
  for (const item of visible) {
    for (const fact of item.facts) {
      if (fact.kind === 'vital') {
        if (fact.key === 'weight') continue;
        const checks: [string, number | null][] = fact.key === 'bp' ? [['sbp', parseDecimal(fact.value.split('/')[0]??'')], ['dbp', parseDecimal(fact.value.split('/')[1]??'')]] : [[fact.key, fact.numeric]];
        for (const [name, value] of checks) {
          const range = VITAL_RANGES[name];
          if (range && value !== null && (value < range[0] || value > range[1])) addFlag('value_implausible', 'warn', [item.key], [item.docId], { name: fact.name, value: fact.value });
        }
        continue;
      }
      const analyte = ANALYTES.find(candidate => candidate.key === fact.key);
      if (!analyte) continue;
      if (fact.numeric === null) { addFlag('number_ambiguous', 'warn', [item.key], [item.docId], { name: fact.name, value: fact.value }); continue; }
      if (analyte.units === null) {
        const range = analyte.unitless;
        if (range && (fact.numeric < range[0] || fact.numeric > range[1])) addFlag('value_implausible', 'warn', [item.key], [item.docId], { name: fact.name, value: fact.value });
        continue;
      }
      if (!fact.unit) { addFlag('unit_missing', 'warn', [item.key], [item.docId], { name: fact.name, value: fact.value }); continue; }
      const range = analyte.units[fact.unit];
      if (!range) addFlag('unit_unexpected', 'warn', [item.key], [item.docId], { name: fact.name, value: fact.value, unit: analyte.display[fact.unit] ?? fact.unit });
      else if (fact.numeric < range[0] || fact.numeric > range[1]) addFlag('value_implausible', 'warn', [item.key], [item.docId], { name: fact.name, value: `${fact.value} ${analyte.display[fact.unit] ?? fact.unit}` });
    }
    if (referenceDate && item.scope === 'current' && item.date && Date.parse(referenceDate) - Date.parse(item.date) > 2 * 86400000
      && ['vitals', 'labs', 'blood_gas', 'ecg', 'radiology', 'ultrasound', 'other_tests'].includes(item.section)) {
      addFlag('outdated', 'warn', [item.key], [item.docId], { date: item.date });
    }
  }

  const reissueDocs = new Set(state.docs.filter(doc => !quarantinedIds.has(doc.id) && isCorrectedReissue(doc.text)).map(doc => doc.id));
  const replaced: IntegratedNote['replaced'] = [];
  // Laboratory series: same-date conflicts and, new, a change of unit between samples (never converted silently).
  const seriesMap = new Map<string, LabSeries>();
  for (const item of visible) for (const fact of item.facts) {
    if (fact.kind === 'vital') continue;
    const sample = fact.kind === 'gas' ? fact.sample ?? '' : '';
    const id = `${fact.key}${sample ? `:${sample}` : ''}`;
    const series = seriesMap.get(id) ?? { key: id, name: sample ? `${fact.name} (${sample})` : fact.name, points: [] };
    series.points.push({ date: fact.date, value: fact.value, unit: fact.unit, itemKey: item.key, docId: item.docId, time: fact.time });
    seriesMap.set(id, series);
  }
  const series = [...seriesMap.values()].filter(entry => entry.points.length > 1);
  for (const entry of series) {
    entry.points.sort((a, b) => dateTimeKey(a.date ?? '9999', a.time).localeCompare(dateTimeKey(b.date ?? '9999', b.time)));
    const units = new Set(entry.points.map(point => point.unit).filter((unit): unit is string => Boolean(unit)));
    if (units.size > 1) addFlag('unit_changed', 'alert', entry.points.map(point => point.itemKey), [...new Set(entry.points.map(point => point.docId))], { name: entry.name, units: [...units].join(',') });
    const byStamp = new Map<string, typeof entry.points>();
    for (const point of entry.points) byStamp.set(dateTimeKey(point.date, point.time), [...(byStamp.get(dateTimeKey(point.date, point.time)) ?? []), point]);
    for (const [stamp, points] of byStamp) {
      const values = new Set(points.map(point => `${point.value}|${point.unit ?? ''}`));
      const reissued = points.filter(point => reissueDocs.has(point.docId));
      if (values.size > 1 && stamp && reissued.length === 1 && reissued[0]) {
        const winner = reissued[0];
        for (const point of points) if (point.docId !== winner.docId && `${point.value}|${point.unit ?? ''}` !== `${winner.value}|${winner.unit ?? ''}`) {
          replaced.push({ itemKey: point.itemKey, factKey: entry.key, byDocId: winner.docId });
          addFlag('superseded_version', 'warn', [point.itemKey, winner.itemKey], [point.docId, winner.docId], { name: entry.name, date: point.date ?? '' });
        }
        continue;
      }
      if (values.size > 1) addFlag(stamp ? 'lab_value_conflict' : 'lab_value_undated_conflict', stamp ? 'alert' : 'warn', points.map(point => point.itemKey),
        [...new Set(points.map(point => point.docId))], { name: entry.name, date: points[0]?.date ?? '' });
    }
  }

  // Medication reconciliation and allergy cross-checks.
  const medMap = new Map<string, MedRow>();
  for (const item of visible) if (item.med) {
    const row = medMap.get(item.med.key) ?? { key: item.med.key, display: item.med.drug, entries: [], current: null, conflict: false };
    row.entries.push({ itemKey: item.key, docId: item.docId, scope: item.scope, status: item.med.status, dose: item.med.dose, freq: item.med.freq, route: item.med.route,
      date: item.date, superseded: item.superseded !== null, action: item.med.action });
    medMap.set(item.med.key, row);
    if (item.med.status === 'unclear' && active(item)) addFlag('med_status_unclear', 'info', [item.key], [item.docId], { drug: item.med.drug });
  }
  const meds = [...medMap.values()];
  const doseOf = (entry: MedEntry) => `${(entry.dose ?? '').replace(/\s+/g, '').toLowerCase()}|${entry.freq ?? ''}`.replace(/\|$/, '');
  for (const row of meds) {
    const live = row.entries.filter(entry => !entry.superseded);
    const dated = live.filter(entry => entry.date).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
    const latest = dated[dated.length - 1];
    const latestTies = latest ? dated.filter(entry => entry.date === latest.date) : [];
    const activeEntries = live.filter(entry => entry.status === 'habitual' || entry.status === 'prescribed');
    const distinctDoses = new Set(activeEntries.map(entry => doseOf(entry)).filter(dose => dose && !dose.startsWith('|')));
    if (latest && latest.action && latestTies.every(entry => entry.status === latest.status)) row.current = latest;
    else if (distinctDoses.size > 1) row.conflict = true;
    else if (latest && latestTies.length === 1) row.current = latest;
    else if (live.length === 1) row.current = live[0] ?? null;
    else if (live.length > 1 && new Set(live.map(entry => `${entry.status}|${doseOf(entry)}`)).size === 1) row.current = live[0] ?? null;
    else if (live.length) row.conflict = true;
    if (row.conflict) {
      const keys = live.map(entry => entry.itemKey);
      addFlag(distinctDoses.size > 1 ? 'med_dose_discrepancy' : 'med_status_conflict', 'warn', keys, [...new Set(live.map(entry => entry.docId))], { drug: row.display });
    }
    const habitual = live.filter(entry => entry.status === 'habitual');
    if (habitual.length && live.some(entry => entry.status === 'suspended')) {
      addFlag('med_habitual_and_suspended', 'info', live.map(entry => entry.itemKey), [...new Set(live.map(entry => entry.docId))], { drug: row.display });
    }
  }
  const allergies = visible.filter(item => item.allergy && active(item));
  const none = allergies.filter(item => item.allergy?.polarity === 'none' && !item.allergy.name);
  const positive = allergies.filter(item => item.allergy?.polarity === 'allergic');
  if (none.length && positive.length) {
    addFlag('allergy_contradiction', 'alert', [...none, ...positive].map(item => item.key), [...new Set([...none, ...positive].map(item => item.docId))], {});
  }
  const toleratedKeys = new Set(allergies.filter(item => item.allergy?.polarity === 'tolerates').map(item => `${item.allergy?.key ?? ''}@${item.key}`));
  for (const entry of positive) {
    const key = entry.allergy?.key ?? '';
    const tokens = key.split(/[ /]/).filter(token => token.length >= 5);
    for (const marker of toleratedKeys) {
      const [toleratedKey, itemKey] = marker.split('@');
      if (toleratedKey && itemKey && tokens.some(token => toleratedKey.includes(token))) {
        addFlag('allergy_contradiction', 'alert', [entry.key, itemKey], [entry.docId], {});
      } else if (toleratedKey && itemKey && sameListedClass(key, toleratedKey)) {
        // Closed, owner-approved class table: the allergy is neither confirmed nor discarded, only escalated for review.
        const toleratedItem = allergies.find(candidate => candidate.key === itemKey);
        addFlag('allergy_tolerated_in_class', 'alert', [entry.key, itemKey], [...new Set([entry.docId, toleratedItem?.docId ?? entry.docId])], { allergen: entry.allergy?.name ?? '', drug: toleratedItem?.allergy?.name ?? toleratedKey });
      }
    }
    for (const row of meds) {
      const drugTokens = row.key.split(/[ /]/).filter(token => token.length >= 5);
      if (row.current?.status === 'suspended') continue;
      if (tokens.some(token => drugTokens.includes(token)) || (classesOf(key).length > 0 && sameListedClass(key, row.key))) {
        addFlag('allergy_vs_med', 'alert', [entry.key, ...row.entries.map(medEntry => medEntry.itemKey)], [...new Set(row.entries.map(medEntry => medEntry.docId))], { drug: row.display, allergen: entry.allergy?.name ?? '' });
      }
    }
  }

  // Possible contradiction between a negation and an affirmation of the same term in the current episode.
  const currentItems = visible.filter(item => item.scope === 'current' && !['allergies', 'meds', 'unassigned'].includes(item.section));
  const comparisons = currentItems.map(item => {
    const folded = fold(item.text);
    return { item, folded, spans: detectNegations(folded).spans };
  });
  for (const negItem of currentItems) for (const term of negItem.negations) {
    const finding = term.replace(NEGATED_SIGNS, '');
    if (finding.length < 5 || TERM_STOP.has(finding)) continue;
    for (const { item: other, folded, spans } of comparisons) {
      if (other.key === negItem.key) continue;
      if (possiblyAffirms(folded, spans, finding)) addFlag('negation_contradiction', 'warn', [negItem.key, other.key], [...new Set([negItem.docId, other.docId])], { term });
    }
  }

  // "Not documented" is only said of a section with no text at all; text that could not be classified is reported as such.
  const missing = CORE_SECTIONS.filter(section => !visible.some(item => item.section === section && item.text.trim()));
  return { items: visible, removedItems, flags: [...flagsMap.values()], meds, series, missing, orphans, blocking: quarantined.length > 0, referenceDate, quarantined, needsReference: verdict.needsReference && quarantined.length > 0, referenceDocId: verdict.reference, docTypes, corrections, unsupported, replaced };
}

/** Suggested scope of a newly added document: clearly older than the current episode means "earlier report". */
export function suggestScope(state: IntegrationState, doc: SourceDoc, pastedText = ''): Scope {
  const dates = [state.episodeDate, findDocDate(pastedText), ...state.docs.filter(candidate => candidate.scope === 'current').map(candidate => candidate.docDate)]
    .filter((date): date is string => Boolean(date)).sort();
  const reference = dates[dates.length - 1];
  return reference && doc.docDate && Date.parse(reference) - Date.parse(doc.docDate) > 30 * 86400000 ? 'prior' : doc.scope;
}

/* ---------- keeping the clinician's work across re-extraction ---------- */
export function setOverride(state: IntegrationState, key: string, patch: Override): IntegrationState {
  const next = { ...state.overrides[key], ...patch };
  const empty = next.text === undefined && !next.deleted && !next.section;
  const overrides = { ...state.overrides };
  if (empty) delete overrides[key]; else overrides[key] = next;
  return { ...state, overrides };
}
export function addManual(state: IntegrationState, section: Section, text: string): IntegrationState {
  if (!text.trim()) return state;
  return { ...state, manual: [...state.manual, { id: `${Date.now().toString(36)}${state.manual.length}`, section, text: text.trim() }] };
}
/** Adds or replaces a document by id; never touches overrides, manual items or other documents. */
export function upsertDoc(state: IntegrationState, doc: SourceDoc): IntegrationState {
  const exists = state.docs.some(candidate => candidate.id === doc.id);
  return { ...state, docs: exists ? state.docs.map(candidate => (candidate.id === doc.id ? doc : candidate)) : [...state.docs, doc] };
}
export function removeDoc(state: IntegrationState, id: string): IntegrationState {
  return { ...state, docs: state.docs.filter(doc => doc.id !== id) };
}

/** Exact original fragment for an item, for the "consult the original" view. */
export function sourceContext(state: IntegrationState, source: ItemSource, radius = 160): { before: string; quote: string; after: string; docName: string } | null {
  const doc = state.docs.find(candidate => candidate.id === source.docId);
  if (!doc) return null;
  return { before: doc.text.slice(Math.max(0, source.start - radius), source.start), quote: doc.text.slice(source.start, source.end),
    after: doc.text.slice(source.end, source.end + radius), docName: doc.name };
}

/**
 * Contract for an optional semantic model (NOT implemented or validated here). A model may only PROPOSE spans of
 * a document; a proposal is accepted only when its quote exists verbatim at that place, so the extractive,
 * traceable guarantee of this engine holds for any engine that sits behind it.
 */
export type Proposal = { docId: string; section: Section; quote: string };
export function verifyProposals(docs: SourceDoc[], proposals: Proposal[]): { accepted: (Proposal & { start: number; end: number })[]; rejected: Proposal[] } {
  const accepted: (Proposal & { start: number; end: number })[] = []; const rejected: Proposal[] = [];
  for (const proposal of proposals) {
    const doc = docs.find(candidate => candidate.id === proposal.docId);
    const at = doc && proposal.quote.trim() ? doc.text.indexOf(proposal.quote) : -1;
    if (doc && at >= 0) accepted.push({ ...proposal, start: at, end: at + proposal.quote.length }); else rejected.push(proposal);
  }
  return { accepted, rejected };
}
