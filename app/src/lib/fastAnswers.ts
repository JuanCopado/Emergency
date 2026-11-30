// One entry point for FAST direct answers: which admitted score or formula the text asks for, and what it states.
import { FORMULA_RULES, SCORE_RULES, extractByRules } from './fastFieldRules';
import { detectAnswerScores, extractParams, negatedAt, type AnswerScoreId, type Extraction } from './fastScoreText';
import { normalizeFast } from './fastResolver';

export type AnswerKind = 'score' | 'formula';
export type AnswerRef = { kind: AnswerKind; id: string };

const LEGACY: AnswerScoreId[] = ['news2', 'curb65', 'glasgow-coma'];
export const MAX_ANSWERS = 3;

const SCORE_NAMES: Record<string, string[]> = {
  sofa: ['sofa', 'disfuncion organica', 'fallo multiorganico', 'organ dysfunction', 'disfuncao organica', '器官功能障碍'],
  'sofa-2': ['sofa-2', 'sofa 2'],
  heart: ['heart score', 'score heart', 'escala heart', 'heart-score', 'major adverse cardiac events', 'riesgo de eventos cardiacos mayores', '心脏事件风险评分'],
  'wells-pe': ['wells pe', 'wells tep', 'wells embolia', 'probabilidad de tep', 'pulmonary embolism probability', 'probabilidade de tep', '肺栓塞概率'],
  'wells-dvt': ['wells dvt', 'wells tvp', 'wells trombosis', 'probabilidad de tvp', 'dvt probability', 'probabilidade de tvp', '深静脉血栓概率'],
  perc: ['perc', 'descartar tep', 'rule out pe', '排除肺栓塞'],
  'grace-2': ['grace', 'grace 2', 'grace 2.0', 'grace-2', 'grace score', 'riesgo de muerte en sca', 'mortalidad hospitalaria en sca', 'acute coronary syndrome risk', 'risco de morte na sca', '急性冠脉综合征风险'],
  'years-pe': ['years pe', 'years tep', 'years algorithm', 'algoritmo years', 'years score', 'criterios years', 'years-pe', 'years 算法'],
  'glasgow-blatchford': ['blatchford', 'glasgow-blatchford', 'glasgow blatchford', 'hemorragia digestiva alta', 'upper gi bleed', 'upper gastrointestinal bleeding', 'hemorragia digestiva alta', '上消化道出血'],
  nihss: ['nihss', 'nih stroke scale', 'escala nihss', 'escala de ictus nih', 'escala de ictus', 'stroke scale', '美国国立卫生研究院卒中量表'],
};

const FORMULA_NAMES: Record<string, string[]> = {
  'anion-gap': ['hiato anionico', 'brecha anionica', 'anion gap', 'anion-gap', 'lacuna anionica', 'intervalo anionico', '阴离子间隙'],
  'albumin-corrected-anion-gap': ['hiato anionico corregido', 'anion gap corregido', 'corrected anion gap', 'albumin corrected anion gap', 'hiato anionico corrigido', '校正阴离子间隙'],
  'delta-ratio': ['delta ratio', 'delta gap', 'relacion delta', 'razao delta', 'delta-delta', '德尔塔比值'],
  'corrected-sodium-glucose': ['sodio corregido', 'corrected sodium', 'sodio corrigido', '校正钠'],
  'calculated-osmolality': ['osmolaridad', 'osmolalidad', 'osmolality', 'osmolaridade', '渗透压'],
  'effective-osmolality': ['osmolalidad efectiva', 'osmolaridad efectiva', 'effective osmolality', 'osmolaridade efetiva', '有效渗透压'],
  'corrected-calcium': ['calcio corregido', 'corrected calcium', 'calcio corrigido', '校正钙'],
  'winter-pco2': ['winter', 'pco2 esperada', 'pco2 esperado', 'expected pco2', 'compensacion respiratoria', '温特'],
  'cockcroft-gault': ['cockcroft', 'cockcroft-gault', 'aclaramiento de creatinina', 'clearance de creatinina', 'creatinine clearance', 'depuracao de creatinina', '肌酐清除率', 'funcion renal', 'renal function', 'funcao renal', '肾功能'],
  'ckd-epi-2021': ['ckd-epi', 'ckd epi', 'egfr', 'tfge', 'filtrado glomerular', 'glomerular filtration', 'filtracao glomerular', '肾小球滤过率', 'funcion renal', 'renal function', 'funcao renal', '肾功能'],
  'qtc-bazett': ['qtc', 'qt corregido', 'corrected qt', 'qt corrigido', 'bazett', '校正qt'],
  'qtc-fridericia': ['qtc', 'qt corregido', 'corrected qt', 'qt corrigido', 'fridericia', '校正qt'],
  'pao2-fio2': ['pafi', 'pao2/fio2', 'pao2 fio2', 'relacion pao2 fio2', '氧合指数'],
  'aa-gradient': ['gradiente a-a', 'gradiente alveolo-arterial', 'gradiente alveolo arterial', 'a-a gradient', 'aa gradient', 'alveolar-arterial', '肺泡-动脉氧分压差'],
  'free-water-deficit': ['deficit de agua libre', 'free water deficit', 'deficit de agua livre', '自由水缺失'],
  'bedside-schwartz': ['schwartz', 'bedside schwartz'],
};

function named(text: string, terms: string[]): boolean {
  return terms.some(term => {
    const edgeBefore = /[a-z0-9]/.test(term[0] ?? '');
    const edgeAfter = /[a-z0-9]/.test(term[term.length - 1] ?? '');
    let from = 0;
    for (;;) {
      const at = text.indexOf(term, from);
      if (at < 0) return false;
      const before = !edgeBefore || !/[a-z0-9]/.test(text[at - 1] ?? '');
      const after = !edgeAfter || !/[a-z0-9]/.test(text[at + term.length] ?? '');
      if (before && after && !negatedAt(text, at)) return true;
      from = at + term.length;
    }
  });
}

/** Only one of the pair that share a name ("qtc" asks for both), never a specific one when the text names a specific one. */
function formulaHits(text: string): string[] {
  const hits = Object.keys(FORMULA_NAMES).filter(id => named(text, FORMULA_NAMES[id] ?? []));
  const drop = new Set<string>();
  if (hits.includes('albumin-corrected-anion-gap')) drop.add('anion-gap');
  if (hits.includes('effective-osmolality')) drop.add('calculated-osmolality');
  if (named(text, ['bazett']) && !named(text, ['fridericia'])) drop.add('qtc-fridericia');
  if (named(text, ['fridericia']) && !named(text, ['bazett'])) drop.add('qtc-bazett');
  if (named(text, ['cockcroft', 'cockcroft-gault', 'aclaramiento de creatinina', 'clearance de creatinina', 'creatinine clearance', 'depuracao de creatinina', '肌酐清除率']) && !named(text, ['ckd-epi', 'ckd epi', 'egfr', 'tfge', 'filtrado glomerular', 'glomerular filtration', 'filtracao glomerular', '肾小球滤过率'])) drop.add('ckd-epi-2021');
  if (named(text, ['ckd-epi', 'ckd epi', 'egfr', 'tfge', 'filtrado glomerular', 'glomerular filtration', 'filtracao glomerular', '肾小球滤过率']) && !named(text, ['cockcroft', 'cockcroft-gault', 'aclaramiento de creatinina', 'clearance de creatinina', 'creatinine clearance', 'depuracao de creatinina', '肌酐清除率'])) drop.add('cockcroft-gault');
  return hits.filter(id => !drop.has(id));
}

export function extractAnswer(ref: AnswerRef, text: string): Extraction {
  if (ref.kind === 'score' && (LEGACY as string[]).includes(ref.id)) return extractParams(ref.id as AnswerScoreId, text);
  const rules = (ref.kind === 'score' ? SCORE_RULES : FORMULA_RULES)[ref.id];
  return rules ? extractByRules(rules, text) : { values: {}, ambiguities: [], unitNotes: [] };
}

export function detectAnswers(input: string): AnswerRef[] {
  const text = normalizeFast(input);
  if (!text) return [];
  const found: AnswerRef[] = detectAnswerScores(input).map(id => ({ kind: 'score', id }));
  let scores = Object.keys(SCORE_NAMES).filter(id => named(text, SCORE_NAMES[id] ?? []));
  if (scores.includes('sofa-2')) scores = scores.filter(id => id !== 'sofa');
  // "YEARS:" heading the text names the algorithm; an age ("72 years:") does not.
  if (/(?<![\d]\s*)(?<![\p{L}\p{N}])years\s*:/u.test(text) && !scores.includes('years-pe')) scores.push('years-pe');
  // A bare "Wells" asks for both; a specific one ("Wells TEP", "probabilidad de TVP") asks only for itself.
  if (!scores.some(id => id.startsWith('wells')) && named(text, ['wells'])) scores.push('wells-pe', 'wells-dvt');
  for (const id of scores) found.push({ kind: 'score', id });
  for (const id of formulaHits(text)) found.push({ kind: 'formula', id });
  if (!found.length) {
    // Without a name, the data alone may be unmistakable: the three electrolytes of the anion gap, or the four renal inputs.
    const gap = extractAnswer({ kind: 'formula', id: 'anion-gap' }, input);
    if (['Na', 'Cl', 'HCO3'].every(key => key in gap.values)) found.push({ kind: 'formula', id: 'anion-gap' });
    const renal = extractAnswer({ kind: 'formula', id: 'cockcroft-gault' }, input);
    if (['Scr', 'age', 'weight_kg', 'sex'].every(key => key in renal.values)) found.push({ kind: 'formula', id: 'cockcroft-gault' });
  }
  // "Glasgow-Blatchford" and the NIHSS consciousness item are not the Glasgow Coma Scale unless it is also named.
  const comaNamed = named(text, ['gcs', 'escala de coma', 'coma scale', 'escala de coma de glasgow', '昏迷评分']);
  const hasOther = found.some(ref => ref.kind === 'score' && (ref.id === 'glasgow-blatchford' || ref.id === 'nihss'));
  const kept = hasOther && !comaNamed ? found.filter(ref => !(ref.kind === 'score' && ref.id === 'glasgow-coma')) : found;
  const unique = kept.filter((ref, index) => kept.findIndex(other => other.kind === ref.kind && other.id === ref.id) === index);
  return unique.slice(0, MAX_ANSWERS);
}
