import * as allow from './narrativeAllowPatterns';
import { endsMeasurement, RATE_FIGURE_UNIT, RATE_HOUR } from './closedMeasurements';

// The isoprenaline dose and the age are offered only where every nearby word is known (owner contract of 24/12/2026).
// Same steps as _dose_unclear and _age_unclear of clinical/scripts/therapeutic_flow.py; both are held to the same case table.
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
