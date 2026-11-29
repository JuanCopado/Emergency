import { pediatricCatalog } from '../pediatrics/catalog';

/**
 * Existing calculators that FAST can open inline, matched by name only. A match never fills a dose and never
 * decides indication: the opened screen keeps its own inputs, confirmations and blocks.
 */
export type InlineScore = { id: string; name: string };
export type InlinePediatric = { id: string; name: string };

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const NEGATION = /(?:^|[\s,;:(])(?:sin|no|not|without|sem|ni)\s+(?:\S+\s+){0,2}$/;

export function termPresent(text: string, term: string): boolean {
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

// Ids verified against the clinical-scores catalogue (/api/clinical-scores/catalog).
const SCORES: (InlineScore & { terms: string[] })[] = [
  { id: 'news2', name: 'NEWS2', terms: ['news2', 'news 2'] },
  { id: 'sofa', name: 'SOFA', terms: ['sofa'] },
  { id: 'sofa-2', name: 'SOFA-2', terms: ['sofa-2', 'sofa 2'] },
  { id: 'heart', name: 'HEART Score', terms: ['heart score', 'score heart', 'escala heart', 'heart-score'] },
  { id: 'grace-2', name: 'GRACE 2.0', terms: ['grace', 'grace 2', 'grace 2.0', 'grace-2'] },
  { id: 'wells-pe', name: 'Wells PE', terms: ['wells', 'wells pe', 'wells tep', 'wells embolia'] },
  { id: 'wells-dvt', name: 'Wells DVT', terms: ['wells', 'wells dvt', 'wells tvp', 'wells trombosis'] },
  { id: 'perc', name: 'PERC', terms: ['perc'] },
  { id: 'years-pe', name: 'YEARS', terms: ['years', 'years pe', 'years tep'] },
  { id: 'glasgow-blatchford', name: 'Glasgow-Blatchford', terms: ['blatchford', 'glasgow-blatchford', 'glasgow blatchford'] },
  { id: 'curb65', name: 'CURB-65', terms: ['curb65', 'curb-65', 'curb 65'] },
  { id: 'nihss', name: 'NIHSS', terms: ['nihss'] },
  { id: 'glasgow-coma', name: 'Glasgow Coma Scale', terms: ['glasgow coma', 'gcs', 'escala de glasgow', 'escala de coma de glasgow'] },
];

export function matchScores(query: string): InlineScore[] {
  const text = fold(query);
  if (!text.trim()) return [];
  const hits = SCORES.filter(score => score.terms.some(term => termPresent(text, term)));
  // "sofa-2" is also a hit for the bare term "sofa": keep only the specific score then.
  return hits.filter(score => !(score.id === 'sofa' && hits.some(other => other.id === 'sofa-2'))).map(({ id, name }) => ({ id, name }));
}

// Spanish/Portuguese international non-proprietary names of the bundled pediatric catalogue (English ids).
export const PEDIATRIC_ALIASES: Record<string, string[]> = {
  albendazole: ['albendazol'], amoxicillin: ['amoxicilina'], 'amoxicillin-clavulanate': ['amoxicilina clavulanico', 'amoxicilina-clavulanico', 'amoxicilina clavulanato', 'amoxicilina e acido clavulanico'],
  azithromycin: ['azitromicina'], 'budesonide-formoterol': ['budesonida formoterol'], cefalexin: ['cefalexina'], cetirizine: ['cetirizina'], chloramphenicol: ['cloranfenicol'],
  ciclesonide: ['ciclesonida'], ciprofloxacin: ['ciprofloxacino'], 'ciprofloxacin-dexamethasone': ['ciprofloxacino dexametasona'], clarithromycin: ['claritromicina'],
  clindamycin: ['clindamicina'], clotrimazole: ['clotrimazol'], desloratadine: ['desloratadina'], dexamethasone: ['dexametasona'], dimeticone: ['dimeticona'],
  'docusate-sodium': ['docusato'], epinephrine: ['adrenalina', 'epinefrina'], fexofenadine: ['fexofenadina'], 'fluticasone-propionate': ['fluticasona'],
  hydrocortisone: ['hidrocortisona'], ibuprofen: ['ibuprofeno'], ivermectin: ['ivermectina'], ketotifen: ['ketotifeno'], lactulose: ['lactulosa'], loratadine: ['loratadina'],
  'low-osmolarity-oral-rehydration-solution': ['rehidratacion oral', 'solucion de rehidratacion oral', 'reidratacao oral'], 'macrogol-3350-electrolytes': ['macrogol'],
  mebendazole: ['mebendazol'], 'methylprednisolone-aceponate': ['metilprednisolona aceponato'], 'mometasone-furoate': ['mometasona'], mupirocin: ['mupirocina'],
  nitrofurantoin: ['nitrofurantoina'], olopatadine: ['olopatadina'], permethrin: ['permetrina'], 'phenazone-lidocaine': ['fenazona lidocaina'],
  phenoxymethylpenicillin: ['fenoximetilpenicilina', 'penicilina v'], praziquantel: ['prazicuantel'], prednisolone: ['prednisolona'], 'pyrantel-pamoate': ['pirantel'],
  trimethoprim: ['trimetoprima', 'trimetoprim'], 'trimethoprim-sulfamethoxazole': ['cotrimoxazol', 'trimetoprima sulfametoxazol', 'trimetoprim sulfametoxazol'],
  'azelastine-fluticasone-propionate': ['azelastina fluticasona'],
};

export function matchPediatricDrugs(query: string): InlinePediatric[] {
  const text = fold(query);
  if (!text.trim()) return [];
  const hits = pediatricCatalog.drugs.filter(drug => {
    const terms = [drug.id.replace(/-/g, ' '), fold(drug.name), ...(PEDIATRIC_ALIASES[drug.id] ?? [])];
    return terms.some(term => term.length >= 5 && termPresent(text, term));
  });
  // A combination that matched replaces its single component ("amoxicilina clavulanico" vs "amoxicilina").
  return hits.filter(drug => !hits.some(other => other.id !== drug.id && other.id.startsWith(`${drug.id}-`)))
    .map(drug => ({ id: drug.id, name: drug.name }));
}
