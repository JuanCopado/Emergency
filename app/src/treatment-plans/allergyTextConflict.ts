/**
 * Acta F (propietario, 12/12/2026; origen PR238): the case text documents an allergy while the allergy selector says
 * «none». F1: when every written allergen is identified in the closed class table, only the affected lines (same drug or
 * same listed class) are held and the rest may continue. F2: a generic, ambiguous or unmapped mention holds every
 * treatment. Nothing is inferred outside the closed table; the table asserts family only, never cross-reactivity.
 */
import {emptyState} from '../clinical-note/integration/engine';
import {classesOf, sameListedClass} from '../clinical-note/integration/drugClasses';
import {reviewNoteMedication} from '../clinical-note/medicationReview';
import {episodePlanFacts} from './episodePlanFacts';

export type AllergyTextConflict = {
  /** Allergy literal as written in the case text. */
  literal: string;
  /** Allergen names read from the literal (reaction in parentheses removed). */
  allergens: string[];
  mode: 'selective' | 'all';
  /** Why every treatment is held: an unmapped mention (F2) or the owner's penicillin/cephalosporin decision. */
  reason: 'mapped' | 'unmapped' | 'penicillin-cephalosporin';
  /** Allergy written in the case text now (empty when the text no longer documents one). */
  written: string;
  /** Allergens documented earlier in this episode that the current text no longer names: still unresolved. */
  previous: string[];
  /** Some allergen documented earlier is no longer written (the text was edited or replaced): still unresolved. */
  edited: boolean;
  affected: {id: string; name: string}[];
};

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const LEAD = /^(?:alergias?|al[eé]rgic[oa]s?|antecedentes? de alergias?|allerg(?:y|ies|ic))\s*(?::\s*)?(?:(?:a|al|a los|a las|to)\s+)?/iu;

/** Allergen names of the written literal: one per line, «;», «,» or « y/e/o/and/or », without the reaction. */
export function allergenNames(literal: string): string[] {
  return literal.split(/\r?\n|;|,(?!\d)|\s(?:y|e|o|u|and|or)\s/iu)
    .map(part => part.replace(/\([^)]*\)/gu, ' ').replace(/[.:]+\s*$/u, '').trim().replace(LEAD, '').replace(/[.:]+\s*$/u, '').trim())
    .filter(Boolean);
}

/** The allergy written in the case text (empty when none, or when the text is an explicit general negation). */
export function writtenAllergy(caseText: string): string {
  if (!caseText.trim()) return '';
  const facts = episodePlanFacts({episodeId: 'standalone-plan', sourceRevision: 1, workspaceText: caseText, integration: emptyState(),
    age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: ''});
  return facts.values.allergy === 'none' ? '' : facts.allergies.trim();
}

const sameAllergen = (a: string, b: string) => fold(a) === fold(b);

/**
 * Owner decision (Dr. Copado, 12/12/2026, «Sí» to the open question of PR249): a written penicillin allergy with a cephalosporin in the plan is
 * handled as F2 (every treatment held). The closed class table still asserts the J01C family only; no cross-reactivity is inferred from it.
 */
const isCephalosporin = (drug: string) => /(?:^|[\s/+-])(?:cef|ceph)[a-z]/u.test(fold(drug)) || /cefalospor|cephalospor/u.test(fold(drug));

/** Allergens documented in this episode so far plus those written now, without repeats («; »-separated). */
export function rememberAllergens(seen: string, written: string): string {
  const names = allergenNames(seen);
  for (const name of allergenNames(written)) if (!names.some(known => sameAllergen(known, name))) names.push(name);
  return names.join('; ');
}

export function allergyTextConflict(caseText: string, lines: readonly {id: string; name: string; dose?: string; route?: string; timing?: string}[], remembered = ''): AllergyTextConflict | null {
  const written = writtenAllergy(caseText);
  const writtenNames = allergenNames(written);
  // Codex 7642583428 and Work 7649717524: editing or replacing the written allergy never lifts the retention of an
  // allergen documented earlier in the episode; every allergen seen stays in the conflict until it is reconciled.
  const previous = allergenNames(remembered).filter(name => !writtenNames.some(known => sameAllergen(known, name)));
  const literal = [written.trim(), previous.join('; ')].filter(Boolean).join('; ');
  const edited = previous.length > 0;
  if (!literal) return null;
  const allergens = [...writtenNames, ...previous];
  const mapped = allergens.length > 0 && allergens.every(name => classesOf(name).length > 0);
  const all = lines.map(({id, name}) => ({id, name}));
  if (!mapped) return {literal, written, previous, allergens, mode: 'all', reason: 'unmapped', edited, affected: all};
  const penicillin = allergens.some(name => classesOf(name).includes('penicillins'));
  if (penicillin && lines.some(line => isCephalosporin(line.name.split('·')[0] ?? ''))) {
    return {literal, written, previous, allergens, mode: 'all', reason: 'penicillin-cephalosporin', edited, affected: all};
  }
  const affected = lines.filter(line => {
    const drug = line.name.split('·')[0]?.trim() ?? '';
    const tokens = fold(drug).split(/[ /+-]/);
    if (allergens.some(name => sameListedClass(name, drug) || tokens.includes(fold(name)))) return true;
    const plan = ['se pauta', drug, line.dose ?? '', line.route ?? '', line.timing ?? ''].join(' ');
    return reviewNoteMedication({allergies: literal, meds: '', plan}).some(finding => finding.severity === 'alert');
  }).map(({id, name}) => ({id, name}));
  return {literal, written, previous, allergens, mode: 'selective', reason: 'mapped', edited, affected};
}

/** Value stored when the clinician confirms, after review, that there is no allergy to the written drug or class. */
export const confirmedAbsence = (literal: string) => 'confirmed-absent:' + fold(literal);
