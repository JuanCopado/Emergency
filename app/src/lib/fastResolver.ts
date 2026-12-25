import {canonicalDecimal,compareDecimals,numericTransport,type ClinicalDecimal} from './clinicalNumber';
import { alternativesBefore, hasAlternativeAfter, isDetachedRate, isDuration, isDetachedRemainder, isOtherDrugRate, hasSecondRate, parseMatchedDecimal } from './format';
import { endFiguresAtLineBreaks, separateMeasurements } from './closedMeasurements';
import { isAgeUnclear, isDoseUnclear, isWeightUnclear } from './narrativeAllowList';
import { endLossLines, foldAccents, weightChange } from './weightChange';
// Single FAST resolver (text now, voice later feeds the same function).
// It only routes: it detects the intent and the entities the physician wrote, lists what is missing and
// offers destinations. It never computes a dose, never picks a product or a concentration, and never
// opens a destination by itself. Every number is calculated by the existing engines on the destination.
import { ADULT_DRUG_ALIASES, isCjk } from './fastAliases';
import { drugs, isWeightBased } from '../data';
import procedures from '../data/generatedProcedures.json';
import type { Drug } from '../data/schema';
import { spokenUnits } from './fastSpoken';
import { buildNoteHandoff } from './fastHandoff';
import type { CaseHandoff } from './caseMemory';

export type FastKind = 'infusion' | 'drug' | 'therapy' | 'tests' | 'procedure' | 'search';
export type FastMissing = 'weight' | 'drug' | 'diagnosis';
export type FastAmbiguity = 'drug' | 'weight' | 'age' | 'dose';
/** A rate dose written in the text, with its unit as written (normalised). It is only a candidate until the physician confirms it. */
export type FastDose = { value: number; unit: string };
export type FastDestination = { kind: FastKind; to: string; label: string; handoff?: CaseHandoff };
export type FastResolution = {
  query: string;
  empty: boolean;
  drug: { id: string; name: string } | null;
  /** The weight the physician confirmed as the patient's current one. A weight read from the text is never used by itself. */
  weightKg: number | null;
  /** Weights written in the text that may be the patient's (1–180 kg, canonical decimals), offered for confirmation. */
  weightOptions: string[];
  /** For each option, the words written around it, so that «madre» or «en 2019» is seen before confirming. */
  weightQuotes: Record<string, string>;
  /** A single written weight outside 1–180 kg: it is not offered; it must be typed where it is needed. */
  weightOutOfRange: boolean;
  /** A weight is written and none can be offered: it has to be written again. */
  weightUnread: boolean;
  /** The age read from the text, a candidate until the physician confirms it: only `ageConfirmed` lets a calculation, a request or a note take it. */
  ageYears: number | null;
  /** Age written in months ("6 meses"); never derived from years. */
  ageMonths: number | null;
  /** The written words around the age and the dose, shown beside their confirmation. */
  ageQuote: string;
  doseQuote: string;
  /** Isoprenaline has a dose written that is not understood: it is asked for. */
  doseRewrite: boolean;
  ageConfirmed: boolean;
  /** True when a dose-like quantity is written. It is shown but never applied. */
  doseMentioned: boolean;
  dose: FastDose | null;
  /** Allergens named in the text ("alergico a salicilatos"); only shown for review, never recorded as a confirmed fact. */
  allergyMentions: string[];
  negated: string[];
  ambiguities: FastAmbiguity[];
  missing: FastMissing[];
  destinations: FastDestination[];
};

export const FAST_MAX_LENGTH = 400;

type ProcedureRow = { id: string; name: string; aliases?: string[] };
const PROCEDURES: ProcedureRow[] = procedures;

export function normalizeFast(value: string): string {
  // "Tª" is a temperature; without its ordinal mark it would read as "TA".
  return endLossLines(foldAccents(value.replace(/(?<![\p{L}\p{N}])[Tt]ª/gu, 'temp '))).replace(/\s+/g, ' ').trim();
}

const NEGATION = /\b(?:no|sin|sem|nao|not|without|niega|denies|deny)(?:\s+\w+){0,3}\s*$|(?:不|无|没有|未|否认)\p{Script=Han}{0,6}\s*$/u;
/** Bounded recognition, as in the clinical service: an entity under a nearby negation is never positive. */
function negatedAt(text: string, start: number): boolean {
  const prefix = text.slice(0, start).split(/[,;.\n]|\bsino\b/).pop() ?? '';
  return NEGATION.test(prefix);
}

function positive(text: string, pattern: RegExp): RegExpMatchArray[] {
  return [...text.matchAll(new RegExp(pattern.source, 'gu'))].filter(m => !negatedAt(text, m.index ?? 0));
}

/** The written quantity, or null when it cannot be read as one whole number. `rate`: the unit of a dose rate. */
function quantity(text: string, match: RegExpMatchArray, rate?: string): number | null {
  const start = match.index ?? 0;
  // A sign or a mark glued to the figure ("-5", ",5") is flagged, not silently skipped.
  return /[.,+-]$/.test(text.slice(0, start)) || (rate ? isDetachedRate(text, start) : isDetachedRemainder(text, start)) || hasAlternativeAfter(text, match) ? null : parseMatchedDecimal(text, match);
}

type Meaning = 'change' | 'unclear' | null;
/** «hace 2 años» is not an age: as with a change of weight, it is not a mention. Any other years are the age only where that is clear. */
const lasted = (text: string, start: number, end: number): Meaning => isDuration(text, start, end) ? 'change' : isAgeUnclear(text, start, end) ? 'unclear' : null;
/** `meaning` tells a change of weight («ha perdido 5 kg») from a weight: the first is not a mention, an unclear one is refused. */
function singleNumber(text: string, pattern: RegExp, meaning: (text: string, start: number, end: number) => Meaning = () => null): { value: number | null; conflict: boolean; negated: boolean; raw?:string; written: Map<string, string>; mentioned: string[] } {
  const of = (m: RegExpMatchArray) => meaning(text, m.index ?? 0, (m.index ?? 0) + m[0].length);
  const all = [...text.matchAll(new RegExp(pattern.source, 'gu'))].filter(m => of(m) !== 'change');
  const live = all.filter(m => !negatedAt(text, m.index ?? 0));
  // "72 o 80 kg" writes two figures with one unit: both are read, none is dropped.
  const figures = live.flatMap(m => [...alternativesBefore(text, m.index ?? 0), { raw: m[1]!, whole: of(m) !== 'unclear' && quantity(text, m) !== null }]);
  // Distinct written decimals must not collapse into the same floating-point value.
  const values = new Set(figures.filter(figure => figure.whole).map(figure => canonicalDecimal(figure.raw)!));
  const invalid = figures.some(figure => !figure.whole);
  // Each distinct figure as written. An unreadable one refuses them all: nothing is offered by elimination.
  const written = new Map(invalid ? [] : figures.map(({ raw }) => [canonicalDecimal(raw)!, raw] as const));
  return {written, mentioned: figures.map(figure => canonicalDecimal(figure.raw)).filter(value => value !== null), raw:values.size===1&&!invalid?live[0]?.[1]:undefined, value: values.size === 1 && !invalid ? Number([...values][0]) : null, conflict: values.size > 1 || invalid, negated: all.length > live.length };
}

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findDrugs(text: string): { drug: Drug; start: number }[] {
  type Hit = { drug: Drug; start: number; end: number };
  const hits: Hit[] = [];
  for (const drug of drugs) {
    for (const label of [drug.name, drug.id, ...drug.synonyms, ...(ADULT_DRUG_ALIASES[drug.id] ?? [])]) {
      const name = normalizeFast(label);
      const cjk = isCjk(name);
      if (name.length < (cjk ? 2 : 4)) continue;
      // CJK text has no spaces between words, so no letter boundary is required around a CJK name.
      const pattern = cjk ? new RegExp(escapeRe(name), 'u') : new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, 'u');
      for (const m of positive(text, pattern)) hits.push({ drug, start: m.index ?? 0, end: (m.index ?? 0) + name.length });
    }
  }
  // A name inside a longer name of another drug is not a mention ("肾上腺素" inside "去甲肾上腺素").
  const live = hits.filter(a => !hits.some(b => b.drug.id !== a.drug.id && b.start <= a.start && b.end >= a.end && b.end - b.start > a.end - a.start));
  const found = new Map<string, { drug: Drug; start: number }>();
  for (const hit of live) if (!found.has(hit.drug.id)) found.set(hit.drug.id, { drug: hit.drug, start: hit.start });
  return [...found.values()];
}

const TESTS = /\b(?:anion gap|hiato anionico|brecha anionica|anion-gap)\b|阴离子间隙/;
const INFUSION = /\b(?:perfusion|perfusao|infusion|infusao|ml\/h)\b|输注|泵注/;
const THERAPY = /\b(?:eap|edema agudo (?:de )?pulmon|pulmonary edema|acute heart failure|stemi|iamcest|iam (?:con )?elevacion|bav completo|bloqueo av completo|complete (?:av|heart) block|isoprenalina|isoprenaline|isoproterenol|aleudrina)\b/;
const DOSE = /\d{1,6}(?:[.,]\d{1,6})?\s{0,3}(?:(?:mcg|µg|μg|mg)\b|(?:ug|g|ml|ui|u)\s{0,3}\/\s{0,3}(?:kg|min|hora|h)\b)/;

const RATE_DOSE = /(?<![\p{L}\p{N}])(\ufffd*\d{1,6}(?:[.,]\d{1,6})?\ufffd*|\ufffd+)\s{0,3}(mcg|µg|μg|ug|micrograms?|microgramos?|mg|ng|units?|ui|u)\s{0,3}\/\s{0,3}((?:kg\s{0,3}\/\s{0,3})?(?:min|h|hora|hr))(?![\p{L}\p{N}])(\s{0,3}(?:(?:\/|[.*x\u00b7]|por|per|y|e|and)\s{0,3})?(?:(?:cada|de)\s{1,3})?(?:kgs?|kilos?|quilos?|kilogram[oa]?s?|quilogramas?)(?![\p{L}\p{N}]))?/u;

/** One rate dose with value and unit, or none; two different doses are a conflict and none is proposed. */
function singleDose(text: string): { dose: FastDose | null; conflict: boolean } {
  const live = positive(text, RATE_DOSE);
  // "5 o 10 mcg/min": two doses with one unit are a conflict too.
  if(live.some(m=>quantity(text,m,m[2])===null||isOtherDrugRate(text,m)||hasSecondRate(text,m)||alternativesBefore(text,m.index??0).length>0))return {dose:null,conflict:true};
  const doses = new Map<string, FastDose>();
  for (const m of live) {
    const value = quantity(text,m,m[2]) ?? NaN;
    const amount = /^(?:units?|ui|u)$/.test(m[2] ?? '') ? 'units' : (m[2] === 'ng' ? 'ng' : m[2] === 'mg' ? 'mg' : 'mcg');
    // «5 mcg/min/kg», «5 mcg/min por kg»: per kg too, never a fixed rate.
    const time = (m[3] ?? '').replace(/\s+/g, '').replace(/(?:hora|hr)$/, 'h'), per = m[4] && !time.startsWith('kg') ? `kg/${time}` : time;
    if (Number.isFinite(value) && value > 0) doses.set(`${value}|${amount}/${per}`, { value, unit: `${amount}/${per}` });
  }
  return doses.size === 1 ? { dose: [...doses.values()][0] ?? null, conflict: false } : { dose: null, conflict: doses.size > 1 };
}

const ALLERGY = /(?<![\p{L}\p{N}])(?:alergi[ac]\p{L}{0,3}|allerg\p{L}{1,4})\s{1,3}(?:(?:a|al|ao|aos|as|to|a la|a los|a las)\s{1,3})?(?:(?:el|la|los|las|o|a)\s{1,3})?(\p{L}[\p{L}-]{2,29})/gu;

function allergens(text: string): string[] {
  const found = [...text.matchAll(ALLERGY)].filter(m => !negatedAt(text, m.index ?? 0)).map(m => m[1] ?? '').filter(Boolean);
  return [...new Set(found)];
}

function procedureMatches(text: string): ProcedureRow[] {
  const tokens = [...new Set(text.split(/[^\p{L}\p{N}]+/u).filter(token => token.length >= 6))];
  if (!tokens.length) return [];
  return PROCEDURES.filter(row => {
    const haystack = normalizeFast(`${row.name} ${(row.aliases ?? []).join(' ')}`);
    return tokens.some(token => haystack.includes(token));
  }).slice(0, 5);
}

const WEIGHT_AFTER = String.raw`kg|kilo|quilo|公斤|(?:, ?)?(?:o|ó|u|ou|or|oder|vs\.?|versus) [^.;\d]{0,20}\d|或`, AGE_AFTER = String.raw`-?\s?(?:a(?:ños?|nos?|ñ)?(?![\p{L}\p{N}])|y(?:ears?|rs?|\/?o)|岁|mes|month|mos?(?![\p{L}\p{N}])|个月)`;
// A dose to confirm is always a rate per minute or hour: neither «furosemida 5 mg» nor «omeprazol 5 mg/24 h» is a mention of 5 mcg/min.
const RATE_FIGURE = /(?<![\p{N}.,])(\p{Nd}+(?:[.,]\p{Nd}+)?)\s*(?:mcg|[uμ]g|microgr\p{L}*|mg|mili?gr\p{L}*|milligr\p{L}*|ng|ui?|units?|微克|毫克)\s*(?:(?:\/|por|per)\s*)?(?:(?:kgs?|[kq]uilo\p{L}*|公斤)\s*(?:(?:\/|por|per)\s*)?)?(?:min(?:ut\p{L}*)?(?!\p{L})|h(?:r|ora|our)?s?(?!\p{L})|分|小?时)/gu;
const inOneLine = (query: string): string => query.normalize('NFC').replace(/\s+/gu, ' ');
function quoteFigure(query: string, raw: string, unit: string): string {
  const text = inOneLine(query);
  // The first figure of "72 o 80 kg" has no unit of its own. "72,5" was read as 72.5 and is quoted as written.
  const figure = new RegExp(`(?<![\\p{N}.,])${escapeRe(raw).replace('\\.', '[.,]')}(?![\\p{N}]|[.,]\\p{N})\\s*(?=${unit})`, 'giu');
  return quoteMentions(text, [...text.matchAll(figure)].map(mention => [mention.index!, mention.index! + mention[0].length]));
}
/** The written words around every mention of a figure (up to 120 characters before and 80 after it, as in the history and the plan); without one, the whole text. */
function quoteMentions(text: string, mentions: [number, number][]): string {
  const spans: [number, number][] = [];
  for (const [start, end] of mentions) {
    const from = Math.max(0, start - 120), to = Math.min(text.length, end + 80), last = spans.at(-1);
    if (last && from <= last[1]) last[1] = to; else spans.push([from, to]);
  }
  if (!spans.length) spans.push([0, text.length]);
  return spans.map(([from, to]) => `${from > 0 ? '…' : ''}${text.slice(from, to).trim()}${to < text.length ? '…' : ''}`).join(' ');
}

/** The figure in «CURB-65 72 años» belongs to the name of the score. Same length, so positions do not move. */
export const withoutScoreFigure = (text: string) => text.replace(/(?<![\p{L}\p{N}])(curb[\s-]?)65(?!\p{N})/gu, '$1;;');

/** `confirmedWeight`: the entry of `weightOptions` the physician confirmed. Any other value is ignored. `confirmedAge`: the age read is the patient's. */
const quoteAge = (query: string, raw: string | undefined): string => raw ? quoteFigure(query, raw, AGE_AFTER) : '';
/** The words around a dose of the request, or the whole request where it is not found. It is looked for as the readers do, by its value and without accents or invisible signs: "5.0", "05" and "５" are 5 too. */
export function quoteDose(query: string, dose: number | string): string {
  const text = inOneLine(query), at: number[] = [];
  let plain = '', from = 0;
  for (const sign of text) {
    const read = sign.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase();
    for (let i = 0; i < read.length; i += 1) at.push(from);
    plain += read; from += sign.length;
  }
  const mentions = [...plain.matchAll(RATE_FIGURE)].filter(mention => Number(mention[1]!.replace(',', '.')) === Number(dose));
  return quoteMentions(text, mentions.map(mention => [at[mention.index!]!, at[mention.index! + mention[1]!.length - 1]! + 1]));
}

export function resolveFast(input: string, confirmedWeight: string | null = null, confirmedAge = false): FastResolution {
  const query = input.trim().slice(0, FAST_MAX_LENGTH);
  const text = spokenUnits(normalizeFast(endFiguresAtLineBreaks(query)));
  const base: FastResolution = { query, empty: !text, drug: null, weightKg: null, weightOptions: [], weightQuotes: {}, weightOutOfRange: false, weightUnread: false, ageYears: null, ageMonths: null, ageQuote: '', doseQuote: '', doseRewrite: false, ageConfirmed: false, doseMentioned: false, dose: null, allergyMentions: [], negated: [], ambiguities: [], missing: [], destinations: [] };
  if (!text) return base;

  const negated: string[] = [];
  const numbers = separateMeasurements(text);
  const weightMeaning = (...at: [string, number, number]): Meaning => weightChange(...at) ?? (isWeightUnclear(numbers, text, at[1], at[2]) ? 'unclear' : null);
  const weight = singleNumber(numbers, /(?<![\p{L}\p{N}])(\ufffd*\d{1,6}(?:[.,]\d+)?\ufffd*|\ufffd+)\s*(?:(?:kg|kilos?|quilos?|kilogramos?|quilogramas?)(?![\p{L}\p{N}])(?!\s*(?:\/(?!\s*\d[\d.,]*\s*(?:kg|kilos?|quilos?)(?![\p{L}\p{N}])(?!\s*\/))|[.*\u00b7]?\s*m\s?[-\u2212]?\s?2))|公斤)/u, weightMeaning);
  const age = singleNumber(separateMeasurements(withoutScoreFigure(text)), /(?<![\p{L}\p{N}])(\ufffd*\d{1,3}(?:[.,]\d+)?\ufffd*|\ufffd+)(?:[\s-]*(?:anos|years?|yrs?|岁)|\s*y\/o(?![\p{L}\p{N}])|\s*yo(?![\p{L}\p{N}])|a(?![\p{L}\p{N}]))/u, lasted);
  // Beside a clear age in years, months that are not clearly an age are how long something has lasted.
  const months = (...at: [string, number, number]): Meaning => { const read = lasted(...at); return read === 'unclear' && age.value !== null && !age.conflict ? 'change' : read; };
  const ageMonthsRead = singleNumber(numbers, /(?<![\p{L}\p{N}])(\ufffd*\d{1,4}(?:[.,]\d+)?\ufffd*|\ufffd+)[\s-]*(?:meses|mes|months?|mos?|个月)(?![\p{L}\p{N}])/u, months);
  const ageMonthsValue = ageMonthsRead.value !== null && ageMonthsRead.value >= 0 && ageMonthsRead.value <= 1560 && !ageMonthsRead.conflict ? ageMonthsRead.value : null;
  const ageValue = age.value !== null && age.value >= 0 && age.value <= 130 ? age.value : null;
  // The written figure is compared exactly: 180.0000000000000001 kg is out of range, not 180.
  const inRange = (value: string) => compareDecimals(value, '1') >= 0 && compareDecimals(value, '180') <= 0;
  // Said for any figure out of range, also beside another weight or one that cannot be read.
  const outsideRange = weight.mentioned.some(value => !inRange(value));
  const weightOptions = [...weight.written.keys()].filter(inRange);
  const weightQuotes = Object.fromEntries(weightOptions.map(value => [value, quoteFigure(query, weight.written.get(value)!, WEIGHT_AFTER)]));
  const confirmed = confirmedWeight !== null && weightOptions.includes(confirmedWeight) ? confirmedWeight : null;
  const weightValue = confirmed === null ? null : Number(confirmed);
  const numericEntries:Record<string,ClinicalDecimal>={};
  for(const [key,raw,unit] of [['weight',confirmed===null?undefined:weight.written.get(confirmed),'kg'],['age',ageMonthsValue!==null?ageMonthsRead.raw:age.raw,ageMonthsValue!==null?'months':'years']] as const){
    const entry=raw?numericTransport(raw,{unit}):null;if(entry)numericEntries[key]=entry;
  }
  if (weight.negated && confirmed === null) negated.push('weight');
  if (age.negated) negated.push('age');
  const ambiguities: FastAmbiguity[] = [];
  const ageConfirmed = confirmedAge && !age.negated && !age.conflict && !ageMonthsRead.conflict && (ageValue !== null || ageMonthsValue !== null);
  if (!ageConfirmed) delete numericEntries.age;
  if ((weight.conflict || outsideRange) && confirmed === null) ambiguities.push('weight');
  if (age.conflict || ageMonthsRead.conflict) ambiguities.push('age');

  const matched = findDrugs(text);
  if (matched.length > 1) ambiguities.push('drug');
  const drug = matched.length === 1 ? matched[0]?.drug ?? null : null;
  const doseMentioned = DOSE.test(text);
  const doseRewrite = isDoseUnclear(text, numbers, negatedAt);
  const doseCandidate = doseRewrite ? { dose: null, conflict: true } : singleDose(numbers);
  if (doseCandidate.conflict) ambiguities.push('dose');
  const destinations: FastDestination[] = [];
  const missing: FastMissing[] = [];
  const wantsInfusion = INFUSION.test(text);

  if (TESTS.test(text)) destinations.push({ kind: 'tests', to: '/clinical-note?tab=mcdt', label: 'anion-gap' });
  if (THERAPY.test(text) && positive(text, THERAPY).length > 0) {
    // Patient data never goes in the address bar: the destination carries only the tab and the data travels in memory.
    destinations.push({ kind: 'therapy', to: '/clinical-note?tab=plan', label: 'therapy', handoff: buildNoteHandoff(query, { ageYears: ageConfirmed ? ageValue : null, ageMonths: ageConfirmed ? ageMonthsValue : null, weightKg: weightValue, allergens: allergens(text), ambiguities, negated,numericEntries }) });
  }
  if (drug) {
    const calcHandoff: CaseHandoff = { target: 'calculator', drug: drug.id, ...(weightValue !== null && !ambiguities.includes('weight') && !negated.includes('weight') ? { weightKg: weightValue,numericEntries } : {}) };
    if (wantsInfusion) {
      destinations.unshift({ kind: 'infusion', to: `/calculator?drug=${encodeURIComponent(drug.id)}`, label: drug.name, handoff: calcHandoff });
      if (isWeightBased(drug) && (weightValue === null || ambiguities.includes('weight'))) missing.push('weight');
    } else {
      destinations.push({ kind: 'drug', to: `/drugs/${drug.id}`, label: drug.name });
      destinations.push({ kind: 'infusion', to: `/calculator?drug=${encodeURIComponent(drug.id)}`, label: drug.name, handoff: calcHandoff });
    }
  } else if (wantsInfusion && !matched.length) {
    missing.push('drug');
  }
  for (const row of procedureMatches(text)) destinations.push({ kind: 'procedure', to: `/procedures/${row.id}`, label: row.name });
  if (!destinations.length) destinations.push({ kind: 'search', to: '/drugs', label: query, handoff: { target: 'drugs', query } });
  return { ...base, drug: drug ? { id: drug.id, name: drug.name } : null, weightKg: weightValue, weightOptions, weightQuotes, weightOutOfRange: outsideRange, weightUnread: weight.conflict && !outsideRange && weightOptions.length === 0, ageYears: ageValue, ageMonths: ageMonthsValue, ageQuote: quoteAge(query, ageMonthsValue === null ? age.raw : ageMonthsRead.raw), doseQuote: doseCandidate.dose ? quoteDose(query, doseCandidate.dose.value) : '', doseRewrite, ageConfirmed, doseMentioned, dose: doseCandidate.dose, allergyMentions: allergens(text), negated, ambiguities, missing, destinations };
}
