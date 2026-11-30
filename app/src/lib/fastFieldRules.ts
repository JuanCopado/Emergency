// Table-driven reading of values written in natural language, for admitted scores and the formulas already connected to TESTS.
// A rule only extracts what is written, with the unit written beside it. A missing value is asked for, never assumed;
// a unit other than the contract unit is reported, never converted; a negated finding is "no", an absent one is unknown.
import { AGE, live, negatedAt, num, type Ambiguity, type Extraction } from './fastScoreText';
import { normalizeFast } from './fastResolver';
import { spokenUnits } from './fastSpoken';

const L = (...words: string[]) => `(?<![\\p{L}\\p{N}])(?:${words.join('|')})(?![\\p{L}\\p{N}])`;
const H = (...words: string[]) => `(?:${words.join('|')})`;
const any = (...parts: string[]) => parts.join('|');

export type NumberRule = { kind: 'number'; key: string; labels: string; units: string[]; bare: boolean; min?: number; max?: number; integer?: boolean; pattern?: string; before?: boolean };
export type FlagRule = { kind: 'flag'; key: string; terms: string };
export type ChoiceRule = { kind: 'choice'; key: string; options: [string, string][] };
export type AgeRule = { kind: 'age'; key: string };
export type Rule = NumberRule | FlagRule | ChoiceRule | AgeRule;

const OTHER_UNITS = new Set(['mg/dl', 'mmol/l', 'umol/l', 'g/dl', 'g/l', 'meq/l', '%', 'mmhg', 'kpa', 'kg', 'g', 'lb', 'ml', 'l', 'ms', 's', 'bpm', 'lpm', '/min', 'cm', 'mcg/kg/min', 'ug/kg/min', 'mg/kg/h', 'ng/ml', '°f', 'f', 'ml/dia', 'ml/day', 'ml/h']);
const unitKey = (token: string) => token.toLowerCase().replace(/[µμ]/g, 'u').replace(/\s+/g, '');

const NUMBER = String.raw`(\d{1,6}(?:[.,]\d+)?)(?![\d/])`;
const JOIN = String.raw`\s*(?:de|del|of|es|is|:|=|a|en)?\s*`;

function numberRule(rule: NumberRule, text: string, out: Extraction) {
  const pattern = rule.pattern ?? (rule.before
    ? `${NUMBER}\\s*(?:${rule.labels})`
    : `(?:${rule.labels})${JOIN}${NUMBER}(?:\\s*(%|[^\\s,;()0-9][^\\s,;()]{0,15}))?`);
  const values = new Set<string>();
  let problem: Ambiguity['reason'] | null = null;
  for (const match of live(text, pattern)) {
    const value = num(match[1] ?? '');
    if (!Number.isFinite(value)) continue;
    if (rule.pattern === undefined && !rule.before) {
      const token = unitKey(match[2] ?? '');
      if (token && rule.units.includes(token)) { /* the contract unit as written */ }
      else if (token && OTHER_UNITS.has(token)) { problem = 'unit_unsupported'; continue; }
      else if (!rule.bare) { problem = 'unit_missing'; continue; }
    }
    if ((rule.min !== undefined && value < rule.min) || (rule.max !== undefined && value > rule.max) || (rule.integer && !Number.isInteger(value))) { problem = 'out_of_range'; continue; }
    values.add(String(value));
  }
  if (values.size > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (values.size === 1) out.values[rule.key] = [...values][0] ?? '';
  else if (problem) out.ambiguities.push({ field: rule.key, reason: problem });
}

function flagRule(rule: FlagRule, text: string, out: Extraction) {
  const all = [...text.matchAll(new RegExp(rule.terms, 'gu'))];
  if (!all.length) return;
  out.values[rule.key] = all.some(match => !negatedAt(text, match.index ?? 0)) ? 'true' : 'false';
}

function choiceRule(rule: ChoiceRule, text: string, out: Extraction) {
  const hits = rule.options.filter(([, terms]) => live(text, terms).length > 0).map(([value]) => value);
  if (hits.length === 1) out.values[rule.key] = JSON.stringify(hits[0]);
  else if (hits.length > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
}

function ageRule(rule: AgeRule, text: string, out: Extraction) {
  const values = new Set<string>();
  for (const match of live(text, AGE)) { const n = num(match[1] ?? match[2] ?? ''); if (n >= 0 && n <= 120) values.add(String(n)); }
  if (values.size > 1) out.ambiguities.push({ field: rule.key, reason: 'conflict' });
  else if (values.size === 1) out.values[rule.key] = [...values][0] ?? '';
}

export function extractByRules(rules: Rule[], input: string): Extraction {
  const text = spokenUnits(normalizeFast(input));
  const out: Extraction = { values: {}, ambiguities: [], unitNotes: [] };
  for (const rule of rules) {
    if (rule.kind === 'number') numberRule(rule, text, out);
    else if (rule.kind === 'flag') flagRule(rule, text, out);
    else if (rule.kind === 'choice') choiceRule(rule, text, out);
    else ageRule(rule, text, out);
  }
  if (rules.some(r => r.key === 'Ca') && /(?<![\p{L}\p{N}])(?:ionizad[oa]|ionized|ionico|离子钙)/u.test(text)) out.ambiguities.push({ field: 'Ca', reason: 'ionized_calcium' });
  return out;
}

const num1 = (key: string, labels: string, units: string[], extra: Partial<NumberRule> = {}): NumberRule => ({ kind: 'number', key, labels, units, bare: false, ...extra });
const flag = (key: string, terms: string): FlagRule => ({ kind: 'flag', key, terms });
const HR_LABELS = any(L('fc', 'hr', 'frecuencia cardiaca', 'heart rate', 'freq cardiaca', 'frequencia cardiaca', 'pulso', 'pulse'), H('心率', '脉搏'));
const SPO2_LABELS = any(L('spo2', 'sat o2', 'o2 sat', 'saturacion', 'saturacao', 'oxygen saturation', 'sat'), H('血氧饱和度', '血氧'));
const HEMOPTYSIS = flag('hemoptysis', any(L('hemoptisis', 'hemoptysis'), H('咯血')));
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
    num1('troponin_multiple_uln', any(L('troponina', 'troponin'), H('肌钙蛋白')), [], { pattern: String.raw`(?:${any(L('troponina', 'troponin'), H('肌钙蛋白'))})\s*(?:de|of|:|=)?\s*(\d{1,4}(?:[.,]\d+)?)\s*(?:x|×|veces|times|vezes|倍)\s*(?:el\s*|o\s*|the\s*)?(?:uln|lsn|lse|p99|limite superior|upper limit|上限)` }),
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
    flag('pitting_edema_symptomatic_leg', any(L('edema con fovea', 'pitting edema', 'edema com cacifo'), H('凹陷性水肿'))),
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

const MMOLL = ['mmol/l'];
const ELECTROLYTES = (): Rule[] => [
  num1('Na', any(L('na', 'sodio', 'sodium'), H('钠')), MMOLL), num1('Cl', any(L('cl', 'cloro', 'cloruro', 'chloride'), H('氯')), MMOLL),
  num1('HCO3', any(L('hco3', 'bicarbonato', 'bicarbonate'), H('碳酸氢盐')), MMOLL),
];
const ALBUMIN = num1('albumin', any(L('albumina', 'albumin', 'alb'), H('白蛋白')), ['g/dl']);
const GLUCOSE = num1('glucose', any(L('glucosa', 'glucemia', 'glicemia', 'glicose', 'glucose'), H('血糖')), ['mg/dl']);
const SCR = num1('Scr', any(L('creatinina', 'creatinine', 'cr', 'scr'), H('肌酐')), ['mg/dl']);
const WEIGHT: NumberRule = { kind: 'number', key: 'weight_kg', labels: '', units: [], bare: false, min: 1, max: 400, pattern: String.raw`(?<![\p{L}\p{N}])(?<![\p{N}][.,])(\d{1,3}(?:[.,]\d+)?)\s*(?:kg(?![\p{L}\p{N}])|公斤)` };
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
  'free-water-deficit': [ELECTROLYTES()[0] as Rule, num1('tbw', any(L('agua corporal total', 'tbw', 'total body water', 'agua corporal'), H('全身水')), ['l'])],
  'bedside-schwartz': [SCR, { kind: 'age', key: 'age' }, num1('height_cm', any(L('talla', 'altura', 'height'), H('身高')), ['cm'])],
};
