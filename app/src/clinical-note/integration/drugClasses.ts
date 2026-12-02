/**
 * Closed table of drug classes used ONLY to cross-check a recorded allergy against a drug named elsewhere in the same
 * episode (for example an allergy to "penicillins" and a documented course of amoxicillin).
 * Approved in principle by the owner on 2026-12-01 (decision 1 of CLAUDE_MOTOR_NOTAS_RESULTADO.md) on the condition that
 * every class carries a source and a review status. The table never decides anything: a match raises an alert for the
 * clinician, never confirms, downgrades or discards an allergy, and nothing outside this list is inferred.
 *
 * `family` and `crossReactivity` are DIFFERENT claims (Antigravity P3, 2026-12-02): belonging to the same pharmacological
 * family (an ATC grouping) does not demonstrate clinical cross-reactivity. Every entry here only asserts `family`;
 * `crossReactivity` stays 'not-asserted' until a clinically reviewed source is attached and the owner approves it.
 * Candidate classes that are NOT active (for example metamizole, ATC N02BB02, a pyrazolone and not an M01A NSAID) are kept
 * in clinical/references/drug-class-candidates-inactive.md and are deliberately absent from this table.
 */
export type DrugClass = {
  id: string;
  /** Names under which the CLASS itself is written in an allergy entry (folded, no accents). */
  classNames: readonly string[];
  /** Member drugs (folded INN names, singular). */
  members: readonly string[];
  /** What the grouping asserts: only the pharmacological family (ATC). */
  relation: 'pharmacological-family';
  /** Demonstrated cross-reactivity is a separate, reviewed claim: not asserted by this table. */
  crossReactivity: 'not-asserted';
  source: string;
  reviewStatus: 'draft-pending-clinical-review';
};

/**
 * Names listed in ATC J01CA, J01CE, J01CF and J01CR, read on the WHO Collaborating Centre ATC/DDD Index page (updated 2026-01-20,
 * https://atcddd.fhi.no/atc_ddd_index/?code=J01C) on 2026-12-01, in their es/pt spelling. Cephalosporins and other beta-lactams (J01D) are
 * NOT members: cross-reactivity outside the group is a clinical question this table does not decide.
 */
const PENICILLIN_J01C = [
  'ampicilina', 'pivampicilina', 'carbenicilina', 'amoxicilina', 'carindacilina', 'bacampicilina', 'epicilina', 'pivmecilinam', 'azlocilina', 'mezlocilina',
  'mecilinam', 'piperacilina', 'ticarcilina', 'metampicilina', 'talampicilina', 'sulbenicilina', 'temocilina', 'hetacilina', 'aspoxicilina',
  'bencilpenicilina', 'benzilpenicilina', 'fenoximetilpenicilina', 'propicilina', 'azidocilina',
  'dicloxacilina', 'cloxacilina', 'meticilina', 'oxacilina', 'flucloxacilina', 'nafcilina', 'sultamicilina',
] as const;

export const DRUG_CLASSES: readonly DrugClass[] = [
  {
    id: 'penicillins',
    classNames: ['penicilina', 'penicilinas', 'penicillin', 'penicillins', 'betalactamicos penicilinicos'],
    members: [...PENICILLIN_J01C, 'penicilina', 'amoxicilina/clavulanico', 'amoxicilina/acido clavulanico', 'piperacilina/tazobactam', 'amoxicillin', 'ampicillin'],
    relation: 'pharmacological-family', crossReactivity: 'not-asserted',
    source: 'WHO ATC/DDD Index, group J01C (beta-lactam antibacterials, penicillins), page updated 2026-01-20; member names read on 2026-12-01. Combination names (clavulanic acid, tazobactam) and English spellings: not re-checked on the index (No verificado)',
    reviewStatus: 'draft-pending-clinical-review',
  },
];

const strip = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const memberOf = (cls: DrugClass, name: string) => {
  const folded = strip(name);
  return cls.classNames.includes(folded) || cls.members.some(member => member === folded || folded.split(/[ /+-]/).includes(member));
};

/** Classes a written drug or class name belongs to (empty when it is not in the closed table). */
export const classesOf = (name: string): string[] => DRUG_CLASSES.filter(cls => memberOf(cls, name)).map(cls => cls.id);

/** True when both names are in the same listed class. Identical names are handled by the caller, not here. */
export const sameListedClass = (a: string, b: string): boolean => {
  const first = classesOf(a);
  return first.length > 0 && classesOf(b).some(id => first.includes(id));
};
