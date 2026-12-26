/**
 * Guides whose canon ends with a second guideline that was NOT selected (owner, 25/12/2026, #209/8076219436).
 * The reader shows that guideline apart and folded, so its steps are not read as one more step of the selected one.
 * Only presentation: no block is dropped, reworded or reordered inside its guideline.
 */
export type GuidelineGroup = { start: number; end: number; guideline: string; selected: string };
type Rule = { guideline: string; selected: string; heading: RegExp; row: RegExp };

const rules: Record<string, Rule> = {
  'pediatric-dka': {
    guideline: 'NICE NG18',
    selected: 'ISPAD 2026',
    heading: /^\*\*Other guideline position \(not selected over ISPAD 2026 above\): NICE NG18,/,
    row: /^\*\*3L-DK\d+ \| NICE NG18 2015, UK, under update; not selected over ISPAD 2026 \|/,
  },
};

/**
 * Range [start, end) of the other guideline in the canonical blocks: its heading and every row right after it.
 * Fail-safe: without exactly one heading followed by all of its rows, it returns null and the reader folds nothing.
 */
export function guidelineGroup(id: string, blocks: readonly string[]): GuidelineGroup | null {
  const rule = Object.hasOwn(rules, id) ? rules[id] : undefined;
  if (!rule) return null;
  const headings = blocks.flatMap((block, i) => (rule.heading.test(block) ? [i] : []));
  if (headings.length !== 1) return null;
  const start = headings[0]!;
  let end = start + 1;
  while (end < blocks.length && rule.row.test(blocks[end]!)) end += 1;
  const rows = blocks.filter((block) => rule.row.test(block)).length;
  if (!rows || rows !== end - start - 1) return null;
  return { start, end, guideline: rule.guideline, selected: rule.selected };
}
