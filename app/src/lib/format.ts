import { ALTERNATIVE_AFTER, ALTERNATIVE_FIGURE, DETACHED_REMAINDER, LIST_DASH_CONTEXT, RATE_DRUG, RATE_FIGURE, RATE_FIGURE_UNIT, RATE_START, endsMeasurement } from './closedMeasurements';
const DETACHED_BEFORE = new RegExp(DETACHED_REMAINDER, 'u');
const LIST_BEFORE = new RegExp(LIST_DASH_CONTEXT, 'u');
const RATE_BEFORE = new RegExp(RATE_START, 'u');
const FIGURES = new RegExp(RATE_FIGURE, 'gu');
const DRUGS = new RegExp(RATE_DRUG, 'gu');
const OTHER_AFTER = new RegExp('^(?:' + ALTERNATIVE_AFTER + ')', 'u');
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
  else if (last !== undefined || !at) before = before.replace(/[ \t\r\n\f\v,:]+$/, '').split(/[;,\n]/).at(-1)!;
  return [...before.matchAll(FIGURES)].reverse().some(figure => {
    const end = figure.index + figure[0].length;
    return !FIGURE_UNIT.test(before.slice(end, end + 40)) && !endsMeasurement(before.slice(0, end), '40 kg');
  });
}

/** «60 años o 65», «5 mcg/min a 10»: the figure is only one of two. */
export function hasAlternativeAfter(text: string, match: RegExpMatchArray): boolean {
  const end = (match.index ?? 0) + match[0].length;
  return OTHER_AFTER.test(text.slice(end, end + 90));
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
