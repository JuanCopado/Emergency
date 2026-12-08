/**
 * Direct access index (#209, first increment). Navigation only: it lists the 18 existing adult plan candidates,
 * the 131 existing canonical guides and the 196 existing procedure sheets, and ranks them for a free query.
 * It never diagnoses, computes, creates plans or changes any clinical state. Search terms are navigation aliases,
 * not a validated differential diagnosis.
 */
import titles from '../clinical-guides/titles.json';
import { canonicalGuides } from '../clinical-guides/canonical';
import { canonicalProcedures } from '../clinical-guides/procedures';
import { adultSources } from '../treatment-plans/adultPlanModel';
import { frequentCatalog } from '../treatment-plans/frequentCatalog';

export type GuideKind = 'cuadro' | 'soporte' | 'imagen' | 'procedimiento' | 'puerta';
export type Population = 'adulto' | 'pediatrico' | 'general';
export type DirectEntry =
  | { type: 'plan'; id: string; title: string; moduleId: string | null; population: 'adulto'; clinicalStatus: string; runtimeAllowed: false; terms: string }
  | { type: 'guide'; id: string; title: string; titles: { es: string; pt: string; en: string }; kind: GuideKind; population: Population; reviewStatus: 'green' | 'yellow' | 'red'; planKeys: string[]; terms: string }
  | { type: 'procedure'; id: string; title: string; family: string; population: Population; terms: string };

export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const IMAGE_GUIDES = new Set(['clinical-image-interpretation', 'musculoskeletal-xray', 'chest-xray', 'pocus-image', 'ecg-image',
  'blood-gas-image', 'skin-wound-image', 'ct-mri-screenshot', 'ophthalmology-image', 'other-clinical-image']);
/** Transversal therapies, tools and support techniques without a disease of their own (not counted as pathologies). */
const SUPPORT_GUIDES = new Set(['icu-sedation-analgesia-infusions', 'empiric-antibiotics', 'pediatric-emergency-medications',
  'pediatric-outpatient-medications', 'pediatric-iv-fluid-therapy', 'iv-antihypertensive-selection', 'oxygen-therapy-emergency',
  'high-flow-nasal-oxygen', 'noninvasive-ventilation', 'observation-discharge', 'medication-selection-safety',
  'vasoactive-inotrope-infusions', 'ecg-pocus-integration', 'pocus', 'clinical-scores-calculators',
  'clinical-note-diagnostic-support', 'pediatric-acute-respiratory-support']);
const GATE_GUIDES = new Set(['final-human-review-gate']);
const PEDIATRIC_GUIDES = new Set(['febrile-infant-0-90-days', 'bronchiolitis', 'croup']);

export function guideKind(id: string, format: string): GuideKind {
  if (IMAGE_GUIDES.has(id)) return 'imagen';
  if (GATE_GUIDES.has(id)) return 'puerta';
  if (format === 'procedure') return 'procedimiento';
  if (SUPPORT_GUIDES.has(id)) return 'soporte';
  return 'cuadro';
}
const guidePopulation = (id: string): Population => (id.startsWith('pediatric-') || PEDIATRIC_GUIDES.has(id) ? 'pediatrico' : 'general');

/** Symptom and synonym aliases (es/pt) attached to existing modules; non-exhaustive navigation terms. */
const MODULE_TERMS: Record<string, string> = {
  'acute-respiratory-failure': 'disnea dispneia insuficiencia respiratoria hipoxemia',
  'acute-severe-asthma': 'disnea dispneia asma broncoespasmo sibilancias',
  'pediatric-acute-asthma': 'disnea asma nino broncoespasmo',
  'copd-exacerbation': 'disnea epoc dpoc',
  'acute-heart-failure': 'disnea insuficiencia cardiaca edema pulmonar eap',
  'pulmonary-embolism': 'disnea dolor toracico tep tromboembolismo embolia',
  'tension-pneumothorax': 'disnea dolor toracico neumotorax pneumotorax',
  bronchiolitis: 'disnea bronquiolitis lactante', croup: 'estridor laringitis crup',
  'acute-coronary-syndrome': 'dolor toracico dor toracica sca iam infarto angina',
  'non-coronary-chest-pain': 'dolor toracico dor toracica',
  'acute-aortic-syndrome': 'dolor toracico diseccion aortica', 'cardiac-tamponade-pericardial-emergency': 'dolor toracico taponamiento pericarditis',
  'headache-sah': 'cefalea cefaleia migrana hemorragia subaracnoidea', 'spontaneous-intracerebral-hemorrhage': 'cefalea deficit focal hemorragia cerebral avc',
  'cns-infection': 'fiebre cefalea meningitis encefalitis', 'acute-ischemic-stroke': 'ictus avc deficit focal hemiparesia afasia codigo ictus',
  'sepsis-shock': 'fiebre febre sepsis hipotension shock choque', 'pediatric-sepsis': 'fiebre sepsis nino',
  'febrile-infant-0-90-days': 'fiebre lactante', 'emergency-infectious-diseases': 'fiebre diarrea vomitos neumonia gastroenteritis',
  'infective-endocarditis': 'fiebre endocarditis', 'status-epilepticus': 'convulsion convulsao crisis epileptica estatus',
  'pediatric-status-epilepticus': 'convulsion crisis epileptica nino', 'syncope-falls-frailty': 'sincope sincope desmayo caida',
  'adult-arrhythmias': 'palpitaciones taquicardia bradicardia arritmia sincope', 'pediatric-arrhythmias': 'palpitaciones taquicardia arritmia nino',
  'acute-abdomen': 'dolor abdominal dor abdominal abdomen agudo', 'acute-mesenteric-ischemia': 'dolor abdominal isquemia mesenterica',
  'abdominal-aortic-aneurysm': 'dolor abdominal dolor lumbar aneurisma', pancreatitis: 'dolor abdominal pancreatitis',
  'pediatric-abdominal-surgical-emergencies': 'dolor abdominal nino apendicitis invaginacion',
  'urologic-emergencies': 'disuria infeccion urinaria itu colico renal colica renal dolor lumbar', 'upper-gi-bleeding': 'hematemesis melenas hemorragia digestiva',
  'lower-gi-bleeding': 'rectorragia hematoquecia hemorragia digestiva', 'undifferentiated-shock': 'hipotension shock choque',
  'cardiogenic-shock': 'hipotension shock cardiogenico', 'pediatric-shock': 'hipotension shock nino',
  'altered-consciousness': 'confusion coma alteracion de la conciencia estupor', delirium: 'confusion agitacion delirium',
  'life-threatening-hemoptysis': 'hemoptisis hemoptise', 'acute-musculoskeletal-pain': 'dolor lumbar lumbalgia lombalgia dolor musculoesqueletico',
  'cauda-equina-conus-emergency': 'dolor lumbar retencion urinaria cauda equina', 'acute-spinal-cord-compression': 'dolor lumbar debilidad compresion medular',
  'pediatric-dehydration-shock': 'vomitos diarrea deshidratacion nino', anaphylaxis: 'anafilaxia alergia grave angioedema urticaria',
  'dermatology-severe': 'urticaria habones exantema lesiones cutaneas', toxicology: 'intoxicacion sobredosis envenenamiento',
  'pediatric-toxicology': 'intoxicacion nino', 'ophthalmology-emergencies': 'ojo rojo perdida de vision olho vermelho',
  'ent-emergencies': 'epistaxis odinofagia otalgia', 'major-burns': 'quemadura queimadura', 'pediatric-burns': 'quemadura nino',
  'diabetic-ketoacidosis-hhs': 'hiperglucemia cetoacidosis', 'pediatric-dka': 'hiperglucemia cetoacidosis nino',
  'endocrine-metabolic': 'hipoglucemia hipoglicemia', 'suicide-risk': 'ideacion suicida autolesion',
  'psychiatric-emergencies': 'agitacion psicosis ansiedad', 'obstetric-emergencies': 'gestante embarazo hemorragia obstetrica preeclampsia',
  'trauma-major-hemorrhage': 'trauma hemorragia politrauma', 'pediatric-major-trauma': 'trauma nino politrauma',
  'hypertensive-emergencies': 'hipertension crisis hipertensiva', 'electrolytes': 'potasio sodio electrolitos',
  'alcohol-withdrawal': 'abstinencia alcohol temblor', 'dvt': 'tvp trombosis venosa edema pierna',
};
/** Plan aliases (es/pt). Plans are adult-only candidates with their own narrower scope. */
const PLAN_TERMS: Record<string, string> = {
  'edema-agudo-pulmon': 'disnea eap insuficiencia cardiaca aguda edema pulmonar', 'embolia-pulmonar': 'tep tromboembolismo disnea dolor toracico',
  'neumonia-grave': 'neumonia pneumonia nac fiebre tos', 'sepsis-shock': 'sepsis shock septico fiebre hipotension',
  bradicardia: 'bradicardia bloqueo av sincope', 'ictus-isquemico': 'ictus avc deficit focal hemiparesia afasia codigo ictus',
  'asma-adulto': 'asma broncoespasmo disnea sibilancias', 'epoc-agudizado': 'epoc dpoc disnea',
  'nac-no-grave': 'neumonia pneumonia nac tos fiebre', 'cistitis-no-complicada': 'itu infeccion urinaria disuria cistite',
  'pielonefritis-estable': 'itu infeccion urinaria fiebre dolor lumbar', 'colico-renal': 'colico nefritico colica renal litiasis dolor lumbar lombar',
  'lumbalgia-aguda': 'dolor lumbar lumbago lombalgia', 'migrana-aguda': 'cefalea cefaleia migrana enxaqueca',
  'urticaria-aguda': 'habones prurito urticaria', 'anafilaxia-adulto': 'anafilaxia alergia grave angioedema',
  'hipoglucemia-adulto': 'hipoglucemia hipoglicemia', 'gastroenteritis-adulto': 'diarrea vomitos deshidratacion gastroenteritis',
};

const titleTable = titles as Record<string, string[]>;
const planModule = new Map<string, string | null>([
  ...adultSources.map(source => [source.key, (source.canonicalReference as { moduleId?: string } | null)?.moduleId ?? null] as const),
  ...frequentCatalog.map(item => [item.key, item.moduleId] as const),
]);

export const PLAN_ENTRIES: DirectEntry[] = [...adultSources, ...frequentCatalog].map(item => ({
  type: 'plan' as const, id: item.key, title: item.title, moduleId: planModule.get(item.key) ?? null, population: 'adulto' as const,
  clinicalStatus: 'CLINICALLY_PENDING', runtimeAllowed: false as const,
  terms: fold(`${item.title} ${item.key.replace(/-/g, ' ')} ${PLAN_TERMS[item.key] ?? ''}`),
}));

export const GUIDE_ENTRIES: DirectEntry[] = canonicalGuides.map(guide => {
  const localized = titleTable[guide.id] ?? [];
  return {
    type: 'guide' as const, id: guide.id, title: localized[0] ?? guide.title,
    titles: { es: localized[0] ?? guide.title, pt: localized[1] ?? guide.title, en: guide.title }, kind: guideKind(guide.id, guide.format),
    population: guidePopulation(guide.id), reviewStatus: guide.status,
    planKeys: PLAN_ENTRIES.filter(plan => plan.type === 'plan' && plan.moduleId === guide.id).map(plan => plan.id),
    terms: fold(`${localized.join(' ')} ${guide.title} ${guide.id.replace(/-/g, ' ')} ${MODULE_TERMS[guide.id] ?? ''}`),
  };
});

export const PROCEDURE_ENTRIES: DirectEntry[] = canonicalProcedures.map(procedure => ({
  type: 'procedure' as const, id: procedure.id, title: procedure.name, family: procedure.family,
  population: /PED/.test(procedure.level) ? 'pediatrico' as const : 'general' as const,
  terms: fold(`${procedure.name} ${procedure.id} ${procedure.family} ${procedure.aliases.join(' ')}`),
}));

export const DIRECT_INDEX: DirectEntry[] = [...PLAN_ENTRIES, ...GUIDE_ENTRIES, ...PROCEDURE_ENTRIES];

const TYPE_RANK = { plan: 0, guide: 1, procedure: 2 } as const;
const KIND_RANK: Record<GuideKind, number> = { cuadro: 0, soporte: 1, procedimiento: 2, imagen: 3, puerta: 4 };

export type PopulationFilter = 'todos' | 'adulto' | 'pediatrico';

/** Every query word must match (prefix of a word in the terms). Ranked by title match, then type, then kind. */
export function searchDirect(query: string, population: PopulationFilter = 'todos', index: DirectEntry[] = DIRECT_INDEX): DirectEntry[] {
  const words = fold(query).split(/\s+/).filter(word => word.length > 1);
  if (words.length === 0) return [];
  const hit = (text: string, word: string) => text.startsWith(word) || text.includes(` ${word}`) || text.includes(`-${word}`);
  return index
    .filter(entry => population === 'todos' || entry.population === 'general' || entry.population === population)
    .filter(entry => words.every(word => hit(entry.terms, word)))
    .map(entry => ({ entry, title: words.every(word => hit(fold(entry.title), word)) ? 0 : 1 }))
    .sort((a, b) => a.title - b.title || TYPE_RANK[a.entry.type] - TYPE_RANK[b.entry.type]
      || (a.entry.type === 'guide' && b.entry.type === 'guide' ? KIND_RANK[a.entry.kind] - KIND_RANK[b.entry.kind] : 0)
      || a.entry.title.localeCompare(b.entry.title, 'es'))
    .map(item => item.entry);
}

/** Coverage summary used by the inventory and its tests. */
export function coverage() {
  const guides = GUIDE_ENTRIES.filter((entry): entry is Extract<DirectEntry, { type: 'guide' }> => entry.type === 'guide');
  const byKind = guides.reduce<Record<GuideKind, number>>((acc, guide) => ({ ...acc, [guide.kind]: acc[guide.kind] + 1 }),
    { cuadro: 0, soporte: 0, imagen: 0, procedimiento: 0, puerta: 0 });
  const conditions = guides.filter(guide => guide.kind === 'cuadro');
  const plans = PLAN_ENTRIES.filter((entry): entry is Extract<DirectEntry, { type: 'plan' }> => entry.type === 'plan');
  return {
    guides: guides.length, plans: plans.length, procedures: PROCEDURE_ENTRIES.length, byKind,
    conditionsWithPlan: conditions.filter(guide => guide.planKeys.length > 0).map(guide => guide.id),
    conditionsGuideOnly: conditions.filter(guide => guide.planKeys.length === 0).map(guide => guide.id),
    plansWithoutCanonicalModule: plans.filter(plan => !plan.moduleId).map(plan => plan.id),
    plansWithMissingGuide: plans.filter(plan => plan.moduleId && !guides.some(guide => guide.id === plan.moduleId)).map(plan => plan.id),
  };
}
