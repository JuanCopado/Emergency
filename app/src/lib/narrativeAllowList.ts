import * as allow from './narrativeAllowPatterns';
import { endsMeasurement, RATE_FIGURE_UNIT, RATE_HOUR } from './closedMeasurements';

// The isoprenaline dose, the age and the weight are offered only where every nearby word is known (owner contracts of 24/12/2026).
// Same steps as _dose_unclear, _age_unclear and _weight_unclear of clinical/scripts/therapeutic_flow.py; both are held to the same case table.
const pattern = (source: string, flags = 'u') => new RegExp(source, flags);
const NAME = pattern(allow.DOSE_NAME, 'gu'), READ = pattern(allow.DOSE_READ, 'gu'), PER_WEIGHT = pattern(allow.DOSE_PER_WEIGHT, 'gu'), LIST = pattern(allow.DOSE_LIST, 'gu');
const ION = pattern(allow.DOSE_ION, 'gu'), FIGURES = pattern(allow.FIGURE, 'gu'), NAMED = pattern(allow.DOSE_NAME), WORD = pattern(allow.DOSE_WORD);
const UNREAD = pattern(allow.DOSE_UNREAD), FLOW = pattern(allow.DOSE_FLOW), CHANGE = pattern(allow.DOSE_CHANGE);
const DATE = pattern(allow.DOSE_DATE), LABEL = pattern(allow.DOSE_LABEL), EXPLAINED = pattern(allow.DOSE_EXPLAINED), HOUR = pattern(`(?:${RATE_HOUR})$`), UNIT = pattern(`^${RATE_FIGURE_UNIT}`);
const SENTENCE_END = /[;\n\u3002\uff1b]|\.(?=\s|$)/u;

/** A figure, in digits or in words, without a unit, a label or a place in a complete measurement. */
function hasUnexplainedFigure(text: string): boolean {
  return [...text.matchAll(FIGURES)].some(figure => {
    const end = figure.index + figure[0].length, before = text.slice(Math.max(0, figure.index - 40), figure.index), after = text.slice(end, end + 40);
    return !UNIT.test(after) && !EXPLAINED.test(after) && !HOUR.test(before) && !LABEL.test(before) && !endsMeasurement(text.slice(0, end), '40 kg');
  });
}

/** "# " stands for each rate that is read; the number of a list item is not a figure. */
const marked = (text: string) => text.replace(PER_WEIGHT, ' ').replace(READ, ' # ').replace(LIST, '; ');
const isPlain = (sentence: string) => !FLOW.test(sentence) && !DATE.test(sentence) && NAMED.test(sentence) && [...sentence.matchAll(/\p{L}+/gu)].every(word => WORD.test(word[0]));

/** Isoprenaline is named and what is written about its dose is not one plain figure with every nearby word known.
 * `text`: folded; `numbers`: the same with its complete measurements closed. */
export function isDoseUnclear(text: string, numbers: string, negated: (text: string, start: number) => boolean): boolean {
  if ([...text.matchAll(NAME)].every(name => negated(text, name.index))) return false;
  const rest = marked(numbers);
  if (UNREAD.test(rest) || hasUnexplainedFigure(rest)) return true;
  if (!rest.includes('#')) return FLOW.test(rest);
  return CHANGE.test(rest) || marked(text).replace(ION, ' ').split(SENTENCE_END).some(sentence => sentence.includes('#') && !isPlain(sentence));
}

const CLAUSE = pattern(allow.AGE_CLAUSE), AGE_WORD = pattern(allow.AGE_WORD);
const KIN = pattern(allow.AGE_KIN), LONE_FIGURE = pattern(allow.AGE_FIGURE), MARK = pattern(allow.AGE_MARK), END = pattern(allow.AGE_END), THEN = pattern(allow.AGE_THEN);
const SUBJECT = pattern(allow.AGE_SUBJECT), LASTING = pattern(allow.AGE_LASTING), LASTED = pattern(allow.AGE_LASTED), BARE = pattern(allow.AGE_BARE), FOR = pattern(allow.AGE_FOR), CHRONIC = pattern(allow.AGE_CHRONIC);

/** Every word written between separators just before a bare «N years» is known: «dialysis, 5 years» is not an age. */
const isClauseKnown = (before: string) => [...(CLAUSE.exec(before)?.[0] ?? '').matchAll(/\p{L}+/gu)].every(word => AGE_WORD.test(word[0]));

/** The figure from `start` to `end`, its unit included, is the age only after a known subject or alone, and before a known continuation. */
export function isAgeUnclear(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 90), start), after = text.slice(end, end + 60);
  if (KIN.test(before) || LONE_FIGURE.test(before)) return true;
  const mark = MARK.exec(after), rest = after.slice(mark?.[0].length ?? 0), ends = END.test(rest), goesOn = THEN.test(rest);
  if (SUBJECT.test(before)) return !mark && LASTING.test(before) && LASTED.test(rest) || !(ends || goesOn);
  return !(BARE.test(before) && (mark || isClauseKnown(before)) || mark && FOR.test(before)) || CHRONIC.test(before) || !(ends || mark && goesOn);
}

const WEIGHT_WORD = pattern(allow.WEIGHT_WORD), WEIGHT_ONE = pattern(allow.WEIGHT_ONE), WEIGHT_READ = pattern(allow.WEIGHT_READ, 'gu'), WEIGHT_DATE = pattern(allow.WEIGHT_DATE, 'gu');
const WEIGHT_UNIT = pattern(allow.WEIGHT_UNIT), WEIGHT_LABEL = pattern(allow.WEIGHT_LABEL), WEIGHT_NAMED = pattern(allow.WEIGHT_NAMED);
const WEIGHT_FIGURES = pattern(allow.WEIGHT_FIGURE, 'gu'), WEIGHT_LEFT = pattern(allow.WEIGHT_LEFT);
const ODD_SIGN = pattern(allow.WEIGHT_ODD_SIGN), ODD_BEFORE = pattern(allow.WEIGHT_ODD_BEFORE), ODD_AFTER = pattern(allow.WEIGHT_ODD_AFTER);
const SENTENCE_ENDS = new RegExp(SENTENCE_END, 'gu');
const lettersOf = (text: string) => [...text.matchAll(/\p{L}+/gu)].map(word => word[0]);
/** Chinese is known word by word here: the vocabulary of the age takes any. */
const isWeightWord = (word: string) => WEIGHT_WORD.test(word) || WORD.test(word) || /^[a-z]+$/u.test(word) && AGE_WORD.test(word);
/** The figures that say something else are taken out: weights become "#", dates, hours, rates and list numbers disappear. */
const weightMasked = (text: string) => marked(text.replace(WEIGHT_READ, ' # ').replace(WEIGHT_DATE, date => ' '.repeat(date.length)));

/** A figure in words, or in digits without a unit, a name or a place in a complete measurement. */
function isStrayFigure(text: string, figure: RegExpMatchArray): boolean {
  const at = figure.index ?? 0, end = at + figure[0].length, before = text.slice(Math.max(0, at - 60), at), after = text.slice(end, end + 40);
  return !/^[0-9]/u.test(figure[0]) || !(WEIGHT_UNIT.test(after) || WEIGHT_LABEL.test(before) || UNIT.test(after) && !/^[ ]{0,3}%[ ]{0,3}#/u.test(after)
    || LABEL.test(before) || HOUR.test(before) || endsMeasurement(text.slice(0, end), '40 kg'));
}

const KNOWN = pattern(allow.WEIGHT_KNOWN, 'uy'), NAME_END = pattern(allow.WEIGHT_NAME_END);
/** Everything written before the weight is known and complete: nothing, the patient, or known data with their own figures.
 * Only then is the comma of «peso 72,5 kg» a decimal one. Mirror of _known_before_weight in therapeutic_flow.py. */
function isKnownBeforeWeight(text: string): boolean {
  const before = text.replace(NAME_END, '');
  if (before.length > 400) return false;
  for (KNOWN.lastIndex = 0; KNOWN.lastIndex < before.length;) if (!KNOWN.test(before)) return false;
  return true;
}

/** The weight is offered only from a simple sentence with every word, sign and figure known (owner decision of 24/12/2026).
 * `written`: folded, as written; `numbers`: the same with its complete measurements closed. Mirror of _weight_unclear in therapeutic_flow.py. */
export function isWeightUnclear(numbers: string, written: string, start: number, end: number): boolean {
  const opens = Math.max(0, ...[...written.matchAll(SENTENCE_ENDS)].map(mark => mark.index + mark[0].length).filter(at => at <= start));
  const closing = written.slice(end).search(SENTENCE_END), closes = closing < 0 ? written.length : end + closing;
  if (start - opens > 240 || closes - end > 240 || ODD_BEFORE.test(numbers.slice(opens, start)) || ODD_AFTER.test(numbers.slice(end, closes))) return true;
  const sentence = weightMasked(numbers.slice(opens, closes)), earlier = weightMasked(numbers.slice(Math.max(0, opens - 240), opens));
  if (WEIGHT_NAMED.test(earlier + sentence) || ODD_SIGN.test(sentence) || [...sentence.matchAll(WEIGHT_FIGURES)].some(figure => isStrayFigure(sentence, figure))) return true;
  if (WEIGHT_ONE.test(written.slice(0, start)) || written.slice(start, end).includes(',') && !isKnownBeforeWeight(written.slice(0, start))) return true;
  // «Peso 72; 5 kg», «Peso setenta y; 5 kg»: the sentence before may hold the start of this figure.
  const last = earlier.replace(/[^\p{L}\p{N}_\ufffd#]+$/u, '').split(/[;\n\u3002\uff1b]|\.(?=\s)/u).pop() ?? '';
  const alone = !/[\p{L}\p{N}_]/u.test(numbers.slice(opens, start));
  // A figure that is the whole sentence answers for everything written shortly before it: «Paciente de 72. FC 90. 5 kg».
  const near = opens > 240 ? earlier.replace(/^.*?(?:[;\n]|\.\s)/su, '') : earlier;
  if (alone ? [...near.matchAll(WEIGHT_FIGURES)].some(figure => isStrayFigure(near, figure))
    : [...last.matchAll(WEIGHT_FIGURES)].some(figure => figure.index + figure[0].length === last.length && isStrayFigure(last, figure))) return true;
  if (WEIGHT_LEFT.test(last)) return true;
  return !lettersOf(sentence).every(isWeightWord);
}
