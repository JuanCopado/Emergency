import {canonicalDecimal,compareDecimals,AMBIGUOUS_DECIMAL} from './clinicalNumber';
import { separateMeasurements } from './closedMeasurements';
import { weightChange } from './weightChange';
import {alternativesBefore,hasAlternativeAfter,isDetachedRemainder,isDuration,parseMatchedDecimal,NUMERIC_TOKEN_PATTERN} from './format';
// Table-driven reading of values written in natural language, for admitted scores and the formulas already connected to TESTS.
// A rule only extracts what is written, with the unit written beside it. A missing value is asked for, never assumed;
// a unit other than the contract unit is reported, never converted; a negated finding is "no", an absent one is unknown.
import { AGE, bloodPressure, live, negatedAt, type Ambiguity, type Extraction } from './fastScoreText';
import { normalizeFast } from './fastResolver';
import { spokenUnits } from './fastSpoken';
import { isAgeUnclear, isWeightUnclear } from './narrativeAllowList';

const L = (...words: string[]) => `(?<![\\p{L}\\p{N}])(?:${words.join('|')})(?![\\p{L}\\p{N}])`;
const H = (...words: string[]) => `(?:${words.join('|')})`;
const any = (...parts: string[]) => parts.join('|');

export type NumberRule = { kind: 'number'; key: string; labels: string; units: string[]; bare: boolean; min?: number; max?: number; integer?: boolean; pattern?: string; before?: boolean; weight?: boolean };
export type FlagRule = { kind: 'flag'; key: string; terms: string; no?: string };
export type RomanRule = { kind: 'roman'; key: string; pattern: string; max: number };
export type BpRule = { kind: 'bp'; key: string; diaKey?: string };
export type ItemRule = { kind: 'item'; key: string; labels: string; max: number; absentZero?: boolean };
export type ChoiceRule = { kind: 'choice'; key: string; options: [string, string][] };
export type AgeRule = { kind: 'age'; key: string };
export type Rule = NumberRule | FlagRule | ChoiceRule | AgeRule | RomanRule | BpRule | ItemRule;

const OTHER_UNITS = new Set(['ng/mlddu', 'ug/l', 'mcg/l', 'mg/l', 'mg/dl', 'mmol/l', 'umol/l', 'g/dl', 'g/l', 'meq/l', '%', 'mmhg', 'kpa', 'kg', 'g', 'lb', 'ml', 'l', 'ms', 's', 'bpm', 'lpm', '/min', 'cm', 'mcg/kg/min', 'ug/kg/min', 'mg/kg/h', 'ng/ml', '°f', 'f', 'ml/dia', 'ml/day', 'ml/h']);
const unitKey = (token: string) => token.toLowerCase().replace(/[µμ]/g, 'u').replace(/\s+/g, '');

const NUMBER = String.raw`(${NUMERIC_TOKEN_PATTERN})(?![\d/])`;
const JOIN = String.raw`\s*(?:de|del|of|es|is|:|=|a|en)?\s*`;

function numberRule(rule: NumberRule, input: string, out: Extraction) {
  const text = rule.pattern === undefined ? input : separateMeasurements(input);
  const pattern = rule.pattern ?? (rule.before
    ? `${NUMBER}\\s*(?:${rule.labels})`
    : `(?:${rule.labels})${JOIN}${NUMBER}(?:\\s*(%|[^\\s,;()0-9][^\\s,;()]{0,15}(?:\\s+(?:feu|ddu))?))?`);
  const values = new Map<string,string>();
  let problem: Ambiguity['reason'] | null = null;
  // «ha perdido 5 kg» is a change of weight, not a weight.
  const meaning = (match: RegExpMatchArray) => {
    const start = match.index ?? 0, end = start + match[0].length;
    return rule.weight ? weightChange(text, start, end) ?? (isWeightUnclear(text, input, start, end) ? 'unclear' : null) : null;
  };
  const matches = live(text, pattern).filter(match => meaning(match) !== 'change');
  for (const match of matches) {
    if (meaning(match) === 'unclear') { out.ambiguities.push({ field: rule.key, reason: 'conflict' }); return; }
    // A leading-number pattern ("72 kg") must not accept the tail of a longer written number.
    const value = match[0].startsWith(match[1]??'\0')&&(isDetachedRemainder(text,match.index??0)||hasAlternativeAfter(text,match)||alternativesBefore(text,match.index??0).length>0)?null:parseMatchedDecimal(text,match);
    if(value===null){if(matches.length===1&&AMBIGUOUS_DECIMAL.test(match[1]??''))out.values[rule.key]=match[1]!;out.ambiguities.push({field:rule.key,reason:'conflict'});return;}
    if (rule.pattern === undefined && !rule.before) {
      const token = unitKey(match[2] ?? '');
      if (token && rule.units.includes(token)) { /* the contract unit as written */ }
      else if (token && OTHER_UNITS.has(token)) { problem = 'unit_unsupported'; continue; }
      else if (!rule.bare) { problem = 'unit_missing'; continue; }
    }
    if ((rule.min !== undefined && compareDecimals(match[1]??'',String(rule.min)) < 0) || (rule.max !== undefined && compareDecimals(match[1]??'',String(rule.max)) > 0) || (rule.integer && !Number.isInteger(value))) { problem = 'out_of_range'; continue; }
    values.set(canonicalDecimal(match[1]??'')!,match[1]??String(value));
  }
  if(problem)out.ambiguities.push({field:rule.key,reason:problem});
  else if (values.size > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (values.size === 1) out.values[rule.key] = [...values.values()][0] ?? '';
}

function flagRule(rule: FlagRule, text: string, out: Extraction) {
  const all = [...text.matchAll(new RegExp(rule.terms, 'gu'))];
  const positive = all.some(match => !negatedAt(text, match.index ?? 0));
  const explicitNo = rule.no !== undefined && live(text, rule.no).length > 0;
  if (positive && explicitNo) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (positive) out.values[rule.key] = 'true';
  else if (all.length || explicitNo) out.values[rule.key] = 'false';
}

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4 };
function romanRule(rule: RomanRule, text: string, out: Extraction) {
  const values = new Set<number>();
  for (const match of live(text, rule.pattern)) {
    const raw = match[1] ?? '';
    const value = ROMAN[raw] ?? (parseMatchedDecimal(text,match)??NaN);
    if (!Number.isInteger(value) || value < 1 || value > rule.max) {out.ambiguities.push({field:rule.key,reason:'conflict'});return;}
    values.add(value);
  }
  if (values.size > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (values.size === 1) out.values[rule.key] = String([...values][0]);
}

function itemRule(rule: ItemRule, text: string, out: Extraction) {
  const values = new Set<string>();
  for (const match of live(text, `(?:${rule.labels})\\s*(?:de|:|=|es|is|\\()?\\s*(un(?![\\p{L}\\p{N}])|${NUMERIC_TOKEN_PATTERN})(?![\\p{N}])`)) {
    const raw = match[1] ?? '';
    if (raw === 'un') values.add('"UN"');
    else {
      const value=parseMatchedDecimal(text,match);
      if(value===null||!Number.isInteger(value)||value<0||value>rule.max){out.ambiguities.push({field:rule.key,reason:value===null?'conflict':'out_of_range'});return;}
      values.add(String(value));
    }
  }
  if (values.size > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (values.size === 1) out.values[rule.key] = [...values][0] ?? '';
  else if (rule.absentZero && [...text.matchAll(new RegExp(`(?:${rule.labels})`, 'gu'))].some(match => negatedAt(text, match.index ?? 0))) out.values[rule.key] = '0';
}

function choiceRule(rule: ChoiceRule, text: string, out: Extraction) {
  const hits = rule.options.filter(([, terms]) => live(text, terms).length > 0).map(([value]) => value);
  if (hits.length === 1) out.values[rule.key] = JSON.stringify(hits[0]);
  else if (hits.length > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
}

function ageRule(rule: AgeRule, input: string, out: Extraction) {
  const text = separateMeasurements(input);
  const values = new Set<string>();
  for (const match of live(text, AGE).filter(({ 0: whole, index = 0 }) => !isDuration(text, index, index + whole.length))) { const n = isDetachedRemainder(text,match.index??0)||hasAlternativeAfter(text,match)||alternativesBefore(text,match.index??0).length||isAgeUnclear(text,match.index??0,(match.index??0)+match[0].length)?null:parseMatchedDecimal(text,match,match[1]===undefined?2:1); if(n===null||!Number.isInteger(n)){out.ambiguities.push({field:rule.key,reason:'conflict'});return;} if (n >= 0 && n <= 120) values.add(String(n)); }
  if (values.size > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (values.size === 1) out.values[rule.key] = [...values][0] ?? '';
}

export function extractByRules(rules: Rule[], input: string): Extraction {
  let text = spokenUnits(normalizeFast(input));
  // A comma before an explicit NIHSS item label is list punctuation, not a
  // decimal separator. Do not alter commas inside the item's numeric token.
  if (rules.some(rule => rule.key === 'items.1a_loc')) {
    text = text.replace(/,(?=\s*(?:1[abc]|[56][ab])\s)/gu, ';');
  }
  const out: Extraction = { values: {}, ambiguities: [], unitNotes: [] };
  for (const rule of rules) {
    if (rule.kind === 'number') numberRule(rule, text, out);
    else if (rule.kind === 'flag') flagRule(rule, text, out);
    else if (rule.kind === 'choice') choiceRule(rule, text, out);
    else if (rule.kind === 'roman') romanRule(rule, text, out);
    else if (rule.kind === 'item') itemRule(rule, text, out);
    else if (rule.kind === 'bp') bloodPressure(text, out, rule.key, rule.diaKey);
    else ageRule(rule, text, out);
  }
  if (rules.some(r => r.key === 'Ca') && /(?<![\p{L}\p{N}])(?:ionizad[oa]|ionized|ionico|离子钙)/u.test(text)) out.ambiguities.push({ field: 'Ca', reason: 'ionized_calcium' });
  return out;
}

const num1 = (key: string, labels: string, units: string[], extra: Partial<NumberRule> = {}): NumberRule => ({ kind: 'number', key, labels, units, bare: false, ...extra });
const flag = (key: string, terms: string, no?: string): FlagRule => ({ kind: 'flag', key, terms, ...(no ? { no } : {}) });
const item = (key: string, labels: string, max: number, absentZero = false): ItemRule => ({ kind: 'item', key, labels, max, absentZero });
const HR_LABELS = any(L('fc', 'hr', 'frecuencia cardiaca', 'heart rate', 'freq cardiaca', 'frequencia cardiaca', 'pulso', 'pulse'), H('心率', '脉搏'));
const SPO2_LABELS = any(L('spo2', 'sat o2', 'o2 sat', 'saturacion', 'saturacao', 'oxygen saturation', 'sat'), H('血氧饱和度', '血氧'));
const HEMOPTYSIS = flag('hemoptysis', any(L('hemoptisis', 'hemoptysis', 'haemoptysis', 'hemoptise'), H('咯血')));
const PREVIOUS = (key: string) => flag(key, any(L('tvp previa', 'tep previo', 'antecedente de tvp', 'antecedente de tep', 'antecedentes de tvp', 'previous dvt', 'previous pe', 'prior dvt', 'prior pe', 'history of dvt', 'history of pe', 'tvp previo', 'trombose venosa previa'), H('既往深静脉血栓', '既往肺栓塞')));
const CANCER = (key: string) => flag(key, any(L('cancer activo', 'neoplasia activa', 'cancer en tratamiento', 'active cancer', 'cancro ativo', 'cancer ativo'), H('活动性肿瘤', '活动性癌症')));

export const SCORE_RULES: Record<string, Rule[]> = {
  sofa: [
    num1('pao2_fio2_mmHg', any(L('pafi', 'pao2/fio2', 'pao2 fio2', 'p/f', 'pao2fio2', 'relacion pao2/fio2'), H('氧合指数')), ['mmhg'], { bare: true, min: 20, max: 800 }),
    flag('respiratory_support', any(L('ventilacion mecanica', 'vmi', 'intubad[oa]', 'intubacion', 'mechanical ventilation', 'ventilated', 'ventilacao mecanica', 'cpap', 'bipap', 'vni'), H('呼吸机', '机械通气', '插管'))),
    num1('platelets_10e3_uL', any(L('plaquetas', 'platelets', 'plt'), H('血小板')), ['10e3/ul', '10^3/ul', '10³/ul', 'x10e3/ul', 'x10^3/ul', 'x10³/ul', 'k/ul', '10e9/l', '10^9/l', 'x10e9/l', 'x10^9/l'], { min: 0, max: 2000 }),
    num1('bilirubin_mg_dL', any(L('bilirrubina', 'bilirubin', 'bilirrubina total'), H('胆红素')), ['mg/dl']),
    num1('map_mmHg', any(L('pam', 'tam', 'map', 'presion arterial media', 'mean arterial pressure'), H('平均动脉压')), ['mmhg'], { bare: true, min: 20, max: 200 }),
    num1('vasoactive_mcg_kg_min.dopamine', any(L('dopamina', 'dopamine'), H('多巴胺')), ['mcg/kg/min', 'ug/kg/min']),
    num1('vasoactive_mcg_kg_min.epinephrine', any(L('adrenalina', 'epinefrina', 'epinephrine', 'adrenaline'), H('肾上腺素')), ['mcg/kg/min', 'ug/kg/min']),
    num1('vasoactive_mcg_kg_min.norepinephrine', any(L('noradrenalina', 'norepinefrina', 'norepinephrine', 'noradrenaline'), H('去甲肾上腺素')), ['mcg/kg/min', 'ug/kg/min']),
    flag('vasoactive_mcg_kg_min.dobutamine_any_dose', any(L('dobutamina', 'dobutamine'), H('多巴酚丁胺'))),
    num1('gcs', any(L('glasgow', 'gcs'), H('格拉斯哥')), ['puntos', 'points', 'pts'], { bare: true, min: 3, max: 15, integer: true }),
    num1('creatinine_mg_dL', any(L('creatinina', 'creatinine', 'cr'), H('肌酐')), ['mg/dl']),
    num1('urine_output_mL_day', any(L('diuresis', 'urine output', 'diurese'), H('尿量')), ['ml/dia', 'ml/day', 'ml/24h', 'ml/d']),
  ],
  heart: [
    { kind: 'choice', key: 'history', options: [
      ['highly_suspicious', any(L('historia muy sospechosa', 'muy sospechosa', 'altamente sospechosa', 'highly suspicious', 'historia tipica', 'typical history', 'muito suspeita'), H('高度可疑'))],
      ['moderately_suspicious', any(L('moderadamente sospechosa', 'moderately suspicious', 'moderadamente suspeita'), H('中度可疑'))],
      ['slightly_suspicious', any(L('poco sospechosa', 'ligeramente sospechosa', 'slightly suspicious', 'pouco suspeita'), H('轻度可疑'))]] },
    { kind: 'choice', key: 'ecg', options: [
      ['normal', any(L('ecg normal', 'normal ecg', 'ecg sin alteraciones', 'ecg sem alteracoes'), H('心电图正常'))],
      ['nonspecific_repolarization', any(L('repolarizacion inespecifica', 'nonspecific repolarization', 'repolarizacao inespecifica'), H('非特异性复极'))],
      ['significant_st_depression', any(L('depresion significativa del st', 'depresion del st', 'st depression', 'infradesnivel del st', 'depressao do st'), H('ST段压低'))]] },
    { kind: 'age', key: 'age' },
    num1('risk_factor_count', any(L('factores de riesgo', 'factores de riesgo cardiovascular', 'risk factors', 'fatores de risco'), H('危险因素')), [], { before: true, min: 0, max: 20, integer: true }),
    flag('known_atherosclerotic_disease', any(L('enfermedad aterosclerotica', 'aterosclerosis conocida', 'atherosclerotic disease', 'doenca aterosclerotica', 'infarto previo', 'iam previo', 'stent previo', 'bypass previo', 'revascularizacion previa'), H('动脉粥样硬化'))),
    num1('troponin_multiple_uln', any(L('troponina', 'troponin'), H('肌钙蛋白')), [], { pattern: String.raw`(?:${any(L('troponina', 'troponin'), H('肌钙蛋白'))})\s*(?:de|of|:|=)?\s*(${NUMERIC_TOKEN_PATTERN})\s*(?:x|×|veces|times|vezes|倍)\s*(?:el\s*|o\s*|the\s*)?(?:uln|lsn|lse|p99|limite superior|upper limit|上限)` }),
  ],
  'wells-pe': [
    flag('clinical_signs_dvt', any(L('signos de tvp', 'signos clinicos de tvp', 'clinical signs of dvt', 'dvt signs', 'sinais de tvp'), H('深静脉血栓体征'))),
    flag('pe_more_likely_than_alternative', any(L('tep mas probable', 'tep como diagnostico mas probable', 'pe more likely', 'pe is the most likely', 'tep e o diagnostico mais provavel', 'alternative diagnosis less likely', 'diagnostico alternativo menos probable'), H('肺栓塞可能性更大'))),
    num1('heart_rate_bpm', HR_LABELS, ['lpm', 'bpm', '/min'], { bare: true, min: 20, max: 300 }),
    flag('immobilization_ge3d_or_surgery_4w', any(L('inmovilizacion', 'inmovilizado', 'inmovilizada', 'cirugia reciente', 'postoperatorio', 'immobilization', 'immobilised', 'immobilized', 'recent surgery', 'imobilizacao', 'cirurgia recente'), H('制动', '近期手术'))),
    PREVIOUS('previous_dvt_pe'), HEMOPTYSIS, CANCER('active_cancer'),
  ],
  'wells-dvt': [
    CANCER('active_cancer'),
    flag('paralysis_paresis_or_recent_cast', any(L('paralisis', 'paresia', 'yeso', 'escayola', 'paralysis', 'paresis', 'cast', 'gesso'), H('瘫痪', '石膏'))),
    flag('bedridden_ge3d_or_major_surgery_12w', any(L('encamado', 'encamada', 'reposo en cama', 'cirugia mayor', 'bedridden', 'major surgery', 'acamado'), H('卧床', '大手术'))),
    flag('localized_deep_vein_tenderness', any(L('dolor a la palpacion del sistema venoso profundo', 'dolor localizado en el trayecto venoso', 'localized tenderness', 'deep vein tenderness', 'dor localizada no trajeto venoso'), H('深静脉压痛'))),
    flag('entire_leg_swollen', any(L('pierna entera hinchada', 'toda la pierna hinchada', 'entire leg swollen', 'whole leg swelling', 'perna inteira inchada'), H('整条腿肿胀'))),
    flag('calf_swelling_ge3cm', any(L('aumento de perimetro de la pantorrilla', 'calf swelling', 'inchaco da barriga da perna'), H('小腿肿胀'))),
    flag('pitting_edema_symptomatic_leg', any(L('edema con fovea', 'pitting edema', 'pitting oedema', 'edema com cacifo'), H('凹陷性水肿'))),
    flag('collateral_superficial_nonvaricose_veins', any(L('venas colaterales superficiales', 'collateral superficial veins', 'veias colaterais superficiais'), H('浅静脉侧支'))),
    PREVIOUS('previous_dvt'),
    flag('alternative_diagnosis_at_least_as_likely', any(L('diagnostico alternativo igual o mas probable', 'alternative diagnosis at least as likely', 'diagnostico alternativo tao ou mais provavel'), H('替代诊断同样可能'))),
  ],
  perc: [
    flag('low_pretest_probability', any(L('probabilidad pretest baja', 'baja probabilidad pretest', 'pretest baja', 'low pretest probability', 'baixa probabilidade pre-teste'), H('验前概率低'))),
    { kind: 'age', key: 'age' },
    num1('heart_rate_bpm', HR_LABELS, ['lpm', 'bpm', '/min'], { bare: true, min: 20, max: 300 }),
    num1('spo2_percent', SPO2_LABELS, ['%'], { bare: true, min: 50, max: 100 }),
    HEMOPTYSIS,
    flag('estrogen_use', any(L('estrogenos', 'anticonceptivos orales', 'anticonceptivos', 'estrogen', 'oral contraceptive', 'estrogenio'), H('雌激素'))),
    PREVIOUS('previous_dvt_pe'),
    flag('unilateral_leg_swelling', any(L('edema unilateral de pierna', 'hinchazon unilateral de pierna', 'unilateral leg swelling', 'inchaco unilateral da perna'), H('单侧下肢肿胀'))),
    flag('recent_surgery_or_trauma_requiring_hospitalization_4w', any(L('cirugia o trauma reciente', 'cirugia reciente', 'trauma reciente', 'recent surgery or trauma', 'cirurgia ou trauma recente'), H('近期手术或创伤'))),
  ],
};

const GRACE_RULES: Rule[] = [
  { kind: 'age', key: 'age' },
  num1('heart_rate_bpm', HR_LABELS, ['lpm', 'bpm', '/min'], { bare: true, min: 20, max: 300 }),
  { kind: 'bp', key: 'systolic_bp_mmHg' },
  num1('creatinine_mg_dL', any(L('creatinina', 'creatinine', 'cr'), H('肌酐')), ['mg/dl']),
  { kind: 'roman', key: 'killip_class', max: 4, pattern: String.raw`(?<![\p{L}\p{N}])killip(?:\s*(?:class|clase|classe|grado|grade))?\s*(?:de|:|=)?\s*([ivxlcdm]+|${NUMERIC_TOKEN_PATTERN})(?![a-z0-9])` },
  flag('cardiac_arrest_at_admission', any(L('parada cardiaca al ingreso', 'paro cardiaco al ingreso', 'parada cardiorrespiratoria al ingreso', 'cardiac arrest at admission', 'paragem cardiaca na admissao'), H('入院时心脏骤停'))),
  flag('st_segment_deviation', any(L('desviacion del st', 'elevacion del st', 'descenso del st', 'depresion del st', 'st deviation', 'st elevation', 'st depression', 'desvio do st', 'supradesnivel do st', 'infradesnivel do st'), H('ST段偏移', 'ST段抬高', 'ST段压低'))),
  flag('elevated_cardiac_biomarkers', any(L('troponina elevada', 'troponina positiva', 'biomarcadores elevados', 'elevated troponin', 'troponin elevated', 'elevated cardiac biomarkers', 'troponina aumentada'), H('肌钙蛋白升高')),
    any(L('troponina normal', 'troponina negativa', 'biomarcadores normales', 'troponin negative', 'normal troponin', 'troponina negativa'), H('肌钙蛋白正常'))),
];
const BLATCHFORD_RULES: Rule[] = [
  num1('urea_mmol_L', any(L('urea', 'ureia'), H('尿素')), ['mmol/l']),
  num1('bun_mg_dL', any(L('bun', 'nitrogeno ureico', 'urea nitrogen'), H('尿素氮')), ['mg/dl']),
  num1('hemoglobin_g_dL', any(L('hemoglobina', 'hemoglobin', 'haemoglobin', 'hb', 'hgb'), H('血红蛋白')), ['g/dl']),
  { kind: 'choice', key: 'sex', options: [
    ['female', any(L('mujer', 'femenina', 'female', 'woman', 'feminino', 'mulher'), H('女性', '女'))],
    ['male', any(L('varon', 'hombre', 'masculino', 'male', 'man', 'homem'), H('男性', '男'))]] },
  { kind: 'bp', key: 'systolic_bp_mmHg' },
  num1('pulse_bpm', HR_LABELS, ['lpm', 'bpm', '/min'], { bare: true, min: 20, max: 300 }),
  flag('melena', any(L('melena', 'melenas', 'heces negras', 'black stool', 'melaena', 'fezes negras'), H('黑便'))),
  flag('syncope', any(L('sincope', 'sincopal', 'syncope'), H('晕厥'))),
  flag('hepatic_disease', any(L('hepatopatia', 'enfermedad hepatica', 'cirrosis', 'hepatic disease', 'liver disease', 'cirrhosis', 'doenca hepatica', 'cirrose'), H('肝病', '肝硬化'))),
  flag('heart_failure', any(L('insuficiencia cardiaca', 'icc', 'heart failure', 'cardiac failure'), H('心力衰竭', '心衰'))),
];
const YEARS_RULES: Rule[] = [
  flag('clinical_signs_dvt', any(L('signos de tvp', 'signos clinicos de tvp', 'clinical signs of dvt', 'dvt signs', 'sinais de tvp'), H('深静脉血栓体征'))),
  HEMOPTYSIS,
  flag('pe_most_likely', any(L('tep como diagnostico mas probable', 'tep es el diagnostico mas probable', 'pe most likely', 'pe is the most likely diagnosis', 'pe as the most likely diagnosis', 'tep e o diagnostico mais provavel', 'tep como diagnostico mais provavel'), H('肺栓塞最可能'))),
  num1('d_dimer_ng_mL_feu', any(L('dimero d', 'd-dimero', 'd dimero', 'd-dimer', 'd dimer', 'dimero-d'), H('D二聚体', 'D-二聚体')), ['ng/mlfeu'], { min: 0 }),
];
const NIHSS_ITEMS: [string, string, number, boolean][] = [
  ['items.1a_loc', any(L('1a', 'nivel de consciencia', 'level of consciousness', 'nivel de consciencia', 'nivel de consciencia'), H('意识水平')), 3, false],
  ['items.1b_loc_questions', any(L('1b', 'preguntas', 'questions', 'perguntas'), H('意识问题')), 2, false],
  ['items.1c_loc_commands', any(L('1c', 'ordenes', 'comandos', 'commands'), H('意识指令')), 2, false],
  ['items.2_best_gaze', any(L('mirada', 'best gaze', 'gaze', 'olhar'), H('凝视')), 2, true],
  ['items.3_visual', any(L('campos visuales', 'visual fields', 'campos visuais', 'visual'), H('视野')), 3, true],
  ['items.4_facial_palsy', any(L('paresia facial', 'facial palsy', 'paralisia facial', 'facial paresis'), H('面瘫')), 3, true],
  ['items.5a_left_arm', any(L('5a', 'brazo izquierdo', 'left arm', 'braco esquerdo'), H('左上肢', '左臂')), 4, false],
  ['items.5b_right_arm', any(L('5b', 'brazo derecho', 'right arm', 'braco direito'), H('右上肢', '右臂')), 4, false],
  ['items.6a_left_leg', any(L('6a', 'pierna izquierda', 'left leg', 'perna esquerda'), H('左下肢', '左腿')), 4, false],
  ['items.6b_right_leg', any(L('6b', 'pierna derecha', 'right leg', 'perna direita'), H('右下肢', '右腿')), 4, false],
  ['items.7_limb_ataxia', any(L('ataxia', 'limb ataxia', 'ataxia de miembros'), H('共济失调')), 2, true],
  ['items.8_sensory', any(L('sensibilidad', 'sensory', 'sensibilidade'), H('感觉')), 2, true],
  ['items.9_best_language', any(L('lenguaje', 'language', 'linguagem', 'afasia', 'aphasia'), H('语言')), 3, false],
  ['items.10_dysarthria', any(L('disartria', 'dysarthria'), H('构音障碍')), 2, true],
  ['items.11_extinction_inattention', any(L('extincion', 'inatencion', 'extinction', 'inattention', 'negligencia', 'neglect', 'extincao'), H('消退', '忽视')), 2, true],
];
const NIHSS_RULES: Rule[] = NIHSS_ITEMS.map(([key, labels, max, zero]) => item(key, labels, max, zero));
Object.assign(SCORE_RULES, { 'grace-2': GRACE_RULES, 'glasgow-blatchford': BLATCHFORD_RULES, 'years-pe': YEARS_RULES, nihss: NIHSS_RULES });

const MMOLL = ['mmol/l'];
const ELECTROLYTES = (): Rule[] => [
  num1('Na', any(L('na', 'sodio', 'sodium'), H('钠')), MMOLL), num1('Cl', any(L('cl', 'cloro', 'cloruro', 'chloride'), H('氯')), MMOLL),
  num1('HCO3', any(L('hco3', 'bicarbonato', 'bicarbonate'), H('碳酸氢盐')), MMOLL),
];
const ALBUMIN = num1('albumin', any(L('albumina', 'albumin', 'alb'), H('白蛋白')), ['g/dl']);
const GLUCOSE = num1('glucose', any(L('glucosa', 'glucemia', 'glicemia', 'glicose', 'glucose'), H('血糖')), ['mg/dl']);
const SCR = num1('Scr', any(L('creatinina', 'creatinine', 'cr', 'scr'), H('肌酐')), ['mg/dl']);
// Above 180 kg nothing is filled from the text: the physician types it. The range of the calculator itself does not change.
const WEIGHT: NumberRule = { kind: 'number', weight: true, key: 'weight_kg', labels: '', units: [], bare: false, min: 1, max: 180, pattern: String.raw`(?<![\p{L}\p{N}])(?<![\p{N}][.,])(${NUMERIC_TOKEN_PATTERN})\s*(?:kg(?![\p{L}\p{N}])(?!\s*(?:/(?!\s*\d[\d.,]*\s*(?:kg|kilos?|quilos?)(?![\p{L}\p{N}])(?!\s*/))|[.*\u00b7]?\s*m\s?[-\u2212]?\s?2))|公斤)` };
const SEX: ChoiceRule = { kind: 'choice', key: 'sex', options: [
  ['female', any(L('mujer', 'femenina', 'female', 'woman', 'feminino', 'mulher'), H('女性', '女'))],
  ['male', any(L('varon', 'hombre', 'masculino', 'male', 'man', 'homem'), H('男性', '男'))]] };
const SAMPLE = (options: string[]): ChoiceRule => ({ kind: 'choice', key: 'sample_type', options: [
  ...(options.includes('arterial') ? [['arterial', any(L('gasometria arterial', 'muestra arterial', 'arterial blood gas', 'arterial sample', 'abg', 'amostra arterial'), H('动脉血气', '动脉血'))] as [string, string]] : []),
  ...(options.includes('venous') ? [['venous', any(L('gasometria venosa', 'muestra venosa', 'venous blood gas', 'venous sample', 'vbg', 'amostra venosa'), H('静脉血气', '静脉血'))] as [string, string]] : [])] });
const QTHR: Rule[] = [
  num1('QT', any(L('qt', 'intervalo qt'), H('QT间期')), ['ms']), num1('HR', HR_LABELS, ['bpm', 'lpm', '/min'], { min: 20, max: 300 }),
];
const FIO2 = num1('FiO2', any(L('fio2', 'fraccion inspirada de oxigeno', 'fraction of inspired oxygen'), H('吸入氧浓度')), ['fraction', 'fraccion'], { bare: true, min: 0.21, max: 1 });
const PAO2 = num1('PaO2', any(L('pao2', 'po2 arterial'), H('动脉血氧分压')), ['mmhg']);

const MAP_RULE = num1('MAP', any(L('pam', 'tam', 'map', 'presion arterial media', 'mean arterial pressure', 'pressao arterial media'), H('平均动脉压')), ['mmhg'], { bare: true, min: 20, max: 200 });
const RR_RULE = num1('RR', any(L('fr', 'rr', 'frecuencia respiratoria', 'respiratory rate', 'frequencia respiratoria'), H('呼吸频率')), ['rpm', '/min', 'resp/min', 'breaths/min', 'irpm'], { bare: true, min: 4, max: 80 });
const PACO2 = num1('PaCO2', any(L('paco2', 'pco2'), H('二氧化碳分压')), ['mmhg']);
const TIDAL = any(L('vt', 'vc', 'volumen corriente', 'tidal volume', 'volume corrente'), H('潮气量'));
const PPLAT = num1('Pplat', any(L('pplat', 'presion meseta', 'presion plateau', 'plateau pressure', 'pressao de plato', 'pressao plato'), H('平台压')), ['cmh2o'], { min: 1, max: 80 });
const PEEP_RULE = num1('PEEP', any(L('peep'), H('呼气末正压')), ['cmh2o'], { min: 0, max: 40 });
const CARDIAC_OUTPUT = num1('CO_L_min', any(L('gc', 'co', 'gasto cardiaco', 'cardiac output', 'debito cardiaco'), H('心输出量')), ['l/min', 'lpm'], { min: 0.5, max: 25 });

export const FORMULA_RULES: Record<string, Rule[]> = {
  'anion-gap': ELECTROLYTES(),
  'albumin-corrected-anion-gap': [...ELECTROLYTES(), ALBUMIN],
  'delta-ratio': [...ELECTROLYTES(), ALBUMIN],
  'corrected-sodium-glucose': [ELECTROLYTES()[0] as Rule, GLUCOSE],
  'effective-osmolality': [ELECTROLYTES()[0] as Rule, GLUCOSE],
  'calculated-osmolality': [ELECTROLYTES()[0] as Rule, GLUCOSE, num1('BUN', any(L('bun', 'nitrogeno ureico', 'urea nitrogen'), H('尿素氮')), ['mg/dl'])],
  'corrected-calcium': [num1('Ca', any(L('calcio total', 'calcio', 'calcium'), H('钙')), ['mg/dl']), ALBUMIN],
  'winter-pco2': [ELECTROLYTES()[2] as Rule, SAMPLE(['arterial', 'venous'])],
  'cockcroft-gault': [SCR, { kind: 'age', key: 'age' }, WEIGHT, SEX],
  'ckd-epi-2021': [SCR, { kind: 'age', key: 'age' }, SEX],
  'qtc-bazett': QTHR,
  'qtc-fridericia': QTHR,
  'pao2-fio2': [PAO2, FIO2, SAMPLE(['arterial'])],
  'aa-gradient': [PAO2, num1('PaCO2', any(L('paco2', 'pco2'), H('二氧化碳分压')), ['mmhg']), FIO2,
    num1('Patm', any(L('presion barometrica', 'patm', 'barometric pressure'), H('大气压')), ['mmhg']),
    num1('PH2O', any(L('ph2o', 'presion de vapor de agua', 'water vapor pressure'), H('水蒸气压')), ['mmhg']),
    num1('RQ', any(L('rq', 'cociente respiratorio', 'respiratory quotient'), H('呼吸商')), [], { bare: true, min: 0.5, max: 1.5 }), SAMPLE(['arterial'])],
  map: [{ kind: 'bp', key: 'SBP', diaKey: 'DBP' }],
  'shock-index-formula': [num1('HR', HR_LABELS, ['bpm', 'lpm', '/min'], { bare: true, min: 20, max: 300 }), { kind: 'bp', key: 'SBP', diaKey: 'DBP' }],
  'spo2-fio2': [num1('SpO2', SPO2_LABELS, ['%'], { bare: true, min: 50, max: 100 }), FIO2],
  bmi: [WEIGHT, num1('height_m', any(L('talla', 'altura', 'estatura', 'height'), H('身高')), ['m'])],
  'ibw-devine': [num1('height_cm', any(L('talla', 'altura', 'estatura', 'height'), H('身高')), ['cm']), SEX],
  'bsa-mosteller': [num1('height_cm', any(L('talla', 'altura', 'estatura', 'height'), H('身高')), ['cm']), WEIGHT],
  cao2: [num1('Hb', any(L('hemoglobina', 'hemoglobin', 'haemoglobin', 'hb', 'hgb'), H('血红蛋白')), ['g/dl']), num1('SaO2', any(L('sao2', 'saturacion arterial de oxigeno'), H('动脉血氧饱和度')), ['%'], { min: 1, max: 100 }), PAO2, SAMPLE(['arterial'])],
  'free-water-deficit': [ELECTROLYTES()[0] as Rule, num1('tbw', any(L('agua corporal total', 'tbw', 'total body water', 'agua corporal'), H('全身水')), ['l'])],
  'bedside-schwartz': [SCR, { kind: 'age', key: 'age' }, num1('height_cm', any(L('talla', 'altura', 'height'), H('身高')), ['cm'])],
  'modified-shock-index-formula': [num1('HR', HR_LABELS, ['bpm', 'lpm', '/min'], { bare: true, min: 20, max: 300 }), MAP_RULE],
  rox: [num1('SpO2', SPO2_LABELS, ['%'], { bare: true, min: 50, max: 100 }), FIO2, RR_RULE],
  'alveolar-o2': [FIO2, PACO2],
  'static-compliance': [num1('VT_mL', TIDAL, ['ml'], { min: 50, max: 2000 }), PPLAT, PEEP_RULE],
  'driving-pressure': [PPLAT, PEEP_RULE],
  'minute-ventilation': [num1('VT_L', TIDAL, ['l'], { min: 0.05, max: 2 }), RR_RULE],
  do2: [CARDIAC_OUTPUT, num1('CaO2_mL_dL', any(L('cao2', 'contenido arterial de oxigeno', 'arterial oxygen content'), H('动脉血氧含量')), ['ml/dl'], { min: 1, max: 30 })],
  'cardiac-index': [CARDIAC_OUTPUT, num1('BSA_m2', any(L('superficie corporal', 'bsa', 'body surface area'), H('体表面积')), ['m2', 'm²'], { min: 0.1, max: 4 })],
  svr: [MAP_RULE, num1('CVP', any(L('pvc', 'cvp', 'presion venosa central', 'central venous pressure'), H('中心静脉压')), ['mmhg'], { min: 0, max: 40 }), CARDIAC_OUTPUT],
};
