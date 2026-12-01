/**
 * Closed table of drug classes used ONLY to cross-check a recorded allergy against a drug named elsewhere in the same
 * episode (for example an allergy to "penicillins" and a documented course of amoxicillin).
 * Approved in principle by the owner on 2026-12-01 (decision 1 of CLAUDE_MOTOR_NOTAS_RESULTADO.md) on the condition that
 * every class carries a source and a review status. The table never decides anything: a match raises an alert for the
 * clinician, never confirms, downgrades or discards an allergy, and nothing outside this list is inferred.
 */
export type DrugClass = {
  id: string;
  /** Names under which the CLASS itself is written in an allergy entry (folded, no accents). */
  classNames: readonly string[];
  /** Member drugs (folded INN names, singular). */
  members: readonly string[];
  source: string;
  reviewStatus: 'draft-pending-clinical-review';
};

export const DRUG_CLASSES: readonly DrugClass[] = [
  {
    id: 'penicillins',
    classNames: ['penicilina', 'penicilinas', 'penicillin', 'penicillins', 'betalactamicos penicilinicos'],
    members: ['penicilina', 'benzilpenicilina', 'bencilpenicilina', 'fenoximetilpenicilina', 'amoxicilina', 'ampicilina', 'flucloxacilina', 'cloxacilina',
      'piperacilina', 'amoxicilina/clavulanico', 'amoxicilina/acido clavulanico', 'piperacilina/tazobactam', 'amoxicillin', 'ampicillin'],
    source: 'WHO ATC classification, group J01C (beta-lactam antibacterials, penicillins); wording not re-checked online in this session (No verificado)',
    reviewStatus: 'draft-pending-clinical-review',
  },
];

const strip = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const memberOf = (cls: DrugClass, name: string) => {
  const folded = strip(name);
  return cls.classNames.includes(folded) || cls.members.some(member => member === folded || folded.split(/[ /]/).includes(member));
};

/** Classes a written drug or class name belongs to (empty when it is not in the closed table). */
export const classesOf = (name: string): string[] => DRUG_CLASSES.filter(cls => memberOf(cls, name)).map(cls => cls.id);

/** True when both names are in the same listed class. Identical names are handled by the caller, not here. */
export const sameListedClass = (a: string, b: string): boolean => {
  const first = classesOf(a);
  return first.length > 0 && classesOf(b).some(id => first.includes(id));
};
