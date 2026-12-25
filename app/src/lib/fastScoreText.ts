import {canonicalDecimal,AMBIGUOUS_DECIMAL} from './clinicalNumber';
import { alternativesBefore, hasAlternativeAfter, isDetachedRemainder, isDuration, parseDecimal, parseMatchedDecimal, NUMERIC_TOKEN_PATTERN } from './format';
import { separateMeasurements } from './closedMeasurements';
// Natural-language reading of the text typed or dictated in FAST for three admitted scores whose inputs can be
// read without guessing: NEWS2, CURB-65 and the Glasgow Coma Scale. It only extracts what is written, with its unit.
// It never converts a unit, never fills a value that is absent and never decides a score: the canonical engine
// calculates, through /api/clinical-scores/calculate, from values the physician can see and edit.
import { normalizeFast, withoutScoreFigure } from './fastResolver';
import { spokenUnits } from './fastSpoken';
import { isAgeUnclear } from './narrativeAllowList';

export type AnswerScoreId = 'news2' | 'curb65' | 'glasgow-coma';
export type AmbiguityReason = 'conflict' | 'unit_temperature' | 'unit_urea' | 'confusion_new' | 'oxygen_conflict' | 'gcs_total_only' | 'unit_missing' | 'unit_unsupported' | 'out_of_range' | 'ionized_calcium';
export type Ambiguity = { field: string; reason: AmbiguityReason };
export type Extraction = { values: Record<string, string>; ambiguities: Ambiguity[]; unitNotes: string[] };

const LETTER = String.raw`(?<![\p{L}\p{N}])`;
const NEGATION = /(?:^|[\s(])(?:no|sin|sem|nao|not|without|niega|denies|deny|ni)(?:\s+\S+){0,3}\s*$|(?:不|无|没有|未|否认)\p{Script=Han}{0,6}\s*$/u;

export function negatedAt(text: string, start: number): boolean {
  const prefix = text.slice(0, start).split(/[,;.\n]/).pop() ?? '';
  return NEGATION.test(prefix);
}

export function live(text: string, pattern: string): RegExpMatchArray[] {
  return [...text.matchAll(new RegExp(pattern, 'gu'))].filter(match => !negatedAt(text, match.index ?? 0));
}

export const num = (raw: string) => parseDecimal(raw) ?? NaN;
const labelled = (labels: string, value: string) => `${LETTER}(?:${labels})\\s*(?:de|del|of|es|is|:|=|a)?\\s*${value}`;

type Read = { value: string | null; conflict: boolean;pending?:string };

function readOne(text: string, pattern: string, group = 1, accept: (n: number) => boolean = () => true): Read {
  const values = new Map<string,string>();
  for (const match of live(text, pattern)) {
    const raw = match[group];
    const n=parseMatchedDecimal(text,match,group);
    if (raw !== undefined && n!==null && accept(n)) values.set(canonicalDecimal(raw)!,raw);
  }
  const only=live(text,pattern);
  const pending=only.length===1&&AMBIGUOUS_DECIMAL.test(only[0]?.[group]??'')?only[0]?.[group]:undefined;
  return {pending, value: values.size === 1 ? [...values.values()][0] ?? null : null, conflict: values.size > 1 || live(text,pattern).some(m=>parseMatchedDecimal(text,m,group)===null) };
}

function put(out: Extraction, key: string, read: Read) {
  if (read.conflict) {if(read.pending)out.values[key]=read.pending;out.ambiguities.push({ field: key, reason: 'conflict' });}
  else if (read.value !== null) out.values[key] = read.value;
}

const RR = labelled('fr|rr|frecuencia respiratoria|freq(?:uencia)? respiratoria|respiratory rate|resp rate|呼吸频率|呼吸', String.raw`(${NUMERIC_TOKEN_PATTERN})(?![\d/])`);
const PULSE_LABEL = labelled('fc|hr|pulso|pulse|frecuencia cardiaca|freq(?:uencia)? cardiaca|heart rate|心率|脉搏', String.raw`(${NUMERIC_TOKEN_PATTERN})(?![\d/])`);
const PULSE_UNIT = String.raw`(?<![\d/.,])(${NUMERIC_TOKEN_PATTERN})\s*(?:lpm|bpm)(?![\p{L}])`;
const SPO2 = labelled('spo2|sao2|sat o2|o2 sat|saturacion(?: de)?(?: oxigeno| o2)?|saturacao(?: de oxigenio)?|oxygen saturation|sat|血氧(?:饱和度)?|氧饱和度', String.raw`(${NUMERIC_TOKEN_PATTERN})\s*%?`);
const BP_LABEL = labelled('ta|pa|tension arterial|presion arterial|blood pressure|bp|pressao arterial|血压', String.raw`(${NUMERIC_TOKEN_PATTERN})\s*/\s*(${NUMERIC_TOKEN_PATTERN})(?![\d/])`);
const BP_UNIT = String.raw`(?<![\d/.,])(${NUMERIC_TOKEN_PATTERN})\s*/\s*(${NUMERIC_TOKEN_PATTERN})\s*mmhg`;
const SBP = labelled('tas|pas|sbp|sistolica|systolic|收缩压', String.raw`(${NUMERIC_TOKEN_PATTERN})(?![\d/])`);
// C47 (Codex CHANGES_REQUIRED): a number followed by a time unit («Temperatura de 38 días») is a duration, never a temperature.
const TEMP_LABEL = labelled('temperatura|temp|temperature|体温', String.raw`(${NUMERIC_TOKEN_PATTERN})\s*(?:°|º|o)?\s*([cf])?(?![\p{L}\p{N}])(?![.,]\d)(?!\s*(?:dias?|d|horas?|h|hs|hrs?|semanas?|sem|mes(?:es)?|anos?|minutos?|min|segundos?|seg|days?|hours?|weeks?|months?|years?)(?![\p{L}]))`);
const TEMP_UNIT = String.raw`(?<![\d/.,])(${NUMERIC_TOKEN_PATTERN})\s*(?:°|º|o)\s*([cf])(?![\p{L}])`;
export const AGE = String.raw`(?<![\p{L}\p{N}])(?<![\p{N}][.,])(${NUMERIC_TOKEN_PATTERN})[\s-]*(?:anos|ano|years?|yrs?|岁)(?![\p{L}])|(?<![\p{L}\p{N}])(?<![\p{N}][.,])(${NUMERIC_TOKEN_PATTERN})\s*(?:y/o|yo)(?![\p{L}])`;
const UREA = labelled('urea|ureia|尿素|bun|nitrogeno ureico', String.raw`(${NUMERIC_TOKEN_PATTERN})\s*(mmol/l|mmol|mg/dl)?`);

const CONFUSION = String.raw`${LETTER}(?:confusion|confuso|confusa|desorientad[oa]|disorientation|disoriented|confused|confusao|意识模糊|意识混乱|定向障碍|神志不清)`;
const NEW_MARK = /(?:nuev[oa]|new|nov[oa]|aguda?|acute|新发|急性)/u;
const OXYGEN_ON = String.raw`${LETTER}(?:oxigeno suplementario|o2 suplementario|oxigenoterapia|supplemental oxygen|oxygen therapy|on oxygen|gafas nasales|canula nasal|nasal cannula|mascarilla|oxigenio suplementar|吸氧|氧疗|鼻导管)`;
const OXYGEN_OFF = String.raw`${LETTER}(?:aire ambiente|room air|ar ambiente|air ambiant|空气|未吸氧|无需吸氧)`;

export function bloodPressure(text: string, out: Extraction, sysKey = 'systolic_bp_mmHg', diaKey = 'diastolic_bp_mmHg') {
  const pairs = new Map<string, [string, string]>();
  for (const pattern of [BP_LABEL, BP_UNIT]) {
    for (const match of live(text, pattern)) {
      const systolic = parseMatchedDecimal(text,match,1), diastolic = parseMatchedDecimal(text,match,2);
      if(systolic===null||diastolic===null||!Number.isInteger(systolic)||!Number.isInteger(diastolic)){out.ambiguities.push({field:sysKey,reason:'conflict'});return;}
      if (systolic >= 50 && systolic <= 300 && diastolic >= 20 && diastolic <= 200 && systolic > diastolic) pairs.set(`${systolic}/${diastolic}`, [String(systolic), String(diastolic)]);
    }
  }
  if (pairs.size > 1) { out.ambiguities.push({ field: sysKey, reason: 'conflict' }); return; }
  const only = [...pairs.values()][0];
  if (only) { out.values[sysKey] = only[0]; out.values[diaKey] = only[1]; return; }
  put(out, sysKey, readOne(text, SBP, 1, n => n >= 50 && n <= 300));
}

function temperature(text: string, out: Extraction) {
  const found = new Map<string, { value: number; unit: string }>();
  for (const pattern of [TEMP_LABEL, TEMP_UNIT]) {
    for (const match of live(text, pattern)) {
      const value = parseMatchedDecimal(text,match) ?? NaN, unit = (match[2] ?? '').toLowerCase();
      found.set(`${value}${unit}`, { value, unit });
    }
  }
  if (found.size > 1) { out.ambiguities.push({ field: 'temperature_c', reason: 'conflict' }); return; }
  const item = [...found.values()][0];
  if (!item) return;
  if (item.unit === 'f') { out.ambiguities.push({ field: 'temperature_c', reason: 'unit_temperature' }); return; }
  if (item.value >= 30 && item.value <= 45) {
    out.values['temperature_c'] = String(item.value);
    if (!item.unit) out.unitNotes.push('temperature_c');
  } else out.ambiguities.push({ field: 'temperature_c', reason: 'unit_temperature' });
}

function common(text: string, out: Extraction) {
  put(out, 'respiratory_rate', readOne(text, RR, 1, n => n > 0 && n <= 80));
  bloodPressure(text, out);
}

function pulse(text: string, out: Extraction) {
  const values = new Set<string>();
  for (const pattern of [PULSE_LABEL, PULSE_UNIT]) for (const match of live(text, pattern)) { const n = parseMatchedDecimal(text,match); if(n===null||!Number.isInteger(n)){out.ambiguities.push({field:'pulse_bpm',reason:'conflict'});return;} if (n >= 20 && n <= 300) values.add(String(n)); }
  put(out, 'pulse_bpm', { value: values.size === 1 ? [...values][0] ?? null : null, conflict: values.size > 1 });
}

function age(input: string, out: Extraction) {
  const text = separateMeasurements(withoutScoreFigure(input));
  const values = new Set<string>();
  // "60 o 65 años" and "entre 60 y 65 años" are not one age: same guard as ageRule in fastFieldRules.ts.
  for (const match of live(text, AGE).filter(({ 0: whole, index = 0 }) => !isDuration(text, index, index + whole.length))) { const n = isDetachedRemainder(text,match.index??0)||hasAlternativeAfter(text,match)||alternativesBefore(text,match.index??0).length||isAgeUnclear(text,match.index??0,(match.index??0)+match[0].length)?null:parseMatchedDecimal(text,match,match[1]===undefined?2:1); if(n===null||!Number.isInteger(n)){out.ambiguities.push({field:'age',reason:'conflict'});return;} if (n >= 0 && n <= 120) values.add(String(n)); }
  put(out, 'age', { value: values.size === 1 ? [...values][0] ?? null : null, conflict: values.size > 1 });
}

function urea(text: string, out: Extraction) {
  const hits = live(text, UREA);
  if (!hits.length) return;
  const read = hits.map(m => ({ value: parseMatchedDecimal(text,m), unit: (m[2] ?? '').replace('mmol/l', 'mmol'), bun: /bun|nitrogeno/.test(m[0]) }));
  const distinct = new Set(read.map(r => `${r.value}${r.unit}${r.bun}`));
  if (distinct.size > 1) { out.ambiguities.push({ field: 'urea_mmol_L', reason: 'conflict' }); return; }
  const first = read[0];
  if (!first) return;
  if(first.value===null){out.ambiguities.push({field:'urea_mmol_L',reason:'conflict'});return;}
  if (first.unit === 'mmol' && !first.bun) out.values['urea_mmol_L'] = String(first.value);
  else out.ambiguities.push({ field: 'urea_mmol_L', reason: 'unit_urea' });
}

function confusionFlag(text: string, out: Extraction, key: string) {
  const all = [...text.matchAll(new RegExp(CONFUSION, 'gu'))];
  if (!all.length) return;
  const positives = all.filter(m => !negatedAt(text, m.index ?? 0));
  if (positives.length) out.values[key] = 'true'; else out.values[key] = 'false';
}

function oxygen(text: string, out: Extraction) {
  const on = live(text, OXYGEN_ON).length > 0;
  const off = live(text, OXYGEN_OFF).length > 0 || [...text.matchAll(new RegExp(OXYGEN_ON, 'gu'))].some(m => negatedAt(text, m.index ?? 0));
  if (on && off) out.ambiguities.push({ field: 'supplemental_oxygen', reason: 'oxygen_conflict' });
  else if (on) out.values['supplemental_oxygen'] = 'true';
  else if (off) out.values['supplemental_oxygen'] = 'false';
}

function consciousness(text: string, out: Extraction) {
  const options: [string, RegExp][] = [
    ['unresponsive', /(?<![\p{L}\p{N}])(?:sin respuesta|unresponsive|inconsciente|无反应|无意识)/u],
    ['pain', /(?<![\p{L}\p{N}])(?:responde (?:solo )?(?:al|a la) dolor|responds? (?:only )?to pain|resposta ao? dor|responde (?:so )?ao dor|对疼痛有反应)/u],
    ['voice', /(?<![\p{L}\p{N}])(?:responde (?:solo )?(?:a la|a) voz|responds? (?:only )?to voice|resposta a voz|responde (?:so )?a voz|对声音有反应)/u],
  ];
  const hits = options.filter(([, re]) => re.test(text)).map(([id]) => id);
  const confusion = [...text.matchAll(new RegExp(CONFUSION, 'gu'))].filter(m => !negatedAt(text, m.index ?? 0));
  if (confusion.length) hits.push(NEW_MARK.test(text) ? 'new_confusion' : '?');
  if (/(?<![\p{L}\p{N}])(?:alerta|alert|despierto y orientado|consciente y orientado|awake and oriented|acordado e orientado|清醒)/u.test(text) && !confusion.length) hits.push('alert');
  const distinct = [...new Set(hits)];
  if (distinct.length === 1 && distinct[0] !== '?') out.values['consciousness'] = JSON.stringify(distinct[0]);
  else if (distinct.length) out.ambiguities.push({ field: 'consciousness', reason: distinct.includes('?') ? 'confusion_new' : 'conflict' });
}

function glasgow(text: string, out: Extraction) {
  const compact = live(text,String.raw`(?<![\p{L}\p{N}])e\s*(${NUMERIC_TOKEN_PATTERN})\s*[,; ]?\s*v\s*(${NUMERIC_TOKEN_PATTERN})\s*[,; ]?\s*m\s*(${NUMERIC_TOKEN_PATTERN})(?![\p{L}\p{N}])`);
  const triples=new Map<string,number[]>();
  for(const match of compact){
    const values=[1,2,3].map(group=>parseMatchedDecimal(text,match,group));
    if(values.some((value,index)=>value===null||!Number.isInteger(value)||value<1||value>[4,5,6][index]!)){
      out.ambiguities.push({field:'eye',reason:'conflict'});return;
    }
    const valid=values as number[];triples.set(valid.join('/'),valid);
  }
  if(triples.size>1){out.ambiguities.push({field:'eye',reason:'conflict'});return;}
  const only=[...triples.values()][0];
  if(only){out.values.eye=String(only[0]);out.values.verbal=String(only[1]);out.values.motor=String(only[2]);return;}
  const part = (labels: string, max: number) => readOne(text, labelled(labels, String.raw`(${NUMERIC_TOKEN_PATTERN})(?![\d])`),1,n=>Number.isInteger(n)&&n>=1&&n<=max);
  put(out, 'eye', part('ocular|apertura ocular|abertura ocular|eye|eyes|睁眼', 4));
  put(out, 'verbal', part('verbal|言语', 5));
  put(out, 'motor', part('motor|motora|resposta motora|运动', 6));
  const hasPart = ['eye', 'verbal', 'motor'].some(key => key in out.values);
  if (!hasPart && /(?<![\p{L}\p{N}])(?:gcs|glasgow)\s*(?:de|:|=|of|is)?\s*(\d{1,2})(?![\d])/u.test(text)) out.ambiguities.push({ field: 'eye', reason: 'gcs_total_only' });
}

export function extractParams(scoreId: AnswerScoreId, input: string): Extraction {
  const text = spokenUnits(normalizeFast(input));
  const out: Extraction = { values: {}, ambiguities: [], unitNotes: [] };
  if (scoreId === 'glasgow-coma') { glasgow(text, out); return out; }
  common(text, out);
  if (scoreId === 'curb65') { age(text, out); urea(text, out); confusionFlag(text, out, 'confusion'); return out; }
  pulse(text, out);
  put(out, 'spo2_percent', readOne(text, SPO2, 1, n => n >= 50 && n <= 100));
  temperature(text, out);
  oxygen(text, out);
  consciousness(text, out);
  return out;
}

const NAMES: Record<AnswerScoreId, string[]> = {
  news2: ['news2', 'news 2', 'early warning', 'alerta temprana', 'aviso precoce', 'deterioro clinico', 'deterioracao clinica', 'clinical deterioration', '预警评分', '早期预警'],
  curb65: ['curb65', 'curb-65', 'curb 65', 'gravedad de la neumonia', 'gravedad neumonia', 'severidad de la neumonia', 'pneumonia severity', 'gravidade da pneumonia', '肺炎严重程度', '肺炎严重度'],
  'glasgow-coma': ['glasgow', 'gcs', 'escala de coma', 'nivel de consciencia', 'coma scale', 'escala de coma de glasgow', '格拉斯哥', '昏迷评分'],
};
const NEEDS: Record<AnswerScoreId, { required: string[]; minimum: number }> = {
  news2: { required: ['spo2_percent'], minimum: 4 },
  curb65: { required: ['urea_mmol_L'], minimum: 3 },
  'glasgow-coma': { required: [], minimum: 2 },
};

/** Scores to answer inline: those named (including natural wording) or whose own data the text clearly carries. */
export function detectAnswerScores(input: string): AnswerScoreId[] {
  const text = normalizeFast(input);
  if (!text) return [];
  const named = (Object.keys(NAMES) as AnswerScoreId[]).filter(id => NAMES[id].some(term => {
    let from = 0;
    for (;;) {
      const at = text.indexOf(term, from);
      if (at < 0) return false;
      const edge = !/[a-z0-9]/.test(text[at - 1] ?? '') && !/[a-z0-9]/.test(text[at + term.length] ?? '');
      if (edge && !negatedAt(text, at)) return true;
      from = at + term.length;
    }
  }));
  if (named.length) return named;
  const byData: AnswerScoreId[] = [];
  for (const id of Object.keys(NEEDS) as AnswerScoreId[]) {
    const found = extractParams(id, input);
    const filled = Object.keys(found.values).length + found.ambiguities.length;
    const needs = NEEDS[id];
    const hasRequired = needs.required.every(key => key in found.values || found.ambiguities.some(a => a.field === key));
    const textHasEvidence = id !== 'glasgow-coma' || Object.keys(found.values).length >= needs.minimum || found.ambiguities.length > 0;
    if (hasRequired && filled >= needs.minimum && textHasEvidence) byData.push(id);
  }
  return byData;
}
