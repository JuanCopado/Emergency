// Single FAST resolver (text now, voice later feeds the same function).
// It only routes: it detects the intent and the entities the physician wrote, lists what is missing and
// offers destinations. It never computes a dose, never picks a product or a concentration, and never
// opens a destination by itself. Every number is calculated by the existing engines on the destination.
import { drugs, isWeightBased } from '../data';
import procedures from '../data/generatedProcedures.json';
import type { Drug } from '../data/schema';

export type FastKind = 'infusion' | 'drug' | 'therapy' | 'tests' | 'procedure' | 'search';
export type FastMissing = 'weight' | 'drug' | 'diagnosis';
export type FastAmbiguity = 'drug' | 'weight' | 'age';
export type FastDestination = { kind: FastKind; to: string; label: string };
export type FastResolution = {
  query: string;
  empty: boolean;
  drug: { id: string; name: string } | null;
  weightKg: number | null;
  ageYears: number | null;
  /** True when a dose-like quantity is written. It is shown but never applied. */
  doseMentioned: boolean;
  negated: string[];
  ambiguities: FastAmbiguity[];
  missing: FastMissing[];
  destinations: FastDestination[];
};

export const FAST_MAX_LENGTH = 400;

type ProcedureRow = { id: string; name: string; aliases?: string[] };
const PROCEDURES: ProcedureRow[] = procedures;

export function normalizeFast(value: string): string {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
}

const NEGATION = /\b(?:no|sin|sem|nao|not|without|niega|denies|deny)(?:\s+\w+){0,3}\s*$/;
/** Bounded recognition, as in the clinical service: an entity under a nearby negation is never positive. */
function negatedAt(text: string, start: number): boolean {
  const prefix = text.slice(0, start).split(/[,;.\n]|\bsino\b/).pop() ?? '';
  return NEGATION.test(prefix);
}

function positive(text: string, pattern: RegExp): RegExpMatchArray[] {
  return [...text.matchAll(new RegExp(pattern.source, 'gu'))].filter(m => !negatedAt(text, m.index ?? 0));
}

function singleNumber(text: string, pattern: RegExp): { value: number | null; conflict: boolean; negated: boolean } {
  const all = [...text.matchAll(new RegExp(pattern.source, 'gu'))];
  const live = all.filter(m => !negatedAt(text, m.index ?? 0));
  const values = new Set(live.map(m => Number((m[1] ?? '').replace(',', '.'))));
  return { value: values.size === 1 ? [...values][0] ?? null : null, conflict: values.size > 1, negated: all.length > live.length };
}

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findDrugs(text: string): { drug: Drug; start: number }[] {
  const found = new Map<string, { drug: Drug; start: number }>();
  for (const drug of drugs) {
    for (const label of [drug.name, drug.id, ...drug.synonyms]) {
      const name = normalizeFast(label);
      if (name.length < 4) continue;
      const m = positive(text, new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, 'u'))[0];
      if (m) { found.set(drug.id, { drug, start: m.index ?? 0 }); break; }
    }
  }
  return [...found.values()];
}

const TESTS = /\b(?:anion gap|hiato anionico|brecha anionica|anion-gap)\b|阴离子间隙/;
const INFUSION = /\b(?:perfusion|perfusao|infusion|infusao|ml\/h)\b|输注|泵注/;
const THERAPY = /\b(?:eap|edema agudo (?:de )?pulmon|pulmonary edema|acute heart failure|stemi|iamcest|iam (?:con )?elevacion|bav completo|bloqueo av completo|complete (?:av|heart) block|isoprenalina|isoprenaline|isoproterenol|aleudrina)\b/;
const DOSE = /\d+(?:[.,]\d+)?\s*(?:mcg|µg|μg|ug|mg|g|ml|u|ui)\s*\/\s*(?:kg|min|h|hora)|\d+(?:[.,]\d+)?\s*(?:mcg|µg|μg|mg)\b/;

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
  const text = normalizeFast(query);
  const base: FastResolution = { query, empty: !text, drug: null, weightKg: null, ageYears: null, doseMentioned: false, negated: [], ambiguities: [], missing: [], destinations: [] };
  if (!text) return base;

  const negated: string[] = [];
  const weight = singleNumber(text, /(?<![\p{L}\p{N}.,])(\d{1,3}(?:[.,]\d+)?)\s*kg(?![\p{L}\p{N}])/u);
  const age = singleNumber(text, /(?<![\p{L}\p{N}.,])(\d{1,3}(?:[.,]\d+)?)\s*(?:anos|years?|yrs?|岁)/u);
  const ageValue = age.value !== null && age.value >= 0 && age.value <= 130 ? age.value : null;
  const weightValue = weight.value !== null && weight.value > 0 && weight.value <= 1000 ? weight.value : null;
  if (weight.negated) negated.push('weight');
  if (age.negated) negated.push('age');
  const ambiguities: FastAmbiguity[] = [];
  if (weight.conflict) ambiguities.push('weight');
  if (age.conflict) ambiguities.push('age');

  const matched = findDrugs(text);
  if (matched.length > 1) ambiguities.push('drug');
  const drug = matched.length === 1 ? matched[0]?.drug ?? null : null;
  const doseMentioned = DOSE.test(text);
  const destinations: FastDestination[] = [];
  const missing: FastMissing[] = [];
  const wantsInfusion = INFUSION.test(text);

  if (TESTS.test(text)) destinations.push({ kind: 'tests', to: '/clinical-note?tab=mcdt', label: 'anion-gap' });
  if (THERAPY.test(text) && positive(text, THERAPY).length > 0) {
    destinations.push({ kind: 'therapy', to: `/clinical-note?tab=plan&fast=${encodeURIComponent(query)}`, label: 'therapy' });
  }
  if (drug) {
    const params = new URLSearchParams({ drug: drug.id });
    if (weightValue !== null && !ambiguities.includes('weight')) params.set('weight', String(weightValue));
    if (wantsInfusion) {
      destinations.unshift({ kind: 'infusion', to: `/calculator?${params}`, label: drug.name });
      if (isWeightBased(drug) && (weightValue === null || ambiguities.includes('weight'))) missing.push('weight');
    } else {
      destinations.push({ kind: 'drug', to: `/drugs/${drug.id}`, label: drug.name });
      destinations.push({ kind: 'infusion', to: `/calculator?${params}`, label: drug.name });
    }
  } else if (wantsInfusion && !matched.length) {
    missing.push('drug');
  }
  for (const row of procedureMatches(text)) destinations.push({ kind: 'procedure', to: `/procedures/${row.id}`, label: row.name });
  if (!destinations.length) destinations.push({ kind: 'search', to: `/drugs?q=${encodeURIComponent(query)}`, label: query });
  return { ...base, drug: drug ? { id: drug.id, name: drug.name } : null, weightKg: weightValue, ageYears: ageValue, doseMentioned, negated, ambiguities, missing, destinations };
}
