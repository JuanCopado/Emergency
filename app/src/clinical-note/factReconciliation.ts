import {observationIdentity,resolveNumericObservation,validNumericChoices,unambiguousQuantity,type NumericChoices} from './numericReconciliation';
import {ageFromMonths} from '../treatment-plans/convertedAge';
import {clinicalNumber,compareDecimals,numericText,type ClinicalDecimal} from '../lib/clinicalNumber';
import { ALTERNATIVE_FIGURE, markWeightSigns, separateMeasurements, separateMeasurementsInPlace, UNREADABLE } from '../lib/closedMeasurements';
import { isAgeUnclear, isWeightUnclear } from '../lib/narrativeAllowList';
import { hasAlternativeAfter, isDetachedRemainder, isDuration, parseDecimal, parseMatchedDecimal } from '../lib/format';
import { endLossLines, foldAccents, weightChangeAt } from '../lib/weightChange';
/**
 * HC-PLAN-01 (issue #208/#207): reconciliation of critical facts written in free text before any dependent calculation.
 *
 * Pure, local and deterministic. It never chooses a value on its own:
 *  - Every observation keeps its literal, source and written order; nothing is deleted.
 *  - An explicit correction («Correção: peso real medido 80 kg (não 78 kg)») marks the earlier value as superseded and the
 *    corrected value as a CANDIDATE. No calculation may use the superseded value, and the candidate is usable only after a
 *    clinician receipt bound to the exact fingerprint of the observations of that field.
 *  - Two different values without a correction are CONFLICTED: no calculation until the clinician reconciles one of them.
 *  - Any later change of the observations of a field changes its fingerprint: earlier receipts stop applying.
 *  - A weight read from free text is only offered: no wording proves whose weight it is or that it is current. It becomes
 *    usable when the clinician types it in the form or confirms it with a receipt. Everything else keeps its rules.
 *  - Corrections touching allergies, anticoagulation or other critical data are flagged for review in the same way.
 * It does not decide doses, does not modify clinical rules and does not promote any clinical state.
 */

export type ReconField = 'weight' | 'age' | 'bp' | 'glucose' | 'crcl' | 'creatinine' | 'onsetMinutes' | 'allergy' | 'anticoagulation';
export const RECON_FIELDS: readonly ReconField[] = ['weight', 'age', 'bp', 'glucose', 'crcl', 'creatinine', 'onsetMinutes', 'allergy', 'anticoagulation'];

/** One written fragment (an engine item, a line or a value typed in a form field). */
export type ReconSource = {
  id: string; text: string; docId: string;
  quantity?:ClinicalDecimal;
  ageMonths?:ClinicalDecimal;
  /** Written order of the fragment across batches (batch first, then offset). */
  order: number;
  /** Offset of the fragment inside its document, when known. */
  offset?: number;
  /** Document text right before the fragment: «Peso 72. 5 kg» may arrive split as «Peso 72.» and «5 kg». See `textBefore`. */
  before?: string;
  /** Document text right after it: «Varón de 60 años» may be the start of «Varón de 60 años, 65». See `textAfter`. */
  after?: string;
  /** Wider document text around it (before, after), only to know whether the sentence of a weight is simple. See `phraseOf`. */
  phrase?: readonly [before: string, after: string];
  /** Structured value typed by the clinician in a form field (already in the field unit). */
  field?: ReconField;
  /** Read only this field from the fragment. */
  only?: ReconField;
};
export type ReconRole = 'stated' | 'correction_new' | 'correction_old' | 'correction_mention';
export type ReconObservation = {
  field: ReconField; value: string; unit: string | null; literal: string; sourceId: string; docId: string; order: number; offset: number; role: ReconRole;
  /** The value exactly as written («1,6 mg/dL», «80 kg»). */
  written: string;
  numericInvalid?: true;
  /** The figure beside the unit is only the tail of a longer or signed number («72 , 5 kg»): `value` and `written` keep it whole. */
  numericDetached?: true;
  /** The sentence of a weight is not simple and known: no reading of its figure is offered, the weight has to be typed. */
  weightUnread?: true;
  /** The figure may be a change of weight or the weight itself: used only after an explicit choice. */
  weightUnclear?: true;
  /** Typed by the clinician in the form field, not read from a text. */
  entered?: true;
  originalValue?:string;
  numericResolution?:NumericChoices;
  quantities?:ClinicalDecimal[];
};
export type ReconStatus = 'absent' | 'single' | 'correction_pending_review' | 'conflicted' | 'reconciled';
export type ReconFieldState = {
  field: ReconField; status: ReconStatus;
  /** Value a calculation may use. Null unless `calcAllowed`. */
  value: string | null;
  /** Value proposed for confirmation (corrected value or the clinician's pick); never usable without a receipt. */
  candidate: string | null;
  /** Distinct values written for the field that are still open (conflict) or the corrected value. */
  options: string[];
  /** Normalised value -> value as first written, for display. */
  written: Record<string, string>;
  superseded: ReconObservation[]; observations: ReconObservation[];
  calcAllowed: boolean; needsReview: boolean; fingerprint: string;
  /** A single weight or age read from the text and not confirmed yet: `candidate` is shown, nothing is calculated with it. */
  unconfirmed?: true;
  numericSourceFingerprint?:string;numericChoices?:NumericChoices;numericLanguage?:string;
};
/** Clinician receipt: valid only for the exact fingerprint and value it names. */
export type ReconReceipt = { field: ReconField; value: string; fingerprint: string; numericSourceFingerprint?:string; numericChoices?:NumericChoices;numericLanguage?:string };
export type Reconciliation = Record<ReconField, ReconFieldState>;

/** Values no longer current: those replaced by a correction and, once the clinician confirms one, every other value written. */
export function replacedValues(entry: ReconFieldState): string[] {
  const values = [...new Set([...entry.superseded.map(observation => observation.value), ...(entry.status === 'reconciled' ? entry.options : [])])];
  return values.filter(value => (entry.status === 'reconciled' ? value !== entry.value : !entry.options.includes(value)));
}

/** «Peso 72⏎5 kg»: the figure after «peso» has no unit of its own, so the line break does not end it. */
const UNFINISHED_WEIGHT = /\b(?:peso|pesa|weight|weighs)\s*[:=]?\s*\d[\d.,]*\s*[\r\n]\s*$/i;
/** What is written around a position: a fragment alone («69 kg») may hide «peso previo» or «madre». */
export function phraseAround(text: string, at: number): string {
  const from = Math.max(0, at - 120), to = at + 80;
  return (from > 0 ? '…' : '') + text.slice(from, to).replace(/\s+/gu, ' ').trim() + (to < text.length ? '…' : '');
}
/** The original phrases of the readings offered: from the document, or from the text the clinician wrote by hand in its place. */
export function originalPhrases(docs: readonly { id: string; text: string }[], items: readonly { key: string; text: string; start: number; edited: boolean; manual: boolean }[], observations: readonly ReconObservation[]): string[] {
  return [...new Set(observations.map(observation => {
    const item = items.find(entry => entry.key === observation.sourceId);
    if (!item) return observation.literal;
    const whole = item.edited || item.manual ? undefined : docs.find(doc => doc.id === observation.docId)?.text;
    return phraseAround((whole ?? item.text).normalize('NFC'), Math.max(0, observation.offset - (whole === undefined ? item.start : 0)));
  }))];
}
/** Keep the preceding written context: a line break alone never completes a figure. */
export function textBefore(docs: readonly { id: string; text: string }[], item: { docId: string; start: number; edited: boolean; manual: boolean }): string {
  if (item.edited || item.manual) return '';
  const lead = (docs.find(doc => doc.id === item.docId)?.text ?? '').slice(Math.max(0, item.start - 60), item.start).normalize('NFC');
  return lead;
}
export function textAfter(docs: readonly { id: string; text: string }[], item: { docId: string; end: number; edited: boolean; manual: boolean }): string {
  if (item.edited || item.manual) return '';
  return (docs.find(doc => doc.id === item.docId)?.text ?? '').slice(item.end, item.end + 60).normalize('NFC');
}
/** The document around a fragment, up to 600 characters on each side: enough for the whole sentence of a weight and the one before. */
export function phraseOf(docs: readonly { id: string; text: string }[], item: { docId: string; start: number; end: number; edited: boolean; manual: boolean }): readonly [string, string] {
  const text = item.edited || item.manual ? '' : docs.find(doc => doc.id === item.docId)?.text ?? '';
  return [text.slice(Math.max(0, item.start - 600), item.start).normalize('NFC'), text.slice(item.end, item.end + 600).normalize('NFC')];
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const num = (value: string) => {const n=parseDecimal(value);return n===null?value:String(n);};

function fnv(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) { hash ^= text.charCodeAt(index); hash = Math.imul(hash, 0x01000193) >>> 0; }
  return hash.toString(16).padStart(8, '0');
}

/** Explicit correction of an earlier statement (es/pt/en). */
export const CORRECTION = /(?:^|[\s(¡¿"«])(?:correc(?:c)?ion|correcao|correction|corrigido|corrigida|corrijo|corrige|se corrige|rectificacion|rectifico|retificacao|errata|fe de erratas|dato corregido|amended|corrected)\b/;
/** A value written as the one being replaced inside a correction: «(não 78 kg)», «en lugar de 78 kg», «antes 78 kg». */
const OLD_MARK = /(?:\b(?:no|nao|not|en lugar de|em vez de|instead of|antes|previamente|en vez de|no es|nao e|era|erroneamente|erroneo|errado)\s*[:=]?\s*$)/;
/** Weights that are not the current measured weight (previous, usual, ideal, estimated, dry...). */
/**
 * REG-CONC-02A: a laboratory value dated in the past by its own clause («creatinina 0,9 mg/dL hace 6 meses», «Cr basal 0,9»,
 * «creatinine 1.0 two months ago») is not the current value: it never becomes a critical fact. The literal stays in the history.
 */
const HISTORICAL_VALUE = /\b(?:hace|ha) (?:\d+|un|una|uno|unos|unas|dos|tres|varios|varias|alguns|algumas) (?:dias?|semanas?|mes(?:es)?|anos?)\b|\b(?:\d+|one|two|three|several|a few) (?:days?|weeks?|months?|years?) ago\b|\b(?:previ[oa]s?|anterior(?:es)?|basal|antigu[oa]s?|historic[oa]s?|baseline|previous|prior)\b/;
/** A value explicitly written as the current one. */
const CURRENT_VALUE = /\b(?:actual(?:es|mente)?|ahora|hoy|current(?:ly)?|now|today|atual(?:mente)?|agora|hoje)\b/;
const DATED_FIELDS: ReadonlySet<ReconField> = new Set<ReconField>(['creatinine', 'crcl', 'glucose']);
const NOT_CURRENT_WEIGHT = /\b(?:previ[oa]|anterior|habitual|basal|ontem|ayer|estimad[oa]|peso seco|ideal|ajustad[oa]|objetivo|hace \d|ha \d|havia|(?:estimated|previous|prior|usual|dry|ideal|adjusted|target|birth|discharge) (?:body )?weight|weight at birth|al nacer|ao nascer|peso (?:al|na|a la|ao) alta|estimated(?=\s*\)))\b/;
/** Fields whose unit may be written once after several values («28 vs 45 mL/min», «78 ou 80 kg», «0,9-1,6 mg/dL»). */
const SHARED_UNIT: ReadonlySet<ReconField> = new Set<ReconField>(['weight', 'crcl', 'glucose', 'creatinine']);
/** A bare value right before a value with unit, joined by a comparison, alternative, range word or slash (folded text): «78/80 kg», «110/310 mg/dL». Blood pressure is not a shared-unit field, so «120/80» never reaches this rule. */
const SHARED_PREVIOUS = /(?<![\d.,/])(\d{1,4}(?:[.,]\d+)?)(?:\s*(?:-|–|→|->|\/)\s*|\s+(?:vs\.?|versus|frente a|face a|o|u|ou|or|y|e|and|a|ate|to)\s+)$/;
/** «72-5 kg», «Peso 72/5 kg»: a sign joins two weights only when they can be a range («78/80 kg»); otherwise it is one figure badly
 * written, and neither half is offered. */
const isSplitWeight = (prev: RegExpExecArray, next: string) => {
  const from = parseDecimal(prev[1] ?? ''), to = parseDecimal(/^\d+(?:[.,]\d+)?/.exec(next)?.[0] ?? '');
  return /[-\u2010-\u2015/]\s*$/.test(prev[0]) && !(from !== null && to !== null && from < to && to < 2 * from);
};
/** «72, o quizás 80 kg», «60 o 65 años»: an alternative that shares its unit, in any field whose value is written before its unit. */
const ALTERNATIVE_PREVIOUS = new RegExp(ALTERNATIVE_FIGURE, 'u');

/** A full date ends its own figures. Clock times use the shared measurement rule and its weight-pair guard. */
const CLOSED_DATE = /(?<![\d/.:-])((?:\d{1,2}[/.-]\d{1,2}[/.-](?:19|20)\d{2}|(?:19|20)\d{2}-\d{2}-\d{2}))(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d)/g;
/** «Tª 36.5» closes like any labelled value; «t » is a label of the same length that the shared rule already knows. */
const TEMPERATURE_ORDINAL = /(?<![\p{L}\p{N}])[Tt]\u00aa/gu;
const TEMPERATURE_MARK = /(?<![\p{L}\d])t\u00aa/gu;
/** Same length as `folded`. Weight and age follow the rule shared with FAST and the server; a laboratory name never closes its
 * own first value, or «Glucemia 110 - 310 mg/dL» would lose the 110. */
const closedText = (folded: string, field: ReconField) =>
  (field === 'weight' || field === 'age' ? separateMeasurementsInPlace(folded.replace(TEMPERATURE_MARK, 't ')) : folded).replace(CLOSED_DATE, (_, date: string, gap: string) => date + ';'.padEnd(gap.length));
/** The years written from `start` to `end` of the document are not clearly the age. */
export const isWrittenAgeUnclear = (text: string, start: number, end: number): boolean => {
  const lead = fold(text.slice(0, start)), age = fold(text.slice(start, end));
  return isAgeUnclear(closedText(lead + age + fold(text.slice(end)), 'age'), lead.length, lead.length + age.length);
};
/** The weight written after `before` is in a sentence with something unknown: same rule as FAST and the server, line breaks kept. */
const isWrittenWeightUnclear = (before: string, figure: string, after: string): boolean => {
  const plain = (text: string) => foldAccents(text.replace(TEMPERATURE_ORDINAL, 'temp ')).replace(/[^\S\n]+/gu, ' ');
  const lead = endLossLines(plain(markWeightSigns(before + figure).slice(0, before.length))), weight = plain(figure), written = lead + weight + plain(after);
  return isWeightUnclear(separateMeasurements(written), written, lead.length, lead.length + weight.length);
};
/** The whole figure, sign included, that ends right before the tail. */
const DETACHED_HEAD = /(?:[\d\ufffd][\d\s.,'\u2019\u2018`\u00b7\u066b\u066c/\u2010-\u2015\u2212\ufffd\uff0c\uff0e-]*|[+\u2212\uff0b\uff0d\u2010-\u2015-][\s.,\u2010-\u2015-]*)$/u;

type Pattern = { field: ReconField; re: RegExp; context?: RegExp; unit: string | null; value: (match: RegExpMatchArray) => string };
const PATTERNS: Pattern[] = [
  // «28 kg/m2» and «28 kg m²» are a body-mass index, not a weight.
  { field: 'weight', re: /(?<![a-z\d])([+\u2212\uff0b\uff0d-]?(?:\ufffd*\d[\d.,]*(?:e[+-]?\d+)?\ufffd*|\ufffd+|infinity|nan))\s*(?:kg|kgs|quilos?|kilos?)\b(?!\s*(?:[/.*\u00b7]\s*)?m\s?\^?\s?[-\u2212]?\s?[2\u00b2])/g, unit: 'kg', value: m => num(m[1] ?? '') },
  { field: 'age', re: /(?<![a-z\d.,])([+\u2212\uff0b\uff0d-]?(?:\ufffd*\d[\d.,]*(?:e[+-]?\d+)?\ufffd*|\ufffd+|infinity|nan))\s*(?:anos|a\.|years?)\b(?!\s*(?:de evolucion|de evolucao|atras|ago))/g, context: /\b(?:edad|idade|age|paciente|doente|varon|hombre|mujer|homem|mulher|male|female|anos de edad)\b/, unit: 'years', value: m => num(m[1] ?? '') },
  { field: 'bp', re: /(?<![a-z\d.,])([+\u2212\uff0b\uff0d-]?(?:\d[\d.,]*(?:e[+-]?\d+)?|infinity|nan))\s*\/\s*([+\u2212\uff0b\uff0d-]?(?:\d(?:[\d.,]*\d)?(?:e[+-]?\d+)?|infinity|nan))(?:\s*mm\s*hg)?/g, context: /\b(?:pa|ta|tension|presion|pressao|bp|mm\s*hg)\b/, unit: 'mmHg', value: m => `${m[1]}/${m[2]}` },
  { field: 'glucose', re: /(?<![a-z\d.,])([+\u2212\uff0b\uff0d-]?(?:\d[\d.,]*(?:e[+-]?\d+)?|infinity|nan))\s*(mg\s*\/\s*dl|mmol\s*\/\s*l)\b/g, context: /\b(?:glucemia|glicemia|glucosa|glicose|glucose|glu|bmtest|dextro)\b/, unit: null, value: m => `${num(m[1] ?? '')} ${fold(m[2] ?? '').replace(/\s/g, '')}` },
  { field: 'crcl', re: /(?<![a-z\d.,])([+\u2212\uff0b\uff0d-]?(?:\d[\d.,]*(?:e[+-]?\d+)?|infinity|nan))\s*ml\s*\/\s*min\b(?!\s*(?:\/|por)\s*1)/g, context: /\b(?:clcr|crcl|aclaramiento|depuracao|clearance)\b/, unit: 'mL/min', value: m => num(m[1] ?? '') },
  { field: 'creatinine', re: /(?<![a-z\d.,])([+\u2212\uff0b\uff0d-]?(?:\d[\d.,]*(?:e[+-]?\d+)?|infinity|nan))\s*(mg\s*\/\s*dl|[µu]mol\s*\/\s*l)\b/g, context: /\b(?:creatinina|creatinine|cr)\b/, unit: null, value: m => `${num(m[1] ?? '')} ${fold(m[2] ?? '').replace(/\s/g, '').replace('µ', 'u')}` },
  { field: 'onsetMinutes', re: /(?<![a-z\d.,])([+\u2212\uff0b\uff0d-]?(?:\d[\d.,]*(?:e[+-]?\d+)?|infinity|nan))\s*min(?:utos?)?\b/g, context: /\b(?:ultima vez|last known well|inicio|comienzo|onset)\b/, unit: 'min', value: m => num(m[1] ?? '') },
];
const MENTIONS: [ReconField, RegExp][] = [
  ['allergy', /\b(?:alergi\w*|alerg\w*|allerg\w*)\b/],
  ['anticoagulation', /\b(?:anticoagul\w*|apixaban\w*|rivaroxaban\w*|edoxaban\w*|dabigatran\w*|warfarin\w*|varfarin\w*|acenocumarol\w*|sintrom|heparina\w*|enoxaparina\w*|fondaparinux|tinzaparina\w*|bemiparina\w*)\b/],
];

/** Observations of critical fields written in one fragment, with their role (stated value, corrected value, replaced value). */
export function observationsOf(written: ReconSource): ReconObservation[] {
  // «bajó» may arrive as two characters: every position below is counted on the composed text.
  const source: ReconSource = { ...written, text: written.text.normalize('NFC'), ...(written.before === undefined ? {} : { before: written.before.normalize('NFC') }) };
  // The engine may split a number from its own unit at a newline. Rejoin that written span, never invent a digit.
  if (!source.field && /^\s*(?:kg|anos|years?)\b/i.test(source.text) && source.before) {
    const head = /[^\n;!?]*\d[ \t]*[\r\n]\s*$/.exec(source.before);
    if (head) return observationsOf({...source,text:head[0]+source.text,before:source.before.slice(0,head.index),...(source.phrase?{phrase:[source.phrase[0].slice(0,-head[0].length),source.phrase[1]] as const}:{}),offset:(source.offset??0)-head[0].length});
  }
  const offset = source.offset ?? 0;
  const base = { sourceId: source.id, docId: source.docId, order: source.order, literal: source.text };
  if(source.field==='age'&&source.ageMonths){
    const years=ageFromMonths(source.ageMonths);
    const raw=source.ageMonths.origin.kind==='decimal_control'?numericText(source.ageMonths):source.ageMonths.origin.raw;
    if(years!==null&&source.text===raw+' months')return [{...base,field:'age',value:String(years),unit:'years',offset,role:'stated',written:source.text,entered:true}];
  }
  if (source.field) {
    const value = source.text.trim();
    const unit=source.field==='weight'?'kg':'years';
    const supplied=source.quantity;
    const validSupplied=(source.field==='weight'||source.field==='age')&&supplied&&clinicalNumber(supplied,{unit,...(source.field==='weight'?{minimum:'1',maximum:'180'}:{})})!==null&&
      (numericText(supplied)===source.text||supplied.origin.kind!=='decimal_control'&&supplied.origin.raw===source.text);
    const candidate=validSupplied?supplied:!supplied&&(source.field==='weight'||source.field==='age')&&source.text===value?unambiguousQuantity(value,unit):null;
    const quantity=candidate&&clinicalNumber(candidate,{unit,...(source.field==='weight'?{minimum:'1',maximum:'180'}:{minimum:'0',maximum:'120'})})!==null?candidate:null;
    return value ? [{ ...base, field: source.field, value:quantity?numericText(quantity):source.field === 'weight' || source.field === 'age' ? num(value) : value, unit: null, offset, role: 'stated', written: value, entered: true as const,
      ...(quantity?{quantities:[quantity]}:{}),
      ...((source.field==='weight'||source.field==='age')&&!quantity?{numericInvalid:true as const}:{}) }] : [];
  }
  const folded = fold(source.text);
  // A correction cue applies only to its own sentence: «Corrección: la creatinina es 1,6 mg/dL. Peso 62 kg.» corrects creatinine only.
  const sentences: [number, number][] = [];
  { let from = 0; for (const cut of folded.matchAll(/(?:(?<!\bvs)\.|[;!?])(?=\s+\S)/g)) { const end = (cut.index ?? 0) + 1; sentences.push([from, end]); from = end; } sentences.push([from, folded.length]); }
  const correctionAt = (at: number) => sentences.some(([a, b]) => at >= a && at < b && CORRECTION.test(folded.slice(a, b)));
  const correction = CORRECTION.test(folded);
  const out: ReconObservation[] = [];
  for (const pattern of PATTERNS) {
    if (source.only && pattern.field !== source.only) continue;
    const closed = closedText(folded, pattern.field);
    const lead = source.before ?? '';
    const whole = lead ? closedText(fold(lead) + folded, pattern.field) : closed;
    const around = pattern.field === 'age' ? closedText(fold(lead) + folded + fold(source.after ?? ''), 'age') : '';
    for (const found of closed.matchAll(pattern.re)) {
      // HC-PR221-CLN-01 (Gemini ADV-06; not the identity ADV-06 of engine.defects): «ClCr 28 vs 45 mL/min», «Peso 78 vs 80 kg», «28-45 mL/min»: every value that shares the unit
      // written after the last one is read too, with that unit, so both reach the reconciliation (conflict) instead of only the last.
      const chain: RegExpMatchArray[] = [found];
      const sharedUnit = source.text.slice(found.index ?? 0, (found.index ?? 0) + found[0].length).trim().replace(/^\d{1,4}(?:[.,]\d+)?\s*/, '');
      if (pattern.field !== 'bp') {
        let end = found.index ?? 0;
        for (let step = 0; step < 4; step += 1) {
          const from = Math.max(0, end - 40);
          const prev = (SHARED_UNIT.has(pattern.field) ? SHARED_PREVIOUS.exec(closed.slice(from, end)) : null) ?? ALTERNATIVE_PREVIOUS.exec(closed.slice(from, end));
          if (!prev || pattern.field === 'weight' && isSplitWeight(prev, closed.slice(end))) break;
          const start = from + (prev.index ?? 0);
          const bare = Object.assign([prev[1] ?? '', prev[1] ?? '', found[2] ?? ''], { index: start }) as unknown as RegExpMatchArray;
          chain.unshift(bare);
          end = start;
        }
      }
      // The parameter name must be written just before its value: «Glucemia 110 mg/dL, creatinina 1,2 mg/dL» is not two glucoses.
      // The dot of «vs.» ends no clause (Work 07/12): «ClCr 28 vs. 45 mL/min» keeps ClCr for 45 instead of reading only 28.
      const named = (at: number) => {
        if (!pattern.context) return true;
        const prefix = folded.slice(Math.max(0, at - 40), at);
        return pattern.context.test(prefix.slice(Math.max(...[...prefix.matchAll(/;|,(?!\d)|(?<!\bvs)\.\s/g)].map(entry => (entry.index ?? -1) + 1), 0)));
      };
      // Values joined by one shared unit share the name written before the first of them: «ClCr calculado por Cockcroft-Gault de 28 vs 45 mL/min» is two clearances, never a lone 28.
      const groupNamed = named(chain[0]?.index ?? 0);
      // Own clause only: from the last separator (or «vs») before the value to the next separator after it.
      const clauseAt = (match: RegExpMatchArray, mark: RegExp) => {
        const at = match.index ?? 0;
        const head = folded.slice(Math.max(0, at - 40), at);
        const lead = head.slice(Math.max(...[...head.matchAll(/;|,(?!\d)|\.\s|\b(?:vs|versus|frente a|face a)\b/g)].map(entry => (entry.index ?? -1) + entry[0].length), 0));
        const tail = folded.slice(at + match[0].length).split(/;|,(?!\d)|\.(?:\s|$)|\b(?:vs|versus|frente a|face a)\b/)[0] ?? '';
        return mark.test(lead) || mark.test(tail);
      };
      const historicalAt = (match: RegExpMatchArray) => clauseAt(match, HISTORICAL_VALUE);
      // A date written before the name or after the shared unit dates the whole group: «Glucemia previa 110 vs 310 mg/dL» or «Creatinina 0,9 vs 1,6 mg/dL basal»
      // is no current value, never a lone 310 or 0,9 with calculation allowed. A value marked current keeps its own date: «basal 0,9 vs 1,6 mg/dL actual» is 1,6.
      const first = chain[0], last = chain[chain.length - 1];
      const groupHistorical = chain.length > 1 && DATED_FIELDS.has(pattern.field) && !!first && !!last && !(correction && correctionAt(first.index ?? 0))
        && (historicalAt(first) || historicalAt(last)) && !chain.some(match => clauseAt(match, CURRENT_VALUE));
      if (groupHistorical) continue;
      // «Ha perdido 5 kg» says nothing about the weight; «ha bajado de 77 a 72 kg» may, so it needs an explicit choice.
      const change = pattern.field === 'weight' && first && last
        ? weightChangeAt(lead + source.text, lead.length + (first.index ?? 0), lead.length + (found.index ?? 0) + found[0].length) : null;
      if (change === 'change') continue;
      const [wideBefore, wideAfter] = source.phrase ?? [lead, source.after ?? ''], to = (found.index ?? 0) + found[0].length;
      // «78/80 kg» and «72 o 80 kg» are read as a whole; «72 y 5 kg» leaves the 72 without an explanation.
      const together = !chain.slice(1).some((next, i) => /(?:^|\s)(?:y|e|and)\s/u.test(folded.slice((chain[i]?.index ?? 0) + (chain[i]?.[1]?.length ?? 0), next.index))), from = (together ? first?.index : found.index) ?? 0;
      const unread = pattern.field === 'weight' && isWrittenWeightUnclear(wideBefore + source.text.slice(0, from), source.text.slice(from, to), source.text.slice(to) + wideAfter);
      for (const match of chain) {
      const at = match.index ?? 0;
      if (!groupNamed && !named(at) || pattern.field === 'age' && isDuration(closed, at, at + match[0].length)) continue;
      const before = folded.slice(Math.max(0, at - 24), at);
      const wholeOnly = pattern.field === 'weight' || pattern.field === 'age';
      // «Peso ,5 kg», «Peso 7O,5 kg»: the figure is only the end of another one.
      const malformedSign=/[+\u2212\uff0b\uff0d-]$/.test(before) && !/\d-$/.test(before) || wholeOnly && /(?:(?:^|\s)|\d[ol])[.,\uff0c\uff0e]$/.test(before);
      // Values joined to an earlier one by their shared unit stay separate options; any other tail refuses the whole number.
      const upTo = lead.length + at, asWritten = (fold(lead) + folded).slice(0, upTo);
      const headText = pattern.field === 'bp' || match !== first ? null : pattern.field === 'weight' && UNFINISHED_WEIGHT.test(asWritten) ? asWritten : isDetachedRemainder(whole, upTo) && (wholeOnly || !/[a-z]\s+[-\u2010-\u2015]\s+$/.test(asWritten)) ? whole.slice(0, upTo) : null;
      const head = headText === null ? null : DETACHED_HEAD.exec(headText) ?? { 0: '', index: upTo };
      const numeric=head||unread||wholeOnly&&match===found&&hasAlternativeAfter(closed,match)||pattern.field==='age'&&isAgeUnclear(around,upTo,upTo+match[0].length)?null:/\d-$/.test(before)?parseDecimal(match[1]??''):parseMatchedDecimal(closed,match);
      // Compare the written decimal before Number can round it onto either boundary.
      const outsideWeight=pattern.field==='weight'&&numeric!==null&&
        (compareDecimals(match[1]??'','1')<0||compareDecimals(match[1]??'','180')>0);
      const insideNegatedParen = /\(\s*(?:no|nao|not)\b[^)]*$/.test(folded.slice(0, at));
      const corrected = correction && correctionAt(at);
      const numericPrefix = whole.slice(0, upTo).split(/[,;.\n]|\bsino\b/).pop() ?? '';
      const negatedQuantity = /\b(?:no|sin|sem|nao|not|without|niega|denies|deny)(?:\s+\w+){0,3}\s*$/.test(numericPrefix);
      if (wholeOnly && !corrected && negatedQuantity) continue;
      if (pattern.field === 'weight' && !corrected && NOT_CURRENT_WEIGHT.test(folded)) continue;
      // REG-CONC-03B: «435 mg/dL (24,1 mmol/L)» is one value written in two units, not two discordant values.
      if ((pattern.field === 'glucose' || pattern.field === 'creatinine') && /\d\s*(?:mg\s*\/\s*dl|[µu]?mol\s*\/\s*l)\s*\(\s*(?:=|~|≈)?\s*$/.test(folded.slice(Math.max(0, at - 24), at))) continue;
      if (DATED_FIELDS.has(pattern.field) && !corrected && historicalAt(match)) continue;
      const old = corrected && (OLD_MARK.test(before) || insideNegatedParen);
      // Gemini 07/12 (W01C4-GEM-03): a value read before the shared unit («28» of «28 vs 45 mL/min») is shown with that unit as
      // written after the last value, so labels and choices never show a bare «28».
      const literal = (lead + source.text).slice(head ? head.index : upTo, upTo + match[0].length).trim();
      const unit=pattern.unit??(pattern.field==='glucose'||pattern.field==='creatinine'?
        fold(match[2]??'').replace(/\s/g,'').replace('µ','u')==='mg/dl'?'mg/dL':pattern.field==='glucose'?'mmol/L':'µmol/L':'');
      const quantity=!malformedSign&&!outsideWeight&&numeric!==null?unambiguousQuantity(match[1]??'',unit):null;
      const second=pattern.field==='bp'&&parseMatchedDecimal(folded,match,2)!==null?unambiguousQuantity(match[2]??'',unit):null;
      const read = outsideWeight ? match[1]??'' : head ? head[0] + pattern.value(match) : pattern.value(match);
      // An unreadable figure is kept as it was written, never with the internal mark.
      const value = read.includes(UNREADABLE) ? (fold(lead) + folded).slice(head ? head.index : upTo, upTo + (match[1]??'').length) : read;
      out.push({ ...base, field: pattern.field, value, unit: pattern.unit, offset: offset + at, role: corrected ? (old ? 'correction_old' : 'correction_new') : 'stated',
        ...(quantity&&(pattern.field!=='bp'||second)?{quantities:second?[quantity,second]:[quantity]}:{}),
        ...(malformedSign||outsideWeight||numeric===null||pattern.field==='bp'&&(parseMatchedDecimal(folded,match,2)===null||!Number.isInteger(parseDecimal(match[1]??''))||!Number.isInteger(parseDecimal(match[2]??'')))?{numericInvalid:true as const}:{}),
        ...(head?{numericDetached:true as const}:{}),
        ...(unread?{weightUnread:true as const}:{}),
        ...(change?{weightUnclear:true as const}:{}),
        written: match === found ? literal : `${literal} ${sharedUnit}`.trim() });
      }
    }
  }
  if (correction && !source.only) {
    for (const [field, re] of MENTIONS) {
      const sentence = sentences.find(([a, b]) => CORRECTION.test(folded.slice(a, b)) && re.test(folded.slice(a, b)));
      if (sentence) { const text = source.text.slice(...sentence).trim(); out.push({ ...base, field, value: text, unit: null, offset: offset + sentence[0], role: 'correction_mention', written: text }); }
    }
  }
  return out;
}

const fingerprintOf = (observations: ReconObservation[]) =>
  `${observations[0]?.field ?? 'none'}-${fnv(JSON.stringify(observations.map(entry => [entry.value, entry.role, entry.docId, entry.offset, entry.sourceId])))}`;

function stateOf(field: ReconField, observations: ReconObservation[], receipts: ReconReceipt[],numericLanguage?:string): ReconFieldState {
  const originalFingerprint=fingerprintOf(observations);
  const numericSourceFingerprint=JSON.stringify(observations.map(observationIdentity));
  const numericChoices:NumericChoices=Object.assign({},...receipts.filter(entry=>entry.field===field&&entry.numericSourceFingerprint===numericSourceFingerprint&&(!numericLanguage||entry.numericLanguage===numericLanguage)).map(entry=>entry.numericChoices??{}));
  const acceptedChoices=validNumericChoices(observations,numericChoices);
  observations=observations.map(entry=>resolveNumericObservation(entry,acceptedChoices));
  const effectiveChoices=acceptedChoices;
  const resolved=observations.some(entry=>entry.numericResolution!==undefined);
  const fingerprint=resolved?originalFingerprint+'~numeric:'+fnv(JSON.stringify(effectiveChoices)):originalFingerprint;
  const receipt = [...receipts].reverse().find(entry => entry.field === field && entry.fingerprint === fingerprint);
  const written: Record<string, string> = {};
  for (const entry of observations) written[entry.value] ??= entry.written;
  const empty = { field, observations, fingerprint, numericSourceFingerprint,numericChoices:effectiveChoices,...(numericLanguage?{numericLanguage}:{}), written, superseded: [] as ReconObservation[] };
  if (!observations.length) return { ...empty, status: 'absent', value: null, candidate: null, options: [], calcAllowed: false, needsReview: false };
  // A malformed observation is not absence. A receipt selecting another value
  // cannot silently erase it; require an explicit, later canonical correction.
  const invalid=observations.filter(entry=>entry.numericInvalid&&entry.role!=='correction_old'
    && !observations.some(next=>!next.numericInvalid&&next.role==='correction_new'
      && (next.order>entry.order||next.order===entry.order&&next.offset>entry.offset)));
  // The weight typed by the clinician is kept beside a sentence that is not read. Where that sentence says another figure, the typed one asks for its confirmation.
  const typed=[...new Set(observations.filter(entry=>entry.entered&&!entry.numericInvalid).map(entry=>entry.value))];
  if(invalid.length&&typed.length===1&&invalid.every(entry=>entry.weightUnread)&&observations.every(entry=>entry.weightUnread||entry.value===typed[0])){
    if(invalid.every(entry=>entry.value===typed[0]))return {...empty,status:'single',value:typed[0]!,candidate:typed[0]!,options:typed,calcAllowed:true,needsReview:false};
    const chosen=receipt?.value===typed[0]?typed[0]!:null;
    return {...empty,status:chosen?'reconciled':'conflicted',value:chosen,candidate:chosen,options:typed,calcAllowed:Boolean(chosen),needsReview:!chosen};
  }
  if(invalid.length)return {...empty,status:'conflicted',value:null,candidate:null,options:[],calcAllowed:false,needsReview:true};
  const corrections = observations.filter(entry => entry.role === 'correction_new' || entry.role === 'correction_mention');
  if (corrections.length) {
    const latestOrder = Math.max(...corrections.map(entry => entry.order));
    const latest = corrections.filter(entry => entry.order === latestOrder);
    const candidates = [...new Set(latest.map(entry => entry.value))];
    // Everything written before the latest correction (and the values it names as replaced) is superseded, never deleted.
    const superseded = observations.filter(entry => !latest.includes(entry) && (entry.order <= latestOrder || entry.role === 'correction_old'));
    const namedOld=new Set(observations.filter(entry=>entry.role==='correction_old'&&entry.order===latestOrder).map(entry=>entry.value));
    const independent=observations.filter(entry=>entry.docId==='episode' && !candidates.includes(entry.value) && !namedOld.has(entry.value));
    const after = observations.filter(entry => entry.order > latestOrder && entry.role !== 'correction_old').concat(independent);
    const options = [...new Set([...candidates, ...after.map(entry => entry.value)])];
    if (options.length > 1) {
      const chosen = receipt && options.includes(receipt.value) ? receipt.value : null;
      return { ...empty, superseded:superseded.filter(entry=>!independent.includes(entry)), status: chosen ? 'reconciled' : 'conflicted', value: chosen, candidate: chosen, options, calcAllowed: Boolean(chosen), needsReview: !chosen };
    }
    const candidate = candidates[0] ?? null;
    const confirmed = Boolean(receipt && receipt.value === candidate);
    return { ...empty, superseded, status: confirmed ? 'reconciled' : 'correction_pending_review', value: confirmed ? candidate : null, candidate, options, calcAllowed: confirmed, needsReview: !confirmed };
  }
  const options = [...new Set(observations.map(entry => entry.value))];
  if (options.length > 1 || observations.some(entry => entry.weightUnclear)) {
    const chosen = receipt && options.includes(receipt.value) ? receipt.value : null;
    return { ...empty, status: chosen ? 'reconciled' : 'conflicted', value: chosen, candidate: chosen, options, calcAllowed: Boolean(chosen), needsReview: !chosen };
  }
  if(resolved){const chosen=receipt&&receipt.value===options[0]?receipt.value:null;return {...empty,status:chosen?'reconciled':'correction_pending_review',value:chosen,candidate:options[0]??null,options,calcAllowed:Boolean(chosen),needsReview:!chosen};}
  if ((field === 'weight' || field === 'age') && !observations.some(entry => entry.entered)) {
    // The receipt names the exact fragment as well: the same figure in another sentence is another statement.
    const confirmed = receipt?.value === options[0] && receipt?.numericSourceFingerprint === numericSourceFingerprint;
    return confirmed ? { ...empty, status: 'reconciled', value: options[0]!, candidate: options[0]!, options, calcAllowed: true, needsReview: false }
      : { ...empty, status: 'single', value: null, candidate: options[0]!, options, calcAllowed: false, needsReview: false, unconfirmed: true };
  }
  return { ...empty, status: 'single', value: options[0] ?? null, candidate: options[0] ?? null, options, calcAllowed: true, needsReview: false };
}

/** Reconcile every critical field from the written fragments of one episode. */
export function reconcile(sources: ReconSource[], receipts: ReconReceipt[] = [],numericLanguage?:string): Reconciliation {
  const all = [...sources].sort((a, b) => a.order - b.order || (a.offset ?? 0) - (b.offset ?? 0)).flatMap(observationsOf);
  return Object.fromEntries(RECON_FIELDS.map(field => [field, stateOf(field, all.filter(entry => entry.field === field), receipts,numericLanguage)])) as Reconciliation;
}

/** Fields whose dependent calculations must stay blocked (pending correction review or unresolved conflict). */
export function blockedFields(state: Reconciliation, fields: readonly ReconField[] = RECON_FIELDS): ReconField[] {
  return fields.filter(field => state[field].needsReview);
}
