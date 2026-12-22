import {canonicalDecimal,compareDecimals,numericTransport,type ClinicalDecimal} from './clinicalNumber';
import { isDetachedRemainder, parseMatchedDecimal } from './format';
import { endFiguresAtLineBreaks, separateMeasurements } from './closedMeasurements';
import { weightChange } from './weightChange';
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
  weightKg: number | null;
  ageYears: number | null;
  /** Age written in months ("6 meses"); never derived from years. */
  ageMonths: number | null;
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
  return value.replace(/(?<![\p{L}\p{N}])[Tt]ª/gu, 'temp ').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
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

/** The written quantity, or null when it cannot be read as one whole number. */
function quantity(text: string, match: RegExpMatchArray): number | null {
  const start = match.index ?? 0;
  // A sign or a mark glued to the figure ("-5", ",5") is flagged, not silently skipped.
  return /[.,+-]$/.test(text.slice(0, start)) || isDetachedRemainder(text, start) ? null : parseMatchedDecimal(text, match);
}

type Meaning = 'change' | 'unclear' | null;
/** `meaning` tells a change of weight («ha perdido 5 kg») from a weight: the first is not a mention, an unclear one is refused. */
function singleNumber(text: string, pattern: RegExp, meaning: (text: string, start: number, end: number) => Meaning = () => null): { value: number | null; conflict: boolean; negated: boolean; raw?:string } {
  const of = (m: RegExpMatchArray) => meaning(text, m.index ?? 0, (m.index ?? 0) + m[0].length);
  const all = [...text.matchAll(new RegExp(pattern.source, 'gu'))].filter(m => of(m) !== 'change');
  const live = all.filter(m => !negatedAt(text, m.index ?? 0));
  const read = (m: RegExpMatchArray) => of(m) === 'unclear' ? null : quantity(text,m);
  // Distinct written decimals must not collapse into the same floating-point value.
  const values = new Set(live.filter(m => read(m) !== null).map(m => canonicalDecimal(m[1]!)!));
  const invalid = live.some(m => read(m) === null);
  return {raw:values.size===1&&!invalid?live[0]?.[1]:undefined, value: values.size === 1 && !invalid ? Number([...values][0]) : null, conflict: values.size > 1 || invalid, negated: all.length > live.length };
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

const RATE_DOSE = /(?<![\p{L}\p{N}])(\d{1,6}(?:[.,]\d{1,6})?)\s{0,3}(mcg|µg|μg|ug|mg|ng|units?|ui|u)\s{0,3}\/\s{0,3}((?:kg\s{0,3}\/\s{0,3})?(?:min|h|hora|hr))(?![\p{L}\p{N}])/u;

/** One rate dose with value and unit, or none; two different doses are a conflict and none is proposed. */
function singleDose(text: string): { dose: FastDose | null; conflict: boolean } {
  const live = positive(text, RATE_DOSE);
  if(live.some(m=>quantity(text,m)===null))return {dose:null,conflict:true};
  const doses = new Map<string, FastDose>();
  for (const m of live) {
    const value = quantity(text,m) ?? NaN;
    const amount = /^(?:units?|ui|u)$/.test(m[2] ?? '') ? 'units' : (m[2] === 'ng' ? 'ng' : m[2] === 'mg' ? 'mg' : 'mcg');
    const per = (m[3] ?? '').replace(/\s+/g, '').replace(/(?:hora|hr)$/, 'h');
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

export function resolveFast(input: string): FastResolution {
  const query = input.trim().slice(0, FAST_MAX_LENGTH);
  const text = spokenUnits(normalizeFast(endFiguresAtLineBreaks(query)));
  const base: FastResolution = { query, empty: !text, drug: null, weightKg: null, ageYears: null, ageMonths: null, doseMentioned: false, dose: null, allergyMentions: [], negated: [], ambiguities: [], missing: [], destinations: [] };
  if (!text) return base;

  const negated: string[] = [];
  const numbers = separateMeasurements(text);
  const weight = singleNumber(numbers, /(?<![\p{L}\p{N}])(\d{1,3}(?:[.,]\d+)?)\s*(?:(?:kg|kilos?|quilos?|kilogramos?|quilogramas?)(?![\p{L}\p{N}])(?!\s*(?:\/|[.*\u00b7]?\s*m\s?[-\u2212]?\s?2))|公斤)/u, weightChange);
  const age = singleNumber(numbers, /(?<![\p{L}\p{N}])(\d{1,3}(?:[.,]\d+)?)(?:[\s-]*(?:anos|years?|yrs?|岁)|\s*y\/o(?![\p{L}\p{N}])|\s*yo(?![\p{L}\p{N}])|a(?![\p{L}\p{N}]))/u);
  const ageMonthsRead = singleNumber(numbers, /(?<![\p{L}\p{N}])(\d{1,4}(?:[.,]\d+)?)[\s-]*(?:meses|mes|months?|mos?|个月)(?![\p{L}\p{N}])/u);
  const ageMonthsValue = ageMonthsRead.value !== null && ageMonthsRead.value >= 0 && ageMonthsRead.value <= 1560 && !ageMonthsRead.conflict ? ageMonthsRead.value : null;
  const ageValue = age.value !== null && age.value >= 0 && age.value <= 130 ? age.value : null;
  // The written figure is compared exactly: 180.0000000000000001 kg is out of range, not 180.
  const outsideRange = weight.raw !== undefined && (compareDecimals(weight.raw, '1') < 0 || compareDecimals(weight.raw, '180') > 0);
  const weightValue = weight.value !== null && weight.value >= 1 && weight.value <= 180 && !outsideRange ? weight.value : null;
  const numericEntries:Record<string,ClinicalDecimal>={};
  for(const [key,raw,unit] of [['weight',weight.raw,'kg'],['age',ageMonthsValue!==null?ageMonthsRead.raw:age.raw,ageMonthsValue!==null?'months':'years']] as const){
    const entry=raw?numericTransport(raw,{unit}):null;if(entry)numericEntries[key]=entry;
  }
  if (weight.negated) negated.push('weight');
  if (age.negated) negated.push('age');
  const ambiguities: FastAmbiguity[] = [];
  if (weight.conflict || outsideRange) ambiguities.push('weight');
  if (age.conflict || ageMonthsRead.conflict) ambiguities.push('age');

  const matched = findDrugs(text);
  if (matched.length > 1) ambiguities.push('drug');
  const drug = matched.length === 1 ? matched[0]?.drug ?? null : null;
  const doseMentioned = DOSE.test(text);
  const doseCandidate = singleDose(numbers);
  if (doseCandidate.conflict) ambiguities.push('dose');
  const destinations: FastDestination[] = [];
  const missing: FastMissing[] = [];
  const wantsInfusion = INFUSION.test(text);

  if (TESTS.test(text)) destinations.push({ kind: 'tests', to: '/clinical-note?tab=mcdt', label: 'anion-gap' });
  if (THERAPY.test(text) && positive(text, THERAPY).length > 0) {
    // Patient data never goes in the address bar: the destination carries only the tab and the data travels in memory.
    destinations.push({ kind: 'therapy', to: '/clinical-note?tab=plan', label: 'therapy', handoff: buildNoteHandoff(query, { ageYears: ageValue, ageMonths: ageMonthsValue, weightKg: weightValue, allergens: allergens(text), ambiguities, negated,numericEntries }) });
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
  return { ...base, drug: drug ? { id: drug.id, name: drug.name } : null, weightKg: weightValue, ageYears: ageValue, ageMonths: ageMonthsValue, doseMentioned, dose: doseCandidate.dose, allergyMentions: allergens(text), negated, ambiguities, missing, destinations };
}
