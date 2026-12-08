import { replacedValues, type ReconField, type Reconciliation } from '../factReconciliation';

/**
 * Work 07/12 (70721ee4): text the clinician wrote in a report taken from the history is never corrected here. This only
 * finds lines that state a critical value the clinician has reconciled away (e.g. «ClCr vigente: 28 mL/min.» once 45 was
 * confirmed) without an unambiguous label that it is no longer current. Such a line blocks export until the clinician
 * corrects it or labels it; the original statement, its unit and anything around it are kept.
 */
/** `at`: offset in `line` right after the stale value (and its unit), where an explicit label for this occurrence goes. */
// `row`: position of the line among the non-empty trimmed lines of the report (Gemini 07/12, DUP-07: the label button
// targets that exact copy, not the first line with the same text). Absent when the line is not found in the report.
export type AddendumConflict = { field: ReconField; line: string; stale: string; current: string; at: number; row?: number };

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
const LABEL_GLOBAL = new RegExp(LABEL_WORD, 'g');
const LABEL_AT_START = new RegExp(String.raw`^[\-–:]?\s*${LABEL_WORD}`);
/** Words that assert a value IS current; next to a label word they make the scope ambiguous (Work 07/12, 41ffa703). */
const CURRENT = /\b(?:vigente|actual|atual|current|presente|confirmad\w*)\b/;
const LABEL_AT_END = new RegExp(String.raw`${LABEL_WORD}[\s:\-–]*$`);
/**
 * Gemini 07/12 (audit of b573d85e, W01C4-GEM-01/02): besides its label words a label may hold only these filler words
 * («(dato no vigente)», «(valor anterior)»). Any other word — a current-value assertion («vigente», «actual», «confirmado»),
 * a negated or unknown history («sin dato previo», «no histórico», «previo desconocido») — makes the scope ambiguous: no label.
 */
const LABEL_FILLER = /\b(?:dato|dado|valor|value|data|el|la|lo|los|las|o|os|a|as|um|uma|un|una|the|an|de|do|da|del|dos|das|of|y|e|and|ya|ja|already)\b/g;
function onlyLabel(text: string): boolean {
  if (!LABEL.test(text) || /\d/.test(text)) return false;
  return !/\p{L}/u.test(text.replace(LABEL_GLOBAL, ' ').replace(LABEL_FILLER, ' '));
}
/** Words left between a field keyword and its value once label words and filler are removed (none for «ClCr previo 28»). */
const strayWords = (text: string) => /\p{L}/u.test(text.replace(LABEL_GLOBAL, ' ').replace(LABEL_FILLER, ' '));
// Work C8 (PR224 issuecomment-7509514584): «mL / min», «mL/ min» and «mL /min» are the recognised unit mL/min written with spaces;
// those spaces are ignored only to compare units (unitKey), the text is never rewritten.
const UNIT = /^\s*(?:ml\s*\/\s*min(?:\s*\/\s*1[.,]73\s*m2)?|mg\s*\/\s*dl|mmol\s*\/\s*l|[µu]mol\s*\/\s*l|kg|mmhg|anos|years)(?![\p{L}])/iu;
const unitKey = (text: string) => text.replace(/\b(ml|mg|mmol|[µu]mol)\s*\/\s*(min|dl|l)(?![\p{L}])/giu, '$1/$2').replace(/(ml\/min)\s*\/\s*(1[.,]73)/giu, '$1/$2');

/**
 * The only bracket label that resolves an occurrence: exactly the text «Marcar esta frase como dato no vigente» inserts, naming
 * the field, the stale value and the confirmed current value with their units. Any other bracket or parenthesis that holds a
 * number (a different field, unit or value, the values swapped, «vigente 28») resolves nothing and is read as ordinary text.
 */
export type AddendumLabelLanguage = 'es' | 'pt' | 'en';
const LABEL_FIELD: Record<AddendumLabelLanguage, Partial<Record<ReconField, string>>> = {
  es: { weight: 'peso', crcl: 'ClCr', creatinine: 'creatinina', glucose: 'glucemia', bp: 'TA', age: 'edad' },
  pt: { weight: 'peso', crcl: 'ClCr', creatinine: 'creatinina', glucose: 'glicemia', bp: 'PA', age: 'idade' },
  en: { weight: 'weight', crcl: 'CrCl', creatinine: 'creatinine', glucose: 'glucose', bp: 'BP', age: 'age' },
};
export function addendumLabel(language: AddendumLabelLanguage, field: ReconField, stale: string, current: string): string {
  const name = LABEL_FIELD[language][field] ?? field;
  if (language === 'pt') return `[${name}: dado não vigente ${stale}; valor vigente confirmado: ${current}]`;
  if (language === 'en') return `[${name}: not current ${stale}; confirmed current value: ${current}]`;
  return `[${name}: dato no vigente ${stale}; valor vigente confirmado: ${current}]`;
}
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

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
/** `label`: a label word and no number («(no vigente)»). `exact`: the field/stale pairs whose exact bracket label it is. */
type Segment = { start: number; end: number; label: boolean; exact: Array<{ field: ReconField; stale: string }> };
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
      if (--depth === 0) segments.push(segment(folded, open, index + 1));
      continue;
    }
    if (depth === 0 && (char === ';' || (/[.!?]/.test(char) && (index + 1 === line.length || /\s/.test(line[index + 1] ?? ''))))) cuts.push(index + 1);
  }
  if (depth > 0) segments.push(segment(folded, open, line.length));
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

function segment(folded: string, start: number, end: number): Segment {
  const body = folded.slice(start, end);
  return { start, end, label: onlyLabel(body), exact: [] };
}

function nonEmptyLines(text: string): string[] {
  return text.split('\n').map(line => line.trim()).filter(Boolean);
}

/**
 * Work 07/12 (retest 2c9eae94): positions (in the non-empty trimmed lines of `report`) of the lines that are not part of the
 * history text it was taken from. Lines are matched in order (longest common subsequence), never as a set of strings: a
 * history line written again elsewhere, or moved, is an added occurrence and is reviewed like any other added line.
 */
export function addedLineIndices(report: string, historyText: string): number[] {
  return lineMatches(report, historyText).flatMap((match, index) => (match < 0 ? [index] : []));
}

/** For each non-empty trimmed line of `report`, the position of the history line it is matched to in order, or -1 (added). */
function lineMatches(report: string, historyText: string): number[] {
  const a = nonEmptyLines(report), b = nonEmptyLines(historyText);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const n = a.length - head - tail, m = b.length - head - tail;
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  const cell = (row: number, column: number) => table[row * width + column] ?? 0;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = a[head + i] === b[head + j] ? cell(i + 1, j + 1) + 1 : Math.max(cell(i + 1, j), cell(i, j + 1));
    }
  }
  const matches = Array.from({ length: a.length }, (_, index) => (index < head ? index : -1));
  for (let t = 0; t < tail; t++) matches[a.length - 1 - t] = b.length - 1 - t;
  let i = 0, j = 0;
  while (i < n) {
    if (j < m && a[head + i] === b[head + j]) matches[head + i++] = head + j++;
    else if (j < m && cell(i, j + 1) >= cell(i + 1, j)) j++;
    else i++;
  }
  return matches;
}

/**
 * Work 07/12 (retest 8a820375, WORK-DELETE-CONTEXT): unchanged history lines whose previous line changed because history
 * lines were deleted right before them («ClCr al alta:\nClCr previo:\n28 mL/min.» with «ClCr previo:» removed). They are
 * read in a new context like a line after an inserted field name. A line right after an added line is already reviewed.
 */
function recontextualizedLineIndices(report: string, historyText: string): number[] {
  const matches = lineMatches(report, historyText);
  return matches.flatMap((match, index) => {
    const previous = index > 0 ? matches[index - 1]! : undefined;
    return match >= 0 && previous !== undefined && previous >= 0 && previous !== match - 1 ? [index] : [];
  });
}

/**
 * Positions (in the non-empty trimmed lines of `report`) that addendumConflicts reviews: every added line and an unchanged
 * history line right after an added line (read in that new context). The label button resolves a conflict at one of them.
 */
export function reviewedLineIndices(report: string, historyText: string): number[] {
  const added = addedLineIndices(report, historyText);
  const total = nonEmptyLines(report).length;
  const positions = new Set(added);
  for (const index of added) if (index + 1 < total) positions.add(index + 1);
  for (const index of recontextualizedLineIndices(report, historyText)) positions.add(index);
  return [...positions].sort((a, b) => a - b);
}

/** Lines of `report` that are not part of the history text it was taken from (see addedLineIndices). */
export function addedLines(report: string, historyText: string): string[] {
  const lines = nonEmptyLines(report);
  return addedLineIndices(report, historyText).map(index => lines[index]!);
}

/**
 * Work 07/12 (391f94f7): a label resolves ONE occurrence of ONE field. A historical word elsewhere in the line («tos previa;
 * ClCr vigente: 28») or a label written for another field («… 78 kg. [dato no vigente; valor vigente confirmado: 45 mL/min]»)
 * exempts nothing. An occurrence is resolved only by:
 *  - a label right after the value and its unit: a label word («28 mL/min no vigente», «(no vigente)») or the exact label
 *    for THIS field and THIS stale value («[ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min]»);
 *  - a label word between this field's keyword and the value, or just before the keyword («ClCr previo 28», «previous
 *    clearance 28»), only when no other number or other critical field stands in between (otherwise the scope is ambiguous
 *    and the line stays blocked). Work 07/12 (41ffa703): a word asserting a current value or a comma/bracket in between
 *    also makes it ambiguous.
 */
export function addendumConflicts(lines: readonly string[], reconciliation: Reconciliation, report?: string, historyText?: string): AddendumConflict[] {
  const conflicts: AddendumConflict[] = [];
  const fields = Object.entries(FIELD_WORDS) as [ReconField, RegExp][];
  const reportLines = nonEmptyLines(report ?? lines.join('\n'));
  // Work 07/12 (retest 2c9eae94): with the history text, positions come from the ordered diff (`lines` is then
  // addedLines(report, historyText)). Without it — Gemini 07/12 (EXTRA-08) — lines come in report order and a repeated
  // line is found from the previous match onwards, never from the start.
  let cursor = 0;
  const items = report !== undefined && historyText !== undefined
    ? addedLineIndices(report, historyText).map(index => ({ line: reportLines[index]!, index }))
    : lines.map(line => { const index = reportLines.indexOf(line, cursor); if (index >= 0) cursor = index + 1; return { line, index }; });
  const addedAt = new Set(items.map(item => item.index));
  const atRow = (row: number) => (conflict: AddendumConflict): AddendumConflict => (row >= 0 ? { ...conflict, row } : conflict);
  if (report !== undefined && historyText !== undefined) {
    for (const index of recontextualizedLineIndices(report, historyText)) {
      conflicts.push(...continuationConflicts(reportLines[index]!, reportLines[index - 1], reconciliation).map(atRow(index)));
    }
  }
  for (const { line, index } of items) {
    conflicts.push(...continuationConflicts(line, index > 0 ? reportLines[index - 1] : undefined, reconciliation).map(atRow(index)));
    // An unchanged history line right after an added field name is read in that new context («ClCr al alta:» inserted
    // before the history line «28 mL/min.»): it blocks like an added continuation line.
    const next = index >= 0 && !addedAt.has(index + 1) ? reportLines[index + 1] : undefined;
    if (next !== undefined) conflicts.push(...continuationConflicts(next, line, reconciliation).map(atRow(index + 1)));
    const folded = fold(line);
    const { segments, clauses } = parse(line, folded);
    const masked = markExact(line, folded, segments, reconciliation);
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
          const ranks = new Map<number, number>();
          for (const [relStart, relEnd] of occurrences(text, value)) {
            const start = clause.start + relStart, end = clause.start + relEnd;
            // A value inside a bracket or parenthesis that is not a label is labelled right after that segment, never inside it.
            const enclosing = segments.find(item => item.start < start && item.end >= end);
            const at = enclosing ? enclosing.end : end + (line.slice(end, clause.end).match(UNIT)?.[0].length ?? 0);
            const rank = ranks.get(at) ?? 0;
            ranks.set(at, rank + 1);
            if (!resolved(field, value, { folded, masked, segments, clause, keywords, start, at, rank })) {
              conflicts.push(atRow(index)({ field, line, stale: entry.written[value] ?? value, current, at }));
            }
          }
        }
      }
    }
  }
  return conflicts;
}

/** Marks the exact generated labels among `segments` and returns the folded line with every label hidden from the scan. */
function markExact(line: string, folded: string, segments: Segment[], reconciliation: Reconciliation): string {
  for (const item of segments) {
    const body = squash(line.slice(item.start, item.end));
    for (const field of Object.keys(FIELD_WORDS) as ReconField[]) {
      const entry = reconciliation[field];
      if (!entry || entry.status !== 'reconciled' || !entry.value) continue;
      const current = entry.written[entry.value] ?? entry.value;
      for (const value of replacedValues(entry)) {
        const stale = entry.written[value] ?? value;
        if ((['es', 'pt', 'en'] as const).some(language => unitKey(squash(addendumLabel(language, field, stale, current))) === unitKey(body))) item.exact.push({ field, stale: value });
      }
    }
  }
  // Only labels are hidden from the scan: a bracket or parenthesis with any other number stays ordinary text.
  return segments.reduce((text, segment) => segment.label || segment.exact.length ? text.slice(0, segment.start) + ' '.repeat(segment.end - segment.start) + text.slice(segment.end) : text, folded);
}

/** Units a value of each field may carry when it is written on the line after its field name. */
const FIELD_UNIT: Partial<Record<ReconField, RegExp>> = {
  weight: /^kg$/, crcl: /^ml\/min/, creatinine: /^(?:mg\/dl|[µu]mol\/l)$/, glucose: /^(?:mg\/dl|mmol\/l)$/, bp: /^mmhg$/, age: /^(?:anos|years)$/,
};
/**
 * Gemini 07/12 (R-ADD-01): «ClCr al alta:» on one line and «28 mL/min.» on the next added line is one statement. A line that
 * starts with a reconciled-away value — with no unit or this field's unit — right after a line whose last proposition names
 * the field without any number blocks like «ClCr al alta: 28 mL/min.», unless the name line is a label on its own («ClCr
 * previo:») or the value carries a label right after it. Nothing is joined or rewritten; the label goes after the value.
 */
function continuationConflicts(line: string, previous: string | undefined, reconciliation: Reconciliation): AddendumConflict[] {
  if (!previous) return [];
  const folded = fold(line);
  const lead = folded.match(/^[\s\-–•*]*/)?.[0].length ?? 0;
  const number = folded.slice(lead).match(/^\d{1,4}(?:[.,]\d+)?/)?.[0];
  if (!number) return [];
  const prevFolded = fold(previous);
  const prevTail = prevFolded.slice(Math.max(...[...prevFolded.matchAll(/[;,]|[.!?](?=\s)/g)].map(cut => (cut.index ?? -1) + 1), 0));
  if (/\d/.test(prevTail)) return [];
  const { segments, clauses } = parse(line, folded);
  const clause = clauses[0];
  if (!clause) return [];
  const masked = markExact(line, folded, segments, reconciliation);
  const out: AddendumConflict[] = [];
  for (const [field, words] of Object.entries(FIELD_WORDS) as [ReconField, RegExp][]) {
    const entry = reconciliation[field];
    if (!entry || entry.status !== 'reconciled' || !entry.value) continue;
    const keyword = [...prevTail.matchAll(words)].pop();
    if (!keyword || new RegExp(words.source).test(folded.slice(clause.start, clause.end))) continue;
    const name = prevTail.slice(0, keyword.index) + ' ' + prevTail.slice((keyword.index ?? 0) + keyword[0].length);
    if (onlyLabel(name) && !CURRENT.test(name.replace(LABEL_GLOBAL, ' '))) continue;
    const value = replacedValues(entry).find(stale => occurrences(folded.slice(lead, lead + number.length + 4), stale).some(([start]) => start === 0));
    if (!value) continue;
    const end = lead + number.length;
    const unit = folded.slice(end, clause.end).match(UNIT)?.[0] ?? '';
    if (unit && !FIELD_UNIT[field]?.test(fold(unit.trim()).replace(/\s/g, ''))) continue;
    const at = end + unit.length;
    if (resolved(field, value, { folded, masked, segments, clause, keywords: [], start: lead, at, rank: 0 })) continue;
    out.push({ field, line, stale: entry.written[value] ?? value, current: entry.written[entry.value] ?? entry.value, at });
  }
  return out;
}

function resolved(field: ReconField, value: string, ctx: { folded: string; masked: string; segments: Segment[]; clause: Clause; keywords: ReadonlyArray<readonly [number, number]>; start: number; at: number; rank: number }): boolean {
  const { folded, masked, segments, clause, keywords, start, at, rank } = ctx;
  // 1. Right after the value (and unit): a label word, a parenthesis with a label word and no number, or the exact label.
  const tail = folded.slice(at, clause.end);
  const lead = tail.match(/^\s*/)?.[0].length ?? 0;
  const next = segments.find(item => item.start === at + lead);
  if (next) {
    if (next.label && rank === 0) return true;
    // One exact label per occurrence: the labels that follow the value one after another, separated only by spaces.
    let exact = 0;
    let item: Segment | undefined = next;
    while (item) {
      if (item.exact.some(match => match.field === field && match.stale === value)) exact += 1;
      const after: number = item.end + (folded.slice(item.end).match(/^\s*/)?.[0].length ?? 0);
      item = segments.find(other => other.start === after);
    }
    if (exact > rank) return true;
  } else {
    // «28 mL/min no vigente» — but not «28 mL/min, anterior 45» (another number in the phrase), «28 mL/min previo desconocido»
    // (a word that is no label) or «28 mL/min previo, vigente» (a current-value assertion later in the same proposition).
    const phrase = tail.slice(lead).split(/[,;]/)[0] ?? '';
    const rest = masked.slice(at + lead + phrase.length, clause.end).replace(LABEL_GLOBAL, ' ');
    if (LABEL_AT_START.test(phrase) && onlyLabel(phrase) && !CURRENT.test(rest)) return true;
  }
  // 2. Before the value, tied to this field's keyword, with nothing else in between.
  const keyword = [...keywords].reverse().find(([, kwEnd]) => kwEnd <= start);
  if (!keyword) return false;
  const between = masked.slice(keyword[1], start);
  const others = Object.entries(FIELD_WORDS).some(([other, words]) => other !== field && new RegExp(words.source).test(between));
  // Ambiguous scope stays blocked: another number, another field, a comma or an unmasked bracket in between, or a word that
  // asserts a current value («ClCr (previo desconocido, vigente 28)»).
  if (/\d/.test(between) || others || /[,()[\]]/.test(between) || strayWords(between)) return false;
  const window = masked.slice(keyword[0], start);
  if (CURRENT.test(window.replace(LABEL_GLOBAL, ' '))) return false;
  if (LABEL.test(window)) return true;
  if (segments.some(item => item.label && item.start >= keyword[1] && item.end <= start)) return true;
  return LABEL_AT_END.test(masked.slice(clause.start, keyword[0]));
}
