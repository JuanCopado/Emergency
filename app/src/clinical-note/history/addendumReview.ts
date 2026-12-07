import { replacedValues, type ReconField, type Reconciliation } from '../factReconciliation';

/**
 * Work 07/12 (70721ee4): text the clinician wrote in a report taken from the history is never corrected here. This only
 * finds lines that state a critical value the clinician has reconciled away (e.g. «ClCr vigente: 28 mL/min.» once 45 was
 * confirmed) without an unambiguous label that it is no longer current. Such a line blocks export until the clinician
 * corrects it or labels it; the original statement, its unit and anything around it are kept.
 */
/** `at`: offset in `line` right after the stale value (and its unit), where an explicit label for this occurrence goes. */
export type AddendumConflict = { field: ReconField; line: string; stale: string; current: string; at: number };

/** Length-preserving fold (accents removed, lower case), so offsets in the folded text are offsets in the line. */
const fold = (text: string) => text.split('').map(char => {
  const folded = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return folded.length === 1 ? folded : char;
}).join('');
const FIELD_WORDS: Partial<Record<ReconField, RegExp>> = {
  weight: /\bpeso\b|\bweight\b|\bkg\b/g,
  crcl: /clcr|aclaramiento|clearance|depuracao|filtrado glomerular|\btfg\b|\bfge\b|\begfr\b/g,
  creatinine: /creatinin/g,
  glucose: /gluc|glic|glyc/g,
  bp: /\bta\b|\bpa\b|tension arterial|presion arterial|pressao arterial|blood pressure|\bbp\b/g,
  age: /\bedad\b|\banos\b|\bidade\b|\bage\b|\byears\b/g,
};
/** Words that label a statement as historical / not current (es, pt, en). */
const LABEL_WORD = String.raw`(?:no vigente|nao vigente|not current|no longer current|no actual|nao atual|histori\w*|previ[oa]s?(?!\s+(?:a|al)\b)|previous|former|anterior(?:es)?(?!\s+(?:a|al)\b)|sustituid\w*|substituid\w*|superseded|corregid\w*|corrigid\w*|corrected|descartad\w*|discarded|erroneo\w*|erroneous|outdated|desactualizad\w*|desatualizad\w*)`;
const LABEL = new RegExp(LABEL_WORD);
const LABEL_AT_START = new RegExp(String.raw`^[\s,.:\-–]*${LABEL_WORD}`);
const LABEL_AT_END = new RegExp(String.raw`${LABEL_WORD}[\s:\-–]*$`);
const UNIT = /^\s*(?:ml\/min(?:\/1[.,]73\s*m2)?|mg\/dl|mmol\/l|[µu]mol\/l|kg|mmhg|anos|years)(?![\p{L}])/iu;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Every occurrence of `value` in `text` as a whole number (28 ≠ 128, 2,8; 28 = 28,0). */
function occurrences(text: string, value: string): Array<[number, number]> {
  const number = escape(value).replace(/\\\./g, '[.,]');
  const found: Array<[number, number]> = [];
  for (const match of text.matchAll(new RegExp(`(^|[^\\d.,])(${number})([.,]0+)?(?![\\d]|[.,]\\d)`, 'g'))) {
    const start = (match.index ?? 0) + (match[1] ?? '').length;
    found.push([start, start + (match[2] ?? '').length + (match[3]?.length ?? 0)]);
  }
  return found;
}
const mentions = (text: string, value: string) => occurrences(text, value).length > 0;

type Segment = { start: number; end: number; label: boolean };
type Clause = { start: number; end: number };

/**
 * Top-level (…) / […] segments, and the line split into propositions at «;» or a sentence end. A segment of its own after
 * a sentence end («… 28 mL/min. [dato no vigente…]») belongs to the proposition before it.
 */
function parse(line: string, folded: string): { segments: Segment[]; clauses: Clause[] } {
  const segments: Segment[] = [];
  const cuts: number[] = [];
  let depth = 0, open = 0;
  for (let index = 0; index < line.length; index++) {
    const char = line[index] ?? '';
    if (char === '(' || char === '[') { if (depth++ === 0) open = index; continue; }
    if ((char === ')' || char === ']') && depth > 0) {
      if (--depth === 0) segments.push({ start: open, end: index + 1, label: LABEL.test(folded.slice(open, index + 1)) });
      continue;
    }
    if (depth === 0 && (char === ';' || (/[.!?]/.test(char) && (index + 1 === line.length || /\s/.test(line[index + 1] ?? ''))))) cuts.push(index + 1);
  }
  if (depth > 0) segments.push({ start: open, end: line.length, label: LABEL.test(folded.slice(open)) });
  const clauses: Clause[] = [];
  let start = 0;
  for (const cut of [...cuts, line.length]) {
    if (cut <= start) continue;
    const outside = segments.reduce((text, segment) => segment.start >= start && segment.end <= cut ? text.slice(0, segment.start - start) + ' '.repeat(segment.end - segment.start) + text.slice(segment.end - start) : text, line.slice(start, cut));
    const onlySegments = !/[\p{L}\d]/u.test(outside) && segments.some(segment => segment.start >= start && segment.end <= cut);
    const previous = clauses[clauses.length - 1];
    if (onlySegments && previous) previous.end = cut;
    else clauses.push({ start, end: cut });
    start = cut;
  }
  return { segments, clauses };
}

/** Lines of `report` that are not part of the history text it was taken from. */
export function addedLines(report: string, historyText: string): string[] {
  const base = new Set(historyText.split('\n').map(line => line.trim()));
  return report.split('\n').map(line => line.trim()).filter(line => line && !base.has(line));
}

/**
 * Work 07/12 (391f94f7): a label resolves ONE occurrence of ONE field. A historical word elsewhere in the line («tos previa;
 * ClCr vigente: 28») or a label written for another field («… 78 kg. [dato no vigente; valor vigente confirmado: 45 mL/min]»)
 * exempts nothing. An occurrence is resolved only by:
 *  - a label right after the value and its unit: a label word («28 mL/min no vigente», «(no vigente)») or a bracket that
 *    confirms THIS field's current value («[dato no vigente: 28 mL/min; valor vigente confirmado: 45 mL/min]»);
 *  - a label word between this field's keyword and the value, or just before the keyword («ClCr previo 28», «previous
 *    clearance 28»), only when no other number or other critical field stands in between (otherwise the scope is ambiguous
 *    and the line stays blocked).
 */
export function addendumConflicts(lines: readonly string[], reconciliation: Reconciliation): AddendumConflict[] {
  const conflicts: AddendumConflict[] = [];
  const fields = Object.entries(FIELD_WORDS) as [ReconField, RegExp][];
  for (const line of lines) {
    const folded = fold(line);
    const { segments, clauses } = parse(line, folded);
    const masked = segments.reduce((text, segment) => segment.label ? text.slice(0, segment.start) + ' '.repeat(segment.end - segment.start) + text.slice(segment.end) : text, folded);
    for (const [field, words] of fields) {
      const entry = reconciliation[field];
      if (!entry || entry.status !== 'reconciled' || !entry.value) continue;
      const stale = replacedValues(entry);
      if (!stale.length) continue;
      const current = entry.written[entry.value] ?? entry.value;
      for (const clause of clauses) {
        const text = masked.slice(clause.start, clause.end);
        const keywords = [...text.matchAll(words)].map(match => [clause.start + (match.index ?? 0), clause.start + (match.index ?? 0) + match[0].length] as const);
        if (!keywords.length) continue;
        for (const value of stale) {
          for (const [relStart, relEnd] of occurrences(text, value)) {
            const start = clause.start + relStart, end = clause.start + relEnd;
            const at = end + (line.slice(end, clause.end).match(UNIT)?.[0].length ?? 0);
            if (!resolved(field, entry.value, { line, folded, masked, segments, clause, keywords, start, at })) {
              conflicts.push({ field, line, stale: entry.written[value] ?? value, current, at });
            }
          }
        }
      }
    }
  }
  return conflicts;
}

function resolved(field: ReconField, currentValue: string, ctx: { line: string; folded: string; masked: string; segments: Segment[]; clause: Clause; keywords: ReadonlyArray<readonly [number, number]>; start: number; at: number }): boolean {
  const { folded, masked, segments, clause, keywords, start, at } = ctx;
  // 1. Right after the value (and unit).
  const tail = folded.slice(at, clause.end);
  const lead = tail.match(/^[\s,.:\-–]*/)?.[0].length ?? 0;
  const segment = segments.find(item => item.start === at + lead);
  if (segment?.label) {
    const body = folded.slice(segment.start, segment.end);
    if (!/\d/.test(body) || mentions(body, currentValue)) return true;
  } else if (LABEL_AT_START.test(tail)) return true;
  // 2. Before the value, tied to this field's keyword, with nothing else in between.
  const keyword = [...keywords].reverse().find(([, kwEnd]) => kwEnd <= start);
  if (!keyword) return false;
  const between = masked.slice(keyword[1], start);
  const others = Object.entries(FIELD_WORDS).some(([other, words]) => other !== field && new RegExp(words.source).test(between));
  if (/\d/.test(between) || others) return false;
  if (LABEL.test(masked.slice(keyword[0], start))) return true;
  if (segments.some(item => item.label && item.start >= keyword[1] && item.end <= start && !/\d/.test(folded.slice(item.start, item.end)))) return true;
  return LABEL_AT_END.test(masked.slice(clause.start, keyword[0]));
}
