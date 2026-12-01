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
import {
  ANALYTES, CORE_SECTIONS, DRUG_SYNONYMS, HEADING_ALIASES, KNOWN_UNITS, LIST_SECTIONS, VITAL_RANGES,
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
};

export type Fact = {
  kind: 'vital' | 'lab' | 'gas'; key: string; name: string; value: string; unit: string | null; numeric: number | null; date: string | null;
  /** HH:MM of the collection/measurement when written, never the report time when a collection time exists. */
  time: string | null;
  /** Blood-gas sample as written (arterial, venous, capillary); null when the document does not say. */
  sample: 'arterial' | 'venous' | 'capillary' | null;
  /** Relative time written next to the value, e.g. "0 h". */
  relative: string | null;
};
export type MedStatus = 'habitual' | 'suspended' | 'prescribed' | 'administered' | 'unclear';
export type MedInfo = { drug: string; key: string; dose: string | null; freq: string | null; route: string | null; status: MedStatus };
export type AllergyInfo = { name: string; key: string; polarity: 'allergic' | 'none' | 'tolerates' };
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
  facts: Fact[]; med: MedInfo | null; allergy: AllergyInfo | null;
  sources: ItemSource[];
};

export type FlagCode =
  | 'scanned_no_text' | 'identifier_excluded' | 'prior_document' | 'doc_date_unknown' | 'section_inferred' | 'duplicate_merged'
  | 'unit_missing' | 'unit_unexpected' | 'value_implausible' | 'number_ambiguous' | 'lab_value_conflict' | 'lab_value_undated_conflict'
  | 'outdated' | 'negation_contradiction' | 'allergy_contradiction' | 'allergy_vs_med' | 'med_dose_discrepancy'
  | 'med_habitual_and_suspended' | 'med_status_unclear' | 'patient_mismatch' | 'orphan_correction'
  | 'identity_quarantined' | 'identity_unverified' | 'identity_absent' | 'unit_changed' | 'medical_correction' | 'correction_conflict'
  | 'doubtful_text' | 'unsupported_language' | 'med_status_conflict';
export type Flag = {
  id: string; code: FlagCode; severity: 'info' | 'warn' | 'alert';
  itemKeys: string[]; docIds: string[]; params: Record<string, string>; acknowledged: boolean;
};

export type Override = { text?: string; deleted?: boolean; section?: Section };
export type ManualItem = { id: string; section: Section; text: string };
export type IntegrationState = {
  docs: SourceDoc[]; overrides: Record<string, Override>; manual: ManualItem[];
  acknowledged: string[]; samePatientConfirmed: boolean;
  /** Documents the clinician confirmed as belonging to this patient despite an identity warning. */
  confirmedDocIds?: string[];
  /** Language of the imported documents as chosen by the clinician (independent of interface, output and country). */
  inputLanguage?: string | null;
  /** ISO date of the current episode; defaults to the latest date of the current documents. */
  episodeDate: string | null;
};
export type MedEntry = { itemKey: string; docId: string; scope: Scope; status: MedStatus; dose: string | null; freq: string | null; route: string | null; date: string | null; superseded: boolean };
export type MedRow = {
  key: string; display: string; entries: MedEntry[];
  /** Entry that reflects the most recent dated source (corrections win); null when the sources cannot be ordered. */
  current: MedEntry | null;
};
export type LabSeries = { key: string; name: string; points: { date: string | null; value: string; unit: string | null; itemKey: string; docId: string }[] };
export type IntegratedNote = {
  /** Visible items (corrections applied, deleted ones removed), in document order. */
  items: Item[];
  flags: Flag[]; meds: MedRow[]; series: LabSeries[]; missing: Section[];
  /** Corrections whose source fragment is no longer present: kept, never dropped. */
  orphans: { key: string; override: Override }[];
  /** True while a possible other-patient document has not been confirmed or removed. */
  blocking: boolean;
  referenceDate: string | null;
  /** Documents kept OUT of the note (items, series, medication) until the clinician confirms or removes them. */
  quarantined: { docId: string; reasons: string[]; level: 'incompatible' | 'unverified' }[];
  docTypes: Record<string, DocType | null>;
  corrections: (Correction & { docId: string; itemKey: string; date: string | null })[];
  /** Input language declared as not supported by the extraction engine (documents kept as unclassified text). */
  unsupported: string | null;
};

export const emptyState = (): IntegrationState => ({ docs: [], overrides: {}, manual: [], acknowledged: [], samePatientConfirmed: false, confirmedDocIds: [], inputLanguage: null, episodeDate: null });

export function makeDoc(partial: Pick<SourceDoc, 'id' | 'name' | 'kind' | 'text'> & Partial<SourceDoc>): SourceDoc {
  return { scope: 'current', docDate: findDocDate(partial.text), docTime: findDocTime(partial.text), scanned: false, pages: null, ...partial };
}

/* ---------- small helpers ---------- */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const norm = (text: string) => fold(text).replace(/[^\p{L}\p{N}/%.,-]+/gu, ' ').replace(/\s+/g, ' ').trim();
const canonUnit = (unit: string) => fold(unit).replace(/μ/g, 'µ').replace(/\s+/g, '').replace(/^x/, '').replace(/10e(\d)/, '10^$1')
  .replace(/\/u(?=l$)/, '/µ').replace(/^ug\//, 'µg/').replace(/^umol\//, 'µmol/')
  .replace('mm³', 'mm3').replace(/^\/mm3$/, '/µl').replace(/^ui\/l$/, 'u/l');

/* ---------- headings ---------- */
const LOOKUP = new Map<string, Section>(
  (Object.entries(HEADING_ALIASES) as [Section, string[]][]).flatMap(([section, names]) => names.map(name => [fold(name), section] as const)),
);
type Heading = { section: Section; rest: string; restOffset: number };
function detectHeading(text: string): Heading | null {
  const lead = /^[\s#*_>\-•·\d.)(]*/u.exec(text)?.[0].length ?? 0;
  const body = text.slice(lead);
  const colon = body.search(/[:：]/);
  if (colon > 0 && colon <= 60) {
    const label = body.slice(0, colon).replace(/[*_\s]+$/u, '');
    const section = LOOKUP.get(fold(label));
    if (section) {
      const after = body.slice(colon + 1);
      const ws = /^[*_\s]*/u.exec(after)?.[0].length ?? 0;
      return { section, rest: after.slice(ws), restOffset: lead + colon + 1 + ws };
    }
  }
  const whole = fold(body.replace(/[*_:：.\-–—\s]+$/u, ''));
  const section = whole ? LOOKUP.get(whole) : undefined;
  return section ? { section, rest: '', restOffset: text.length } : null;
}

/* ---------- dates, negations, identity ---------- */
const DATE_RE = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b|\b(\d{4})-(\d{2})-(\d{2})\b/g;
const TIME_AFTER = /^\s*(?:t|[-–,]\s*|h\s*|a\s+las\s+)?\s*([01]?\d|2[0-3]):([0-5]\d)\b/i;
function dateFromMatch(match: RegExpMatchArray): string | null {
  let year: number; let month: number; let day: number;
  if (match[4]) { year = Number(match[4]); month = Number(match[5]); day = Number(match[6]); }
  else { day = Number(match[1]); month = Number(match[2]); year = Number(match[3]); if (year < 100) year += 2000; }
  if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1990 && year <= 2100) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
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
const COLLECTION_WORD = /\b(?:extraccion|extracao|colheita|colecta|toma de muestra|sampled|collected|collection|recogida)\b/g;
const DOC_DATE_WORD = /\b(?:fecha|data|date|informe|alta|ingreso)\b/g;
/** Date (and time) of a document: collection first, then an explicit date label, then the heading line. Never a value. */
export function findDocDateTime(text: string): { date: string | null; time: string | null } {
  const lines = text.split(/\r?\n/).slice(0, 400);
  const labelled = (words: RegExp) => {
    for (const line of lines) {
      const folded = fold(line);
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
const NEG_RE = /\b(?:sin|niega(?:\s+haber\s+tenido)?|nega|no\s+(?:refiere|presenta|se\s+observa|hay|tiene)|ausencia\s+de|descarta|sem|denies|without)\s+((?:(?!\b(?:y|e|o|ni|sin|niega|nega|no)\b)[^,.;\n()]){2,40})/giu;
function detectNegations(text: string): { terms: string[]; spans: [number, number][] } {
  const terms: string[] = []; const spans: [number, number][] = [];
  for (const match of fold(text).matchAll(NEG_RE)) {
    const term = (match[1] ?? '').trim().split(' ').slice(0, 3).join(' ');
    if (term.length >= 4) { terms.push(term); spans.push([match.index ?? 0, (match.index ?? 0) + match[0].length]); }
  }
  return { terms, spans };
}
const startsNegated = (text: string) => /^(?:sin|niega|nega|no\s|ausencia\s+de|descarta|sem\s|denies|without)\b/.test(fold(text));

/* ---------- facts (vitals, laboratory, blood gas) ---------- */
const NUM = '(-?\\d+(?:[.,]\\d+)?)';
const DATE_TOKEN = '(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4})';
const COLLECTION_TOKEN = '(?:extraccion|extracao|colheita|colecta|sampled|collected|recogida)';
type Ctx = { date: string | null; time: string | null };
const VITAL_PATTERNS: { key: string; name: string; re: RegExp; unit: string | null }[] = [
  { key: 'bp', name: 'TA', re: /(?<![\p{L}\p{N}])(?:ta|pa|tas?|bp)\s*[:=]?\s*(\d{2,3})\s*\/\s*(\d{2,3})(?:\s*(mmhg))?/giu, unit: 'mmHg' },
  { key: 'hr', name: 'FC', re: /(?<![\p{L}\p{N}])(?:fc|hr|frecuencia cardiaca|pulso)\s*[:=]?\s*(\d{2,3})(?:\s*(lpm|bpm|\/min))?/giu, unit: 'lpm' },
  { key: 'rr', name: 'FR', re: /(?<![\p{L}\p{N}])(?:fr|rr|frecuencia respiratoria)\s*[:=]?\s*(\d{1,2})(?:\s*(rpm|\/min|resp\/min))?/giu, unit: 'rpm' },
  { key: 'spo2', name: 'SpO2', re: /(?<![\p{L}\p{N}])(?:sat(?:uracion)?(?:\s*o2)?|spo2|sato2)\s*[:=]?\s*(\d{2,3})\s*%?/giu, unit: '%' },
  { key: 'temp', name: 'T', re: /(?<![\p{L}\p{N}])(?:t[ªa°º]|temp(?:eratura)?)\s*[:=]?\s*(3\d(?:[.,]\d)?|4[0-3](?:[.,]\d)?)\s*(?:º|°)?\s*c?(?![\p{L}\p{N}])/giu, unit: '°C' },
  { key: 'gcs', name: 'GCS', re: /(?<![\p{L}\p{N}])(?:glasgow|gcs)\s*[:=]?\s*(\d{1,2})(?:\s*\/\s*15)?/giu, unit: null },
  { key: 'weight', name: 'Peso', re: new RegExp(`(?<![\\p{L}\\p{N}])(?:peso|weight)(?:\\s+(?:na|en la|en|no|in)\\s+(?:consulta|visita|ingreso)\\s+(?:de|del|of)\\s+${DATE_TOKEN})?\\s*(?:hoy|hoje|actual|today)?\\s*[:=]?\\s*(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*(kg)\\b`, 'giu'), unit: 'kg' },
];
const WEIGHT_NOT_MEASURED = /(?<![\p{L}\p{N}])(?:peso|weight)\s*(?:hoy|hoje|actual|today)?\s*[:=]?\s*(nao medido|no medido|no disponible|nao disponivel|not measured)/giu;
const toNumber = (value: string) => Number(value.replace(',', '.'));
const ambiguousNumber = (value: string) => /^[1-9]\d*[.,]\d{3}$/.test(value);
const toIso = (raw: string): string | null => findDate(raw);

function parseVitals(folded: string, ctx: Ctx): Fact[] {
  const facts: Fact[] = [];
  const base = { sample: null, relative: null } as const;
  for (const pattern of VITAL_PATTERNS) {
    for (const match of folded.matchAll(pattern.re)) {
      if (pattern.key === 'weight') {
        facts.push({ kind: 'vital', key: 'weight', name: pattern.name, value: match[2] ?? '', unit: 'kg', numeric: toNumber(match[2] ?? ''),
          date: match[1] ? toIso(match[1]) : ctx.date, time: match[1] ? null : ctx.time, ...base });
        continue;
      }
      const value = pattern.key === 'bp' ? `${match[1]}/${match[2]}` : (match[1] ?? '');
      const unitRaw = pattern.key === 'bp' ? match[3] : match[2];
      facts.push({ kind: 'vital', key: pattern.key, name: pattern.name, value, unit: unitRaw ? pattern.unit : null,
        numeric: pattern.key === 'bp' ? null : toNumber(value), date: ctx.date, time: ctx.time, ...base });
    }
  }
  for (const match of folded.matchAll(WEIGHT_NOT_MEASURED)) {
    facts.push({ kind: 'vital', key: 'weight', name: 'Peso', value: match[1] ?? 'no medido', unit: null, numeric: null, date: ctx.date, time: ctx.time, ...base });
  }
  return facts;
}

const analyteRegex = (analyte: Analyte) => {
  const names = analyte.names.map(name => fold(name).replace(/\./g, '\\.').replace(/ /g, '\\s+')).join('|');
  const gap = `(?:\\s*[-–(]?\\s*(?:${COLLECTION_TOKEN}\\s+)?${DATE_TOKEN}(?:\\s+(\\d{1,2}:\\d{2}))?\\s*\\)?)?(?:\\s*\\(\\s*(\\d+\\s*h)\\s*\\))?`;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${names})(?:\\s+(?:hs|us|ultrasensible|alta\\s+sensibilidad))?(?![\\p{L}\\p{N}])${gap}\\s*[:=]?\\s*(?:hoy|hoje|actual|ultimo|today)?\\s*([<>]?)\\s*${NUM}(?![\\d]|[.,]\\d|[-/]\\d)`, 'giu');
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
      const candidate = unitMatch ? canonUnit(unitMatch[1] ?? '') : '';
      const known = candidate && (KNOWN_UNITS.has(candidate) || candidate in (analyte.units ?? {})) ? candidate : null;
      if (gasOnly === true && !analyte.gas) continue;
      const tail = COLLECTION_AFTER.exec(unitMatch ? after.slice(unitMatch[0].length) : after);
      const own = match[1] ? toIso(match[1]) : null;
      const thousands = known !== null && /^\/µl$/.test(known) && /^\d{1,3}(?:\.\d{3})+$/.test(value);
      facts.push({
        kind: analyte.gas ? 'gas' : 'lab', key: analyte.key, name: analyte.label, value: `${match[4] ?? ''}${value}`, unit: known,
        numeric: thousands ? Number(value.replace(/\./g, '')) : ambiguousNumber(value) ? null : toNumber(value),
        date: own ?? (tail?.[1] ? toIso(tail[1]) : null) ?? ctx.date, time: match[2] ? match[2].padStart(5, '0') : tail?.[2] ?? (own ? null : ctx.time),
        sample: analyte.gas ? sample : null, relative: match[3] ? match[3].replace(/\s+/g, ' ') : null,
      });
    }
  }
  return facts;
}

/* ---------- medication and allergy parsing ---------- */
const DOSE_RE = /(\d+(?:[.,]\d+)?)\s*(mg|g|mcg|µg|ug|ui|u|ml|meq|mmol|%)(?![\p{L}])/iu;
const CUE_PREFIX = /^(?:se\s+(?:le\s+)?(?:administra|administro|pauta|pauto|prescribe|inicia|inicio|suspende|suspendio|retira|puso|pone)|administrad[oa]|pautad[oa]|prescrit[oa]|iniciar|iniciad[oa]|suspendid[oa]|suspender|habitual(?:mente)?|toma|tomaba|en tratamiento con|recibio|recibe|retirad[oa])\b\s*(?:de|con|el|la)?\s*/;
const STATUS_CUES: [MedStatus, RegExp][] = [
  ['suspended', /\b(suspend\w*|retirad\w*|retira\w*|discontinu\w*|stop|dejo de|dejar de)\b/],
  ['administered', /\b(administr\w*|recibi\w*|recibe|se\s+(?:le\s+)?(?:puso|pone)|puesto|bolo|perfusion|perfundid\w*|dosis unica)\b/],
  ['prescribed', /\b(paut\w*|prescri\w*|iniciar|se inicia|indicad\w*)\b/],
  ['habitual', /\b(habitual\w*|toma\b|tomaba|en tratamiento con|domicili\w*)\b/],
];
const FREQ_RE = /\b(c\/\s*\d{1,2}\s*h|cada\s+\d{1,2}\s*(?:h|horas)|\/\s*\d{1,2}\s*h|\d-\d-\d(?:-\d)?|qd|qid|bid|tid|od|diari[oa]|daily|twice daily|nightly|una vez al dia|cada dia|al dia|cada noche|nocturn[oa]|si precisa|sos|a demanda|prn|dosis unica|bolo)\b/;
const ROUTE_RE = /\b(vo|iv|sc|im|inh|sl|oral|v\.o\.|i\.v\.|intravenos[oa]|subcutane[oa]|intramuscular|inhalad[oa]|sublingual)\b/;

const drugKey = (drug: string) => {
  const folded = norm(drug).replace(/\s*\/\s*/g, '/');
  return folded.split(' ').map(word => DRUG_SYNONYMS[word] ?? word).join(' ').trim();
};
function defaultStatus(section: Section): MedStatus {
  return section === 'meds' ? 'habitual' : section === 'treatments_given' ? 'administered' : section === 'plan' ? 'prescribed' : 'unclear';
}
function statusOf(folded: string, section: Section): MedStatus {
  for (const [status, re] of STATUS_CUES) if (re.test(folded)) return status;
  return defaultStatus(section);
}
function parseMed(text: string, section: Section): MedInfo | null {
  let folded = fold(text);
  const dose = DOSE_RE.exec(folded);
  if (!dose && section !== 'meds' && section !== 'treatments_given') return null;
  let head = dose ? folded.slice(0, dose.index) : folded;
  for (let i = 0; i < 3; i += 1) head = head.replace(CUE_PREFIX, '');
  head = head.replace(/^[\s\-•*:,]+/, '').replace(/\s+(?:suspendid[oa]s?|retirad[oa]s?|habitual\w*|por|desde|segun|según)\b.*$/, '').replace(/[\s,:;(-]+$/, '');
  if (!dose) head = head.split(/[,(;:\d]/)[0]?.trim() ?? '';
  if (!/^[\p{L}][\p{L}\-/ .]{2,48}$/u.test(head) || head.split(' ').length > 5) return null;
  if (dose && /^(?:con|de|en|por|para|y)\b/.test(head)) return null;
  // Show the drug as written (with accents and case) when the folded text maps one-to-one onto the original.
  const at = folded.indexOf(head);
  const written = at >= 0 && folded.length === text.length ? text.slice(at, at + head.length) : head;
  folded = folded.replace(/\s+/g, ' ');
  const freq = FREQ_RE.exec(folded)?.[1] ?? null;
  const route = ROUTE_RE.exec(folded)?.[1] ?? null;
  return { drug: written, key: drugKey(head), dose: dose ? `${dose[1]} ${dose[2]}` : null, freq, route, status: statusOf(folded, section) };
}
const ALLERGY_NONE = /\b(sin alergias(?:\s+medicamentosas)?(?:\s+conocidas)?|nkda|niega alergias|no alergias|ninguna(?:\s+conocida)?|sem alergias|no known(?:\s+drug)? allerg\w*|no alergico|no conocidas?|negativas?)\b/;
function parseAllergy(text: string): AllergyInfo | null {
  const folded = fold(text);
  if (ALLERGY_NONE.test(folded)) return { name: '', key: '', polarity: 'none' };
  const tolerates = /\b(?:tolera|tolero|sin reaccion (?:a|con))\s+([\p{L}][\p{L}\-/ ]{2,40})/u.exec(folded);
  if (tolerates) return { name: (tolerates[1] ?? '').trim(), key: drugKey(tolerates[1] ?? ''), polarity: 'tolerates' };
  const named = /\b(?:alergi[ac]o?s?\s*(?:a|:)?|alergia a|reaccion (?:alergica )?a)\s*([\p{L}][\p{L}\-/ ]{2,40})/u.exec(folded);
  const name = (named?.[1] ?? folded).replace(/\(.*$/, '').replace(/[.:,;\s]+$/, '').trim();
  return name.length >= 3 ? { name, key: drugKey(name), polarity: 'allergic' } : null;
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
function classifyLine(text: string): { section: Section; guessed: true } | null {
  const folded = fold(text);
  if (parseVitals(folded, null).length >= 2) return { section: 'vitals', guessed: true };
  if (/^(ecg|ekg|electrocardiograma)\b/.test(folded)) return { section: 'ecg', guessed: true };
  if (/^(gasometr|gsa\b|abg\b|vbg\b)/.test(folded) || parseLabs(folded, null, true).length >= 2) return { section: 'blood_gas', guessed: true };
  if (/^(rx|radiograf|tc\b|tac\b|tomograf|resonanc|rm\b)/.test(folded)) return { section: 'radiology', guessed: true };
  if (/^(eco\b|ecograf|pocus|ecoscop)/.test(folded)) return { section: 'ultrasound', guessed: true };
  if (parseLabs(folded, null).some(fact => fact.kind === 'lab')) return { section: 'labs', guessed: true };
  const med = parseMed(text, 'unassigned');
  if (med && med.status !== 'unclear') {
    const section: Section = med.status === 'administered' ? 'treatments_given' : med.status === 'prescribed' ? 'plan' : 'meds';
    return { section, guessed: true };
  }
  return null;
}

const STRICT_START = new RegExp(`^(?:[-•*]\\s*)?(?:${[...ANALYTES.flatMap(analyte => analyte.names), 'ta', 'pa', 'fc', 'fr', 'sat', 'spo2', 'sato2', 'glasgow', 'gcs']
  .map(name => fold(name).replace(/\./g, '\\.').replace(/ /g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])\\s*[:=]?\\s*[<>]?\\s*\\d`, 'iu');
const FACT_LABELS = new Set([...ANALYTES.flatMap(analyte => analyte.names), 'ta', 'pa', 'fc', 'fr', 'sat', 'spo2', 'sato2', 'glasgow', 'gcs', 'temperatura', 'temp'].map(fold));
const NARRATIVE = (section: Section) => !LIST_SECTIONS.includes(section);
/** A line that follows a heading but is clearly another kind of data (vitals, a laboratory line, an ECG, a drug given). */
function reclassify(text: string, current: Section): { section: Section; guessed: true } | null {
  const found = classifyLine(text);
  if (!found || found.section === current) return null;
  const family = (section: Section) => (section === 'labs' || section === 'blood_gas' ? 'lab' : section);
  if (family(found.section) === family(current)) return null;
  if (NARRATIVE(current) && !STRICT_START.test(fold(text)) && !/^(ecg|ekg|electrocardiograma|rx|radiograf|eco\b|ecograf|pocus)/.test(fold(text))) return null;
  return found;
}

type Raw = { section: Section; guessed: boolean; start: number; end: number };
function extractRaw(doc: SourceDoc): { raws: Raw[]; excluded: number } {
  const raws: Raw[] = []; let excluded = 0;
  let section: Section = 'unassigned'; let guessed = false;
  const lines = linesOf(doc.text);
  let paragraph: { start: number; end: number } | null = null;
  const flushParagraph = () => {
    if (paragraph) raws.push({ section, guessed, start: paragraph.start, end: paragraph.end });
    paragraph = null;
  };
  const push = (start: number, end: number, sectionNow: Section, guessedNow: boolean) => {
    const text = doc.text;
    if (LIST_SECTIONS.includes(sectionNow)) {
      flushParagraph();
      const slice = text.slice(start, end);
      const abs = (pieces: [number, number][]) => pieces.map(([a, b]) => [start + a, start + b] as [number, number]);
      const semicolons = abs(splitOutside(slice, /;/));
      const commas = abs(splitOutside(slice, /[;,]/));
      const medLike = sectionNow === 'meds' || sectionNow === 'treatments_given';
      // Commas split only where each piece is its own entry: an allergen, or a drug with its own dose.
      const useful = sectionNow === 'allergies' ? commas
        : medLike && commas.length > 1 && commas.every(([a, b]) => parseMed(text.slice(a, b), sectionNow) !== null) ? commas : semicolons;
      for (const [a, b] of useful) {
        const range = trimRange(text, a, b);
        if (range) raws.push({ section: sectionNow, guessed: guessedNow, start: range[0], end: range[1] });
      }
      return;
    }
    const range = trimRange(text, start, end);
    if (!range) return;
    if (!paragraph || section !== sectionNow || guessed !== guessedNow) { flushParagraph(); section = sectionNow; guessed = guessedNow; paragraph = { start: range[0], end: range[1] }; }
    else paragraph = { start: paragraph.start, end: range[1] };
  };
  for (const line of lines) {
    if (!line.text.trim()) { flushParagraph(); continue; }
    const heading = detectHeading(line.text);
    if (heading) {
      flushParagraph(); section = heading.section; guessed = false;
      if (heading.rest.trim()) push(line.start + heading.restOffset, line.end, section, false);
      continue;
    }
    if (/^\s*(?:fecha|data|date)[^:：]{0,25}[:：]\s*[\d/.\-\s:hH]+$/iu.test(line.text)) { flushParagraph(); continue; }
    if (hasLocalIdentifierLabel(line.text)) { excluded += 1; continue; }
    if (section === 'unassigned') {
      const found = classifyLine(line.text);
      push(line.start, line.end, found ? found.section : 'unassigned', found ? true : false);
      if (!found) flushParagraph();
      continue;
    }
    // An unrecognised "Label: text" starts its own block instead of being absorbed into the previous section.
    const unknown = /^\s*(?:[-•*]\s*)?([\p{L}][\p{L}./ ]{0,24}?)\s*[:：]\s*([^\s\d<>].*)$/u.exec(line.text);
    if (unknown && !FACT_LABELS.has(fold(unknown[1] ?? '')) && (unknown[1] ?? '').trim().split(/\s+/).length <= 3) {
      flushParagraph(); section = 'unassigned'; guessed = false;
      const found = classifyLine(line.text);
      push(line.start, line.end, found ? found.section : 'unassigned', found ? true : false);
      if (!found) flushParagraph();
      continue;
    }
    const moved = reclassify(line.text, section);
    if (moved) { flushParagraph(); push(line.start, line.end, moved.section, true); continue; }
    push(line.start, line.end, section, guessed);
  }
  flushParagraph();
  return { raws, excluded };
}

/* ---------- identity (compared across documents; values are never displayed) ---------- */
type Identity = { sex: 'M' | 'F' | null; age: number | null; ids: Record<string, string> };
export function identityOf(text: string): Identity {
  const folded = fold(text);
  const male = /\b(varon|hombre|masculino|male|homem)\b/.test(folded);
  const female = /\b(mujer|femenino|female|femenina|mulher)\b/.test(folded);
  const ageMatch = /\b(\d{1,3})\s*(?:anos|years?|y\/o)\b|\bedad\s*[:=]?\s*(\d{1,3})\b/.exec(folded);
  const ids: Record<string, string> = {};
  for (const match of folded.matchAll(/\b(nhc|historia clinica|mrn|sns|nif|dni|nie|cip|nombre|paciente|name)\s*[:#-]\s*([^\n,;]{3,60})/g)) {
    const kind = ['nombre', 'paciente', 'name'].includes(match[1] ?? '') ? 'name' : 'number';
    const value = (match[2] ?? '').replace(/[^\p{L}\p{N} ]/gu, '').trim();
    if (value && !(kind in ids)) ids[kind] = kind === 'name' ? value.split(' ').sort().join(' ') : value.replace(/ /g, '');
  }
  return { sex: male === female ? null : male ? 'M' : 'F', age: ageMatch ? Number(ageMatch[1] ?? ageMatch[2]) : null, ids };
}
function mismatch(a: SourceDoc, b: SourceDoc): string[] {
  const ia = identityOf(a.text); const ib = identityOf(b.text); const reasons: string[] = [];
  if (ia.sex && ib.sex && ia.sex !== ib.sex) reasons.push('sex');
  for (const kind of ['name', 'number']) {
    const x = ia.ids[kind]; const y = ib.ids[kind];
    if (x && y) {
      if (kind === 'name') { const sx = new Set(x.split(' ')); const sy = new Set(y.split(' ')); const common = [...sx].filter(word => sy.has(word)).length; if (common / Math.max(sx.size, sy.size) < 0.5) reasons.push('identifier'); }
      else if (x !== y) reasons.push('identifier');
    }
  }
  if (ia.age !== null && ib.age !== null) {
    let expected = 0;
    if (a.docDate && b.docDate) expected = Math.round((Date.parse(b.docDate) - Date.parse(a.docDate)) / 3.15576e10);
    if (Math.abs(ib.age - ia.age - expected) > (a.docDate && b.docDate ? 1 : 2)) reasons.push('age');
  }
  return reasons;
}

/* ---------- integration ---------- */
const TERM_STOP = new Set(['datos', 'cambios', 'alergias conocidas', 'antecedentes', 'sintomas', 'otros sintomas']);
function itemKeyOf(docId: string, section: Section, raw: string, seen: Map<string, number>): string {
  const base = `${docId}:${section}:${hashText(norm(raw))}`;
  const n = seen.get(base) ?? 0; seen.set(base, n + 1);
  return n === 0 ? base : `${base}:${n}`;
}
const flagId = (code: FlagCode, parts: string[]) => `${code}:${hashText(parts.join('|'))}`;

export function integrate(state: IntegrationState): IntegratedNote {
  const flagsMap = new Map<string, Flag>();
  const addFlag = (code: FlagCode, severity: Flag['severity'], itemKeys: string[], docIds: string[], params: Record<string, string> = {}) => {
    const id = flagId(code, [...itemKeys, ...docIds, ...Object.values(params)]);
    if (!flagsMap.has(id)) flagsMap.set(id, { id, code, severity, itemKeys, docIds, params, acknowledged: state.acknowledged.includes(id) });
  };
  const referenceDate = state.episodeDate
    ?? state.docs.filter(doc => doc.scope === 'current' && doc.docDate).map(doc => doc.docDate as string).sort().pop() ?? null;

  const items: Item[] = [];
  const dedupe = new Map<string, Item>();
  for (const doc of state.docs) {
    if (doc.scanned) addFlag('scanned_no_text', 'warn', [], [doc.id], { name: doc.name });
    if (doc.scope === 'prior') {
      addFlag('prior_document', 'info', [], [doc.id], { name: doc.name, date: doc.docDate ?? '' });
      if (!doc.docDate) addFlag('doc_date_unknown', 'warn', [], [doc.id], { name: doc.name });
    }
    const { raws, excluded } = extractRaw(doc);
    if (excluded) addFlag('identifier_excluded', 'warn', [], [doc.id], { name: doc.name, count: String(excluded) });
    const seen = new Map<string, number>();
    for (const raw of raws) {
      const text = doc.text.slice(raw.start, raw.end);
      const section = raw.section;
      const folded = fold(text);
      const date = findDate(text) ?? doc.docDate;
      const facts = section === 'vitals' || section === 'labs' || section === 'blood_gas' || section === 'unassigned' || section === 'other_tests'
        ? [...parseVitals(folded, date), ...parseLabs(folded, date)] : [];
      const negation = detectNegations(text);
      const key = itemKeyOf(doc.id, section, text, seen);
      const dupKey = `${section}|${doc.scope}|${norm(text)}`;
      const existing = dedupe.get(dupKey);
      if (existing) { existing.sources.push({ docId: doc.id, start: raw.start, end: raw.end }); addFlag('duplicate_merged', 'info', [existing.key], [doc.id]); continue; }
      const item: Item = {
        key, section, docId: doc.id, scope: doc.scope, start: raw.start, end: raw.end, raw: text, text, edited: false, manual: false,
        guessed: raw.guessed, negated: startsNegated(text), negations: negation.terms, date, facts,
        med: ['meds', 'treatments_given', 'plan', 'unassigned'].includes(section) ? parseMed(text, section) : null,
        allergy: section === 'allergies' ? parseAllergy(text) : null,
        sources: [{ docId: doc.id, start: raw.start, end: raw.end }],
      };
      dedupe.set(dupKey, item); items.push(item);
      if (raw.guessed && section !== 'unassigned') addFlag('section_inferred', 'info', [key], [doc.id], { section });
    }
  }
  for (const manual of state.manual) {
    items.push({ key: `manual:${manual.id}`, section: manual.section, docId: 'manual', scope: 'current', start: 0, end: manual.text.length, raw: manual.text,
      text: manual.text, edited: false, manual: true, guessed: false, negated: startsNegated(manual.text), negations: [], date: null, facts: [],
      med: null, allergy: null, sources: [] });
  }

  // Clinician corrections: applied by content key; kept and reported when their source has disappeared.
  const present = new Set(items.map(item => item.key));
  const orphans = Object.entries(state.overrides).filter(([key]) => !present.has(key)).map(([key, override]) => ({ key, override }));
  for (const orphan of orphans) addFlag('orphan_correction', 'warn', [orphan.key], [], {});
  const visible: Item[] = [];
  for (const item of items) {
    const override = state.overrides[item.key];
    if (override?.deleted) continue;
    if (override?.section) item.section = override.section;
    if (override?.text !== undefined && override.text !== item.raw) { item.text = override.text; item.edited = true; }
    visible.push(item);
  }

  // Unit / plausibility / ambiguity checks on every fact (never altering a value).
  for (const item of visible) {
    for (const fact of item.facts) {
      if (fact.kind === 'vital') {
        const checks: [string, number | null][] = fact.key === 'bp' ? [['sbp', Number(fact.value.split('/')[0])], ['dbp', Number(fact.value.split('/')[1])]] : [[fact.key, fact.numeric]];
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

  // Laboratory series and conflicts.
  const seriesMap = new Map<string, LabSeries>();
  for (const item of visible) for (const fact of item.facts) {
    if (fact.kind === 'vital') continue;
    const series = seriesMap.get(fact.key) ?? { key: fact.key, name: fact.name, points: [] };
    series.points.push({ date: fact.date, value: fact.value, unit: fact.unit, itemKey: item.key, docId: item.docId });
    seriesMap.set(fact.key, series);
  }
  const series = [...seriesMap.values()].filter(entry => entry.points.length > 1);
  for (const entry of series) {
    entry.points.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
    const byDate = new Map<string, typeof entry.points>();
    for (const point of entry.points) byDate.set(point.date ?? '', [...(byDate.get(point.date ?? '') ?? []), point]);
    for (const [date, points] of byDate) {
      const values = new Set(points.map(point => `${point.value}|${point.unit ?? ''}`));
      if (values.size > 1) addFlag(date ? 'lab_value_conflict' : 'lab_value_undated_conflict', date ? 'alert' : 'warn', points.map(point => point.itemKey),
        [...new Set(points.map(point => point.docId))], { name: entry.name, date });
    }
  }

  // Medication reconciliation and allergy cross-checks.
  const medMap = new Map<string, MedRow>();
  for (const item of visible) if (item.med) {
    const row = medMap.get(item.med.key) ?? { key: item.med.key, display: item.med.drug, entries: [] };
    row.entries.push({ itemKey: item.key, docId: item.docId, scope: item.scope, status: item.med.status, dose: item.med.dose, freq: item.med.freq, route: item.med.route });
    medMap.set(item.med.key, row);
    if (item.med.status === 'unclear') addFlag('med_status_unclear', 'info', [item.key], [item.docId], { drug: item.med.drug });
  }
  const meds = [...medMap.values()];
  for (const row of meds) {
    const habitual = row.entries.filter(entry => entry.status === 'habitual');
    const doses = new Set(habitual.map(entry => `${entry.dose ?? ''} ${entry.freq ?? ''}`.trim()).filter(Boolean));
    if (doses.size > 1) addFlag('med_dose_discrepancy', 'warn', habitual.map(entry => entry.itemKey), [...new Set(habitual.map(entry => entry.docId))], { drug: row.display });
    if (habitual.length && row.entries.some(entry => entry.status === 'suspended')) {
      addFlag('med_habitual_and_suspended', 'info', row.entries.map(entry => entry.itemKey), [...new Set(row.entries.map(entry => entry.docId))], { drug: row.display });
    }
  }
  const allergies = visible.filter(item => item.allergy);
  const none = allergies.filter(item => item.allergy?.polarity === 'none');
  const positive = allergies.filter(item => item.allergy?.polarity === 'allergic');
  if (none.length && positive.length) {
    addFlag('allergy_contradiction', 'alert', [...none, ...positive].map(item => item.key), [...new Set([...none, ...positive].map(item => item.docId))], {});
  }
  const toleratedKeys = new Set(visible.flatMap(item => {
    const tolerated = /\b(?:tolera|tolero|sin reaccion (?:a|con))\s+([\p{L}][\p{L}\-/ ]{2,40})/u.exec(fold(item.text));
    return tolerated ? [{ key: drugKey(tolerated[1] ?? ''), item }] : [];
  }).map(entry => `${entry.key}@${entry.item.key}`));
  for (const entry of positive) {
    const key = entry.allergy?.key ?? '';
    const tokens = key.split(/[ /]/).filter(token => token.length >= 5);
    for (const marker of toleratedKeys) {
      const [toleratedKey, itemKey] = marker.split('@');
      if (toleratedKey && itemKey && tokens.some(token => toleratedKey.includes(token))) {
        addFlag('allergy_contradiction', 'alert', [entry.key, itemKey], [entry.docId], {});
      }
    }
    for (const row of meds) {
      const drugTokens = row.key.split(/[ /]/).filter(token => token.length >= 5);
      if (tokens.some(token => drugTokens.includes(token))) {
        addFlag('allergy_vs_med', 'alert', [entry.key, ...row.entries.map(medEntry => medEntry.itemKey)], [...new Set(row.entries.map(medEntry => medEntry.docId))], { drug: row.display, allergen: entry.allergy?.name ?? '' });
      }
    }
  }

  // Possible contradiction between a negation and an affirmation of the same term in the current episode.
  const currentItems = visible.filter(item => item.scope === 'current' && !['allergies', 'meds', 'unassigned'].includes(item.section));
  for (const negItem of currentItems) for (const term of negItem.negations) {
    if (term.length < 5 || TERM_STOP.has(term)) continue;
    for (const other of currentItems) {
      if (other.key === negItem.key) continue;
      const stripped = detectNegations(other.text).spans.reduceRight((acc, [a, b]) => `${acc.slice(0, a)} ${acc.slice(b)}`, fold(other.text));
      if (stripped.includes(term)) addFlag('negation_contradiction', 'warn', [negItem.key, other.key], [...new Set([negItem.docId, other.docId])], { term });
    }
  }

  // Possible document of another patient.
  const docs = state.docs.filter(doc => doc.text.trim());
  let blocking = false;
  for (let i = 0; i < docs.length; i += 1) for (let j = i + 1; j < docs.length; j += 1) {
    const a = docs[i]; const b = docs[j];
    if (!a || !b) continue;
    const reasons = mismatch(a, b);
    if (reasons.length) {
      const strong = reasons.includes('sex') || reasons.includes('identifier');
      addFlag('patient_mismatch', strong ? 'alert' : 'warn', [], [a.id, b.id], { reasons: reasons.join(',') });
      if (strong && !state.samePatientConfirmed) blocking = true;
    }
  }

  const missing = CORE_SECTIONS.filter(section => !visible.some(item => item.section === section && item.text.trim()));
  return { items: visible, flags: [...flagsMap.values()], meds, series, missing, orphans, blocking, referenceDate };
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
