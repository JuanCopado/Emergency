import type {ClinicalDecimal} from './clinicalNumber';
import type { CaseHandoff } from './caseMemory';

type Facts = {numericEntries?:Record<string,ClinicalDecimal>; ageYears: number | null; ageMonths: number | null; weightKg: number | null; allergens: string[]; ambiguities: string[]; negated: string[] };

/**
 * What the physician already wrote in FAST that the note would otherwise ask for again. Only what the text states:
 * age in the unit it was written, a single non-conflicting weight and named allergens (for review, never a confirmed
 * fact). It travels through memory (caseMemory), never through the URL.
 */
export function buildNoteHandoff(query: string, facts: Facts): Extract<CaseHandoff, { target: 'note' }> {
  const blocked = (key: 'age' | 'weight') => facts.ambiguities.includes(key) || facts.negated.includes(key);
  const handoff: Extract<CaseHandoff, { target: 'note' }> = { target: 'note', query,...(facts.numericEntries?{numericEntries:facts.numericEntries}:{}), allergens: facts.allergens.slice(0, 5) };
  if (!blocked('age')) {
    if (facts.ageMonths !== null) handoff.age = { value: facts.ageMonths, unit: 'months' };
    else if (facts.ageYears !== null) handoff.age = { value: facts.ageYears, unit: 'years' };
  }
  if (!blocked('weight') && facts.weightKg !== null) handoff.weightKg = facts.weightKg;
  return handoff;
}
