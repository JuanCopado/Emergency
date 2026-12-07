import { replacedValues, type ReconField, type Reconciliation } from '../factReconciliation';

/**
 * Work 07/12 (70721ee4): text the clinician wrote in a report taken from the history is never corrected here. This only
 * finds lines that state a critical value the clinician has reconciled away (e.g. «ClCr vigente: 28 mL/min.» once 45 was
 * confirmed) without an unambiguous label that it is no longer current. Such a line blocks export until the clinician
 * corrects it or labels it; the original statement, its unit and anything around it are kept.
 */
export type AddendumConflict = { field: ReconField; line: string; stale: string; current: string };

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const FIELD_WORDS: Partial<Record<ReconField, RegExp>> = {
  weight: /\bpeso\b|\bweight\b|\bkg\b/,
  crcl: /clcr|aclaramiento|clearance|depuracao|filtrado glomerular|\btfg\b|\bfge\b|\begfr\b/,
  creatinine: /creatinin/,
  glucose: /gluc|glic|glyc/,
  bp: /\bta\b|\bpa\b|tension arterial|presion arterial|pressao arterial|blood pressure|\bbp\b/,
  age: /\bedad\b|\banos\b|\bidade\b|\bage\b|\byears\b/,
};
/** Words that label a statement as historical / not current (es, pt, en). */
const LABEL = /no vigente|nao vigente|not current|no longer current|histori|previo|previa|anterior|previous|sustituid|substituid|superseded|corregid|corrigid|corrected|descartad|discarded|erroneo|erroneous/;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentions(line: string, value: string): boolean {
  const number = escape(value).replace(/\\\./g, '[.,]');
  return new RegExp(`(^|[^\\d.,])${number}([.,]0+)?(?![\\d]|[.,]\\d)`).test(line);
}

/** Lines of `report` that are not part of the history text it was taken from. */
export function addedLines(report: string, historyText: string): string[] {
  const base = new Set(historyText.split('\n').map(line => line.trim()));
  return report.split('\n').map(line => line.trim()).filter(line => line && !base.has(line));
}

export function addendumConflicts(lines: readonly string[], reconciliation: Reconciliation): AddendumConflict[] {
  const conflicts: AddendumConflict[] = [];
  for (const [field, words] of Object.entries(FIELD_WORDS) as [ReconField, RegExp][]) {
    const entry = reconciliation[field];
    if (!entry || entry.status !== 'reconciled' || !entry.value) continue;
    const stale = replacedValues(entry);
    if (!stale.length) continue;
    const current = entry.written[entry.value] ?? entry.value;
    for (const line of lines) {
      const folded = fold(line);
      if (!words.test(folded) || LABEL.test(folded)) continue;
      const value = stale.find(candidate => mentions(line, candidate));
      if (value) conflicts.push({ field, line, stale: entry.written[value] ?? value, current });
    }
  }
  return conflicts;
}
