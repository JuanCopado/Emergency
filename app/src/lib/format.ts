import { ALTERNATIVE_AFTER, ALTERNATIVE_FIGURE, DETACHED_REMAINDER, DURATION_AFTER, DURATION_BEFORE, LIST_DASH_CONTEXT, LIST_NUMBER, RATE_ADJACENT, RATE_ASKED, RATE_DRUG, RATE_ESCALATION, RATE_FIGURE, RATE_FIGURE_UNIT, RATE_FLUID, RATE_HOUR, RATE_LINK, RATE_NEXT, RATE_OF, RATE_OTHER_WORD, RATE_PAIR, RATE_START, RATE_STOP, RATE_SUBSTANCE, RATE_SUBSTANCE_AFTER, RATE_SUBSTANCE_FIRST, RATE_UNKNOWN, endsMeasurement } from './closedMeasurements';
const DETACHED_BEFORE = new RegExp(DETACHED_REMAINDER, 'u');
const LIST_BEFORE = new RegExp(LIST_DASH_CONTEXT, 'u');
const RATE_BEFORE = new RegExp(RATE_START, 'u');
const FIGURES = new RegExp(RATE_FIGURE, 'gu');
const DRUGS = new RegExp(RATE_DRUG, 'gu'), HOUR = new RegExp(RATE_HOUR, 'u'), UNKNOWN_RATE = new RegExp(RATE_UNKNOWN, 'u');
const OF = new RegExp(`^(?:${RATE_OF})`, 'u'), ASKED = new RegExp(`^(?:${RATE_ASKED})`, 'u');
const ITEM_NUMBER = new RegExp(LIST_NUMBER, 'gu'), DRUG = new RegExp(RATE_DRUG, 'u'), ADJACENT = new RegExp(`^(?:${RATE_ADJACENT})`, 'u'), PAIR = new RegExp(RATE_PAIR, 'u');
const OTHER_WORD = new RegExp(RATE_OTHER_WORD, 'u'), OTHER_AT = new RegExp(RATE_OTHER_WORD, 'uy'), DRUG_AT = new RegExp(RATE_DRUG, 'uy'), STOP_AT = new RegExp(RATE_STOP, 'uy'), LINK = new RegExp(RATE_LINK, 'u'), NEXT = new RegExp(`^(?:${RATE_NEXT})`, 'u');
// Sticky: it starts where the unit ends and can still look back at it.
const OTHER_AFTER = new RegExp(ALTERNATIVE_AFTER, 'uy');
const FIGURE_UNIT = new RegExp('^' + RATE_FIGURE_UNIT, 'u');
/** Presentation only: never add grouping separators to clinical values. */
export function formatNumber(value: number, _locale: string, maxDecimals = 3): string {
  void _locale;
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { useGrouping: false, numberingSystem: 'latn', maximumFractionDigits: maxDecimals, minimumFractionDigits: 0 }).format(value);
}

/** Fixed 1-decimal mL/h display (pump setting); arithmetic precision is unchanged. */
export function formatRate(value: number, _locale: string): string {
  void _locale;
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { useGrouping: false, numberingSystem: 'latn', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

/** Display a canonical numeric result without rounding or reparsing its display. */
export function formatCanonicalNumber(value: number, _locale: string): string {
  void _locale;
  if (!Number.isFinite(value)) return '—';
  return String(value);
}

export function unitLabel(unit: string, micro: 'mcg' | 'µg'): string {
  return micro === 'µg' ? unit.replace(/mcg/g, 'µg') : unit;
}

/** Normalize the magnitude of an already syntax-checked, nonzero decimal.
 * Comparing significant digits and position avoids expanding long exponents. */
function decimalMagnitude(text: string): string {
  const [mantissa = '', exponent = '0'] = text.toLowerCase().split('e');
  const [whole = '', fraction = ''] = mantissa.replace(/^[+-]/, '').split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  let end = digits.length;
  while (end > 0 && digits[end - 1] === '0') end--;
  return digits.slice(0, end) + 'e' + (digits.length - fraction.length + Number(exponent));
}

/** Manual clinical input: nonnegative point decimal, no sign, whitespace or exponent.
 * A thousands-shaped token (1.000, 12.345) is ambiguous and must be re-entered
 * without grouping/trailing zeros. Source quotations are never parsed here. */
export function parseFiniteDecimal(input: string, preserveInteger = false): number | null {
  const text = input;
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)
      || /^[1-9]\d{0,2}\.\d{3}$/.test(text)) return null;
  const value = Number(text);
  // A nonzero mantissa may underflow to zero before case-specific validation.
  if (value === 0 && /[1-9]/.test(text.split(/e/i)[0] ?? '')) return null;
  // For an integer gate verify the decimal the server would actually receive.
  if (preserveInteger && value !== 0 && Number.isInteger(value)
      && decimalMagnitude(text) !== decimalMagnitude(String(value))) return null;
  return Number.isFinite(value) ? value : null;
}

/** Non-negative infusion input. A comma is rejected, never silently reinterpreted. */
export function parseDecimal(input: string): number | null {
  return parseFiniteDecimal(input);
}

/** Lexical recognition is deliberately wider than acceptance: extract the whole
 * numeric-looking token, then reject it through parseDecimal. Never rescue a
 * valid prefix or silently omit a malformed observation beside a valid one.
 * U+FFFD is UNREADABLE of closedMeasurements.ts: something written inside the number. */
export const NUMERIC_TOKEN_PATTERN = String.raw`[+\u2212\uff0b\uff0d-]?(?:\ufffd*\d+(?:(?:[.,]|[ \t\u00a0\u202f]+(?=\d))\d+)*(?:e[+-]?\d+)?\ufffd*|\ufffd+|nan|infinity)`;

/** True when a number is only the tail of a longer or signed one: "72 , 5", "72 - 5", "72'5", "1/2", "+ 5".
 * "peso - 5 kg" may be a loss of 5 kg. Used beside weight, age and dose units. */
export function isDetachedRemainder(text: string, offset: number): boolean {
  const before = text.slice(0, offset);
  // A spaced dash is not permission to discard a sign. Only an explicit list
  // boundary, a subject label or an already complete age permits a list dash.
  const dash = /[-\u2010-\u2015]\s*$/.exec(before);
  if(dash && !LIST_BEFORE.test(before.slice(0,dash.index)))return true;
  return DETACHED_BEFORE.test(before);
}

/** The same for a rate: «a 5 mcg/min» is a dose only where nothing else fits, and no loose figure may stand between the drug and it. */
export function isDetachedRate(text: string, offset: number): boolean {
  const at = /(?<![a-z])a\s*$/.exec(text.slice(0, offset));
  let before = text.slice(0, at ? at.index : offset);
  if (at ? !RATE_BEFORE.test(before) : isDetachedRemainder(text, offset)) return true;
  const drugs = [...before.matchAll(DRUGS)].map(drug => drug.index + drug[0].length), last = drugs.at(-1);
  // «FC 35, isoprenalina a 5 mcg/min»: what is written before the drug is not a dose, unless «de 2 isoprenalina a 5».
  if (last !== undefined && !(at && /^[ \t\r\n\f\v,:]*$/.test(before.slice(last)))) before = before.slice(last);
  else if (last !== undefined || !at) before = before.replace(/[ \t\r\n\f\v,:]+$/, '').split(/[;,\n]|\.\s+(?=[a-z])/).at(-1)!;
  return hasLooseFigure(before);
}

/** A figure that is neither other data («30 mL/h», «FC 40») nor an hour: next to a rate, it may be another rate. */
function hasLooseFigure(text: string): boolean {
  return [...text.matchAll(FIGURES)].reverse().some(figure => {
    const end = figure.index + figure[0].length;
    return !FIGURE_UNIT.test(text.slice(end, end + 40)) && !HOUR.test(text.slice(0, figure.index)) && !endsMeasurement(text.slice(0, end), '40 kg');
  });
}

/** «2 mcg/min y si no responde 10», «isoprenalina 2, subir isoprenalina a 10 mcg/min»: two rates are written, none is chosen. */
export function hasSecondRate(text: string, match: RegExpMatchArray): boolean {
  if (UNKNOWN_RATE.test(text)) return true;
  const start = match.index ?? 0, end = start + match[0].length;
  const drugs = [...text.matchAll(DRUGS)].map(drug => ({ name: drug[0].slice(0, 5), start: drug.index, end: drug.index + drug[0].length }));
  const before = drugs.filter(drug => drug.end <= start), again = before.filter(drug => drug.name === before.at(-1)!.name);
  if (again.length > 1 && hasLooseFigure(text.slice(again[0]!.end, again.at(-1)!.start))) return true;
  const own = end + (OF.exec(text.slice(end, end + 60))?.[0].length ?? 0);
  const next = drugs.find(drug => drug.start >= end && drug.start !== own);
  // The next sentences too, where the text itself announces another rate.
  for (const step of text.slice(end).matchAll(ESCALATION)) {
    const from = end + step.index + step[0].length;
    if (hasLooseFigure(text.slice(from, from + 80).split(/[;\n]|\.\s/)[0]!)) return true;
  }
  return hasLooseFigure(text.slice(end, next?.start).replace(/\.{2,}|\u2026/g, ' ').replace(ITEM_NUMBER, ', ').split(/[;,\n]|\.\s/)[0]!);
}

const ESCALATION = new RegExp(RATE_ESCALATION, 'gu'), SUBSTANCE = new RegExp(RATE_SUBSTANCE, 'u'), FLUID = new RegExp(RATE_FLUID, 'u'), FLUID_FIRST = new RegExp(`^[^a-z0-9]*${RATE_FLUID}`, 'u'), SUBSTANCE_FIRST = new RegExp(RATE_SUBSTANCE_FIRST, 'u'), SUBSTANCE_AFTER = new RegExp(`^${RATE_SUBSTANCE_AFTER}`, 'u');
const LAST = new RegExp(`^\\s*[,;.]\\s*(?:${RATE_DRUG})\\s*(?:[,;.]|$)`, 'u');
const ROUTE = /^(?:bomba|via|central|periferica|cvc|vvp|linea|luz|perfusion|infusion|pump|line)$/;
const PARTS = /[;,\n]|\.\s/;
/** The part of the text next to the rate: the last one between commas or stops that has a word. */
const lastWords = (text: string) => text.replace(/(?<![a-z0-9])(?:n[./-]\s?a(?![a-z])\.?|t[34](?![a-z0-9]);?)/g, 'noradrenalina ').replace(/(?<![a-z0-9])b\d{1,2}(?![a-z0-9]);?/g, 'cianocobalamina ').split(PARTS).filter(part => /[a-z]{2}/.test(part)).at(-1) ?? '';
const matchesAt = (pattern: RegExp, text: string, at: number) => { pattern.lastIndex = at; return pattern.test(text); };
/** «10 mcg/min iv de nitroglicerina», «isoprenalina con 10 mcg/min dopamina»: the name after the rate is of another drug. */
function namedAfter(text: string, linked: boolean): boolean {
  const rest = text.split(PARTS)[0]!;
  let owner = linked, soft = false, last = '';
  for (const word of rest.matchAll(/[a-z\u0370-\ud7a3]+/g)) {
    const reason = /^(?:por|by|para|for|hasta|until)$/.test(word[0]);
    if (matchesAt(STOP_AT, rest, word.index) || !linked && (reason || /^(?:con|com|with)$/.test(word[0]))) return false;
    if (/^(?:(?:primer|segund|ultim)[ao]?|first|second)$/.test(word[0])) return true;
    if (matchesAt(DRUG_AT, rest, word.index)) return true;
    if (!/^(?:otra|otro|other)$/.test(word[0]) && matchesAt(OTHER_AT, rest, word.index)) {
      if (owner || !linked) return owner;
      soft = true; last = word[0];
      continue;
    }
    // «por bloqueo de rama» is a reason; «por la bomba de clonidina» is another drug.
    owner = !reason && (owner || /^(?:de|del|of|do|di)$/.test(word[0]) && (!soft || ROUTE.test(last)));
    soft ||= reason; last = word[0];
  }
  return false;
}

/** «atropina 10 mcg/min; isoprenalina», «isoprenalina con 10 mcg/min de atropina». `before` starts after the last isoprenaline, if any. */
function isSubstanceRate(before: string, after: string, own: boolean): boolean {
  if (SUBSTANCE_AFTER.test(after)) return true;
  const adjacent = !own && ADJACENT.test(after) && !/^\s*\n/.test(after);
  if (adjacent && OF.test(after)) return false;
  // «isoprenalina 1 mg en suero a 5 mcg/min» is one preparation; «suero a 10 mcg/min; isoprenalina» is not.
  const part = before.split(PARTS).at(-1)!;
  return SUBSTANCE.test(part) || !adjacent && (own ? FLUID_FIRST.test(part) && PARTS.test(before) : FLUID.test(part)) || !adjacent && SUBSTANCE_FIRST.test(lastWords(before));
}

/** «nitroglicerina 10 mcg/min, iniciar isoprenalina»: a rate is the one of isoprenaline only where the text says so. */
export function isOtherDrugRate(text: string, match: RegExpMatchArray): boolean {
  const start = match.index ?? 0, before = text.slice(0, start), after = text.slice(start + match[0].length);
  const asked = [...text.matchAll(DRUGS)].filter(drug => ASKED.test(drug[0]));
  if (!asked.length) return false;
  const own = asked.filter(drug => drug.index + drug[0].length <= start).at(-1), near = lastWords(before);
  if (isSubstanceRate(own ? before.slice(own.index + own[0].length) : before, after, own !== undefined)) return true;
  if (!own) {
    if (ADJACENT.test(after) && OF.test(after) && !/^\s*\n/.test(after)) return OTHER_WORD.test(near) && DRUG.test(near);
    return !ADJACENT.test(after.replace(/^[ \t\r\n\f\v,;.]+/, '')) || DRUG.test(before) || OTHER_WORD.test(/^\s*[,;.\n]/.test(after) ? before : near);
  }
  const between = before.slice(own.index + own[0].length), separated = PARTS.test(between);
  return DRUG.test(between) || PAIR.test(before.slice(0, own.index)) || OTHER_WORD.test(between)
    || namedAfter(after, separated || LINK.test(between)) || separated && (NEXT.test(after) || LAST.test(after));
}

/** «60 años o 65», «5 mcg/min a 10»: the figure is only one of two. */
export function hasAlternativeAfter(text: string, match: RegExpMatchArray): boolean {
  OTHER_AFTER.lastIndex = (match.index ?? 0) + match[0].length;
  return OTHER_AFTER.test(text);
}

const LASTED_BEFORE = new RegExp(DURATION_BEFORE, 'u'), LASTED_AFTER = new RegExp(DURATION_AFTER, 'uy');
/** «dolor desde hace 2 años», «10 años de evolución»: how long something has lasted, not the age of the patient. */
export function isDuration(text: string, start: number, end: number): boolean {
  return !/^\s*old\b/.test(text.slice(end)) && (LASTED_BEFORE.test(text.slice(Math.max(0, start - 90), start)) || matchesAt(LASTED_AFTER, text, end));
}

const ALTERNATIVE_BEFORE = new RegExp(ALTERNATIVE_FIGURE, 'u');
/** The figures that share the unit of the one at `offset`, in the order written: 72 in "72 o 80 kg". `whole` is false for the tail of another number. */
export function alternativesBefore(text: string, offset: number): { raw: string; whole: boolean }[] {
  const found: { raw: string; whole: boolean }[] = [];
  for (let match = ALTERNATIVE_BEFORE.exec(text.slice(0, offset)); match; match = ALTERNATIVE_BEFORE.exec(text.slice(0, offset))) {
    offset = match.index;
    found.unshift({ raw: match[1]!, whole: !isDetachedRemainder(text, offset) && parseDecimal(match[1]!) !== null });
  }
  return found;
}

/** A free-text extractor must reject the whole numeric token, never its suffix. */
export function parseMatchedDecimal(text: string, match: RegExpMatchArray, group = 1): number | null {
  const raw = match[group];
  if (raw === undefined) return null;
  const offset = (match.index ?? 0) + match[0].lastIndexOf(raw);
  const before = text.slice(0, offset);
  const after = text.slice(offset + raw.length);
  if (/(?:[\d.+\u2212\uff0b\uff0d-]|\d,|(?<![\p{L}\d])\d+[ \t\u00a0\u202f]+)$/u.test(before)
      || /^(?:[\d\ufffd]|[.,]\d|e[+-]?\d)/i.test(after)) return null;
  return parseDecimal(raw);
}
