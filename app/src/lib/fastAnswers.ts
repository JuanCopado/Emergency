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
  'anion-gap': ['hiato anionico', 'brecha anionica', 'gap anionico', 'anion gap', 'anion-gap', 'lacuna anionica', 'intervalo anionico', '阴离子间隙'],
  'albumin-corrected-anion-gap': ['hiato anionico corregido', 'gap anionico corregido', 'anion gap corregido', 'corrected anion gap', 'albumin corrected anion gap', 'hiato anionico corrigido', '校正阴离子间隙'],
  'delta-ratio': ['delta ratio', 'delta gap', 'relacion delta', 'razao delta', 'delta-delta', '德尔塔比值'],
  'corrected-sodium-glucose': ['sodio corregido', 'na corregido', 'corrected sodium', 'corrected na', 'sodio corrigido', 'na corrigido', '校正钠'],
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
  map: ['presion arterial media', 'pam', 'pressao arterial media', 'mean arterial pressure', 'tension arterial media', '平均动脉压'],
  'shock-index-formula': ['indice de shock', 'indice de choque', 'shock index', '休克指数'],
  'spo2-fio2': ['spo2/fio2', 'spo2 fio2', 'relacion spo2 fio2', 'sf ratio', 'razao spo2 fio2', 'SpO2/FiO2比值'],
  bmi: ['imc', 'indice de masa corporal', 'indice de massa corporal', 'bmi', 'body mass index', '体重指数'],
  'ibw-devine': ['peso ideal', 'ideal body weight', 'peso ideal devine', 'devine', '理想体重'],
  'bsa-mosteller': ['superficie corporal', 'body surface area', 'mosteller', '体表面积'],
  cao2: ['cao2', 'contenido arterial de oxigeno', 'contenido de oxigeno', 'arterial oxygen content', 'conteudo arterial de oxigenio', '动脉血氧含量'],
  'modified-shock-index-formula': ['indice de shock modificado', 'indice de choque modificado', 'modified shock index', '改良休克指数'],
  rox: ['rox', 'indice rox', 'rox index', 'ROX指数'],
  'alveolar-o2': ['o2 alveolar', 'oxigeno alveolar', 'presion alveolar de oxigeno', 'alveolar oxygen', 'alveolar o2', 'oxigenio alveolar', '肺泡氧分压'],
  'static-compliance': ['compliance estatica', 'complacencia estatica', 'distensibilidad estatica', 'static compliance', '静态顺应性'],
  'driving-pressure': ['driving pressure', 'presion de distension', 'presion de conduccion', 'pressao de distensao', 'pressao de conducao', '驱动压'],
  'minute-ventilation': ['ventilacion minuto', 'volumen minuto', 'minute ventilation', 'minute volume', 'ventilacao minuto', 'volume minuto', '分钟通气量'],
  do2: ['do2', 'transporte de oxigeno', 'aporte de oxigeno', 'oxygen delivery', 'transporte de oxigenio', '氧输送'],
  'cardiac-index': ['indice cardiaco', 'cardiac index', '心脏指数'],
  svr: ['rvs', 'resistencia vascular sistemica', 'systemic vascular resistance', 'svr', '全身血管阻力'],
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
  if (hits.includes('modified-shock-index-formula')) drop.add('shock-index-formula');
  if (hits.includes('aa-gradient')) drop.add('alveolar-o2');
  if (hits.includes('effective-osmolality')) drop.add('calculated-osmolality');
  if (named(text, ['bazett']) && !named(text, ['fridericia'])) drop.add('qtc-fridericia');
  if (named(text, ['fridericia']) && !named(text, ['bazett'])) drop.add('qtc-bazett');
  if (named(text, ['cockcroft', 'cockcroft-gault', 'aclaramiento de creatinina', 'clearance de creatinina', 'creatinine clearance', 'depuracao de creatinina', '肌酐清除率']) && !named(text, ['ckd-epi', 'ckd epi', 'egfr', 'tfge', 'filtrado glomerular', 'glomerular filtration', 'filtracao glomerular', '肾小球滤过率'])) drop.add('ckd-epi-2021');
  if (named(text, ['ckd-epi', 'ckd epi', 'egfr', 'tfge', 'filtrado glomerular', 'glomerular filtration', 'filtracao glomerular', '肾小球滤过率']) && !named(text, ['cockcroft', 'cockcroft-gault', 'aclaramiento de creatinina', 'clearance de creatinina', 'creatinine clearance', 'depuracao de creatinina', '肌酐清除率'])) drop.add('cockcroft-gault');
  // A mean pressure named inside a SOFA text is not a request for the cuff formula: it needs the pair of pressures written.
  if (hits.includes('map')) { const pair = extractByRules(FORMULA_RULES['map'] ?? [], text); if (!('SBP' in pair.values && 'DBP' in pair.values)) drop.add('map'); }
  return hits.filter(id => !drop.has(id));
}

const BLOOD_GAS_TERMS = ['gasometria', 'blood gas', 'abg', 'equilibrio acido-base', 'acid-base', 'acido-base', 'acidosis metabolica', 'metabolic acidosis', 'acidose metabolica', '血气分析', '酸碱平衡'];
const BLOOD_GAS_FORMULAS: [string, string[]][] = [['anion-gap', ['Na', 'Cl', 'HCO3']], ['winter-pco2', ['HCO3']], ['pao2-fio2', ['PaO2', 'FiO2']], ['cao2', ['Hb', 'SaO2', 'PaO2']]];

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
  // "gasometria" / "acid-base": every blood-gas formula whose numeric inputs are all written, and only those.
  if (named(text, BLOOD_GAS_TERMS)) {
    for (const [id, keys] of BLOOD_GAS_FORMULAS) {
      const read = extractAnswer({ kind: 'formula', id }, input);
      if (keys.every(key => key in read.values)) found.push({ kind: 'formula', id });
    }
  }
  if (!found.length) {
    // Without a name, the data alone may be unmistakable: the three electrolytes of the anion gap, or the four renal inputs.
    const gap = extractAnswer({ kind: 'formula', id: 'anion-gap' }, input);
    if (['Na', 'Cl', 'HCO3'].every(key => key in gap.values)) found.push({ kind: 'formula', id: 'anion-gap' });
    const renal = extractAnswer({ kind: 'formula', id: 'cockcroft-gault' }, input);
    if (['Scr', 'age', 'weight_kg', 'sex'].every(key => key in renal.values)) found.push({ kind: 'formula', id: 'cockcroft-gault' });
  }
  // "PaFi 180" inside a SOFA text is that score's input, not a request for PaO2/FiO2 from its two components.
  const sofaNamed = found.some(ref => ref.kind === 'score' && (ref.id === 'sofa' || ref.id === 'sofa-2'));
  if (sofaNamed) {
    const ratio = extractAnswer({ kind: 'formula', id: 'pao2-fio2' }, input);
    if (!('PaO2' in ratio.values && 'FiO2' in ratio.values)) for (let i = found.length - 1; i >= 0; i--) if (found[i]?.kind === 'formula' && found[i]?.id === 'pao2-fio2') found.splice(i, 1);
  }
  // "Glasgow-Blatchford" and the NIHSS consciousness item are not the Glasgow Coma Scale unless it is also named.
  const comaNamed = named(text, ['gcs', 'escala de coma', 'coma scale', 'escala de coma de glasgow', '昏迷评分']);
  const hasOther = found.some(ref => ref.kind === 'score' && (ref.id === 'glasgow-blatchford' || ref.id === 'nihss'));
  const kept = hasOther && !comaNamed ? found.filter(ref => !(ref.kind === 'score' && ref.id === 'glasgow-coma')) : found;
  const unique = kept.filter((ref, index) => kept.findIndex(other => other.kind === ref.kind && other.id === ref.id) === index);
  return unique.slice(0, MAX_ANSWERS);
}
