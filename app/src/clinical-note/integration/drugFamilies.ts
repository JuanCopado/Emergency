/**
 * Drug families used ONLY to surface an allergy-versus-drug discrepancy for the physician; never to decide, suppress or convert.
 * Source (verified 2026-12-01): WHO Collaborating Centre for Drug Statistics Methodology, ATC/DDD Index, group J01C
 * «Beta-lactam antibacterials, penicillins» (J01CA, J01CE, J01CF, J01CR; page last updated 2026-01-20),
 * https://atcddd.fhi.no/atc_ddd_index/?code=J01C . Names below are those listed in J01CA, J01CE, J01CF and J01CR, written
 * in their Spanish/Portuguese spelling (orthographic variants of the same INN). Cephalosporins and other beta-lactams (J01D) are NOT included:
 * cross-reactivity outside the penicillin group is a clinical question and is not decided here.
 * Owner approval of this table: «SÍ» on 2026-12-01 (conditional on a verified source). Not a clinical validation.
 */
export type DrugFamily = { id: string; source: string; aliases: readonly string[]; members: readonly string[] };

const PENICILLIN_MEMBERS = [
  // J01CA extended spectrum (names confirmed on the WHO index page)
  'ampicilina', 'pivampicilina', 'carbenicilina', 'amoxicilina', 'carindacilina', 'bacampicilina', 'epicilina', 'pivmecilinam', 'azlocilina', 'mezlocilina',
  'mecilinam', 'piperacilina', 'ticarcilina', 'metampicilina', 'talampicilina', 'sulbenicilina', 'temocilina', 'hetacilina', 'aspoxicilina',
  // J01CE beta-lactamase sensitive (only the entries read from the page: benzylpenicillin, phenoxymethylpenicillin, propicillin, azidocillin)
  'bencilpenicilina', 'benzilpenicilina', 'fenoximetilpenicilina', 'propicilina', 'azidocilina',
  // J01CF beta-lactamase resistant
  'dicloxacilina', 'cloxacilina', 'meticilina', 'oxacilina', 'flucloxacilina', 'nafcilina',
  // J01CR 04 is a single substance
  'sultamicilina',
] as const;

export const DRUG_FAMILIES: readonly DrugFamily[] = [
  { id: 'penicillins', source: 'WHO ATC/DDD Index J01C (updated 2026-01-20)', aliases: ['penicilina', 'penicilinas', 'penicillin', 'penicillins'], members: PENICILLIN_MEMBERS },
];

/** Family named by an allergen token (e.g. «penicilinas»), or null. A drug name is never expanded: only a family label is. */
export function familyOfAllergen(token: string): DrugFamily | null {
  return DRUG_FAMILIES.find(family => family.aliases.includes(token)) ?? null;
}
