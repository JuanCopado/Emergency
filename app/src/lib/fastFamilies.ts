/**
 * FAST clinical families from fast_10_families_claude_code.json, verified one by one against the repository.
 * Families backed by an accepted acute contract are answered inline by the existing acute calculator; the others
 * name their canonical module and state that no calculation contract is connected. Nothing here computes a dose.
 * EAP and STEMI drafts are not admitted: they are recognised only to be blocked.
 */
export type FastFamilyStatus = 'contract' | 'reference_only' | 'blocked_draft';
export type FastFamily = { id: string; name: string; status: FastFamilyStatus; terms: string[]; module?: string; owner?: string };

export const FAST_FAMILIES: FastFamily[] = [
  { id: 'FAM-03-ELECTROLYTES', name: 'Electrolitos', status: 'reference_only', module: 'renal-metabolic: electrolytes · potassium-emergencies · calcium-magnesium-emergencies',
    terms: ['hiperpotasemia', 'hipopotasemia', 'hiperkalemia', 'hypokalemia', 'hipercalcemia', 'hipocalcemia', 'hipomagnesemia', 'potasio', 'cloruro potasico', 'gluconato calcico', 'sulfato de magnesio'] },
  { id: 'FAM-05-HYPERTENSIVE-IV', name: 'Emergencia hipertensiva IV', status: 'reference_only', module: 'iv-antihypertensive-reference + fichas CARDIO',
    terms: ['emergencia hipertensiva', 'crisis hipertensiva', 'hypertensive emergency', 'labetalol', 'urapidil', 'nicardipino', 'nitroprusiato', 'clevidipino'] },
  { id: 'FAM-06-SEPSIS-SSTI-TETANUS', name: 'Sepsis / partes blandas / tétanos', status: 'reference_only', module: 'empiric-antibiotics · emergency-infectious-diseases · soft-tissue-infections',
    terms: ['sepsis', 'shock septico', 'celulitis', 'fascitis necrotizante', 'tetanos', 'tetanus', 'antibiotico empirico', 'empiric antibiotic'] },
  { id: 'FAM-07-PEDIATRICS-ACUTE-DISCHARGE', name: 'Pediatría aguda y alta', status: 'reference_only', module: 'pediatric-emergency-medications · pediatric-outpatient-medications',
    terms: ['pediatrico', 'pediatria', 'pediatric', 'lactante', 'neonato'] },
  { id: 'FAM-08-TOXICOLOGY-ANTIDOTES', name: 'Toxicología y antídotos', status: 'reference_only', module: 'toxicology',
    terms: ['intoxicacion', 'sobredosis', 'antidoto', 'overdose', 'poisoning', 'antidote', 'naloxona', 'flumazenilo', 'acetilcisteina'] },
  { id: 'FAM-09-EAP-ACUTE-PULMONARY-EDEMA', name: 'Edema agudo de pulmón', status: 'blocked_draft',
    terms: ['edema agudo de pulmon', 'edema pulmonar agudo', 'acute pulmonary edema', 'eap'] },
  { id: 'FAM-10-IAMCEST-STEMI-ACUTE', name: 'IAMCEST', status: 'blocked_draft',
    terms: ['iamcest', 'stemi', 'infarto con elevacion', 'fibrinolisis', 'tenecteplasa'] },
];

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const NEGATION = /(?:^|[\s,;:(])(?:sin|no|not|without|sem|ni)\s+(?:\S+\s+){0,2}$/;

function present(text: string, term: string): boolean {
  let from = 0;
  for (;;) {
    const at = text.indexOf(term, from);
    if (at < 0) return false;
    const before = text.slice(Math.max(0, at - 30), at);
    const edge = (at === 0 || !/[a-z0-9]/.test(text[at - 1] ?? '')) && !/[a-z0-9]/.test(text[at + term.length] ?? '');
    if (edge && !NEGATION.test(before)) return true;
    from = at + term.length;
  }
}

/** Families named by the text; a negated term never matches. */
export function matchFastFamilies(query: string): FastFamily[] {
  const text = fold(query);
  if (!text.trim()) return [];
  return FAST_FAMILIES.filter(family => family.terms.some(term => present(text, term)));
}
