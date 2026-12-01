import { isWeightBased } from '../data';
import type { Drug } from '../data/schema';

export type DoseFilter = 'all' | 'weight' | 'fixed';

/** Case- and accent-insensitive comparison key. */
export const foldSearch = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Search-only aliases (alternative international non-proprietary names and spellings). They are not clinical data and
 * are never displayed; they let «epinefrina», «noradrenalina» or «cetamina» find the same infusion drug in any language.
 */
export const DRUG_SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = {
  norepinephrine: ['norepinefrina', 'noradrenalina', 'noradrenaline', 'levophed'],
  epinephrine: ['epinefrina', 'adrenalina', 'adrenaline'],
  vasopressin: ['vasopresina', 'vasopressina', 'argipresina'],
  levosimendan: ['levosimendan', 'levosimendano', 'levosimendán'],
  ketamine: ['ketamina', 'cetamina'],
  fentanyl: ['fentanilo', 'fentanil'],
  remifentanil: ['remifentanilo'],
  morphine: ['morfina'],
  hydromorphone: ['hidromorfona'],
  dexmedetomidine: ['dexmedetomidina'],
  phenylephrine: ['fenilefrina'],
  milrinone: ['milrinona'],
  dopamine: ['dopamina'],
  dobutamine: ['dobutamina'],
  'angiotensin-ii': ['angiotensina ii', 'angiotensina 2'],
};

export const drugSearchTerms = (d: Drug, localName: string): string[] =>
  [d.name, d.id, ...d.synonyms, localName, ...(DRUG_SEARCH_ALIASES[d.id] ?? [])].map(foldSearch);

export function filterDrugs(list: readonly Drug[], opts: { q: string; category: string; dose: DoseFilter; localName: (d: Drug) => string }) {
  const q = foldSearch(opts.q);
  return list
    .filter((d) => opts.category === 'all' || d.category === opts.category)
    .filter((d) => opts.dose === 'all' || (opts.dose === 'weight') === isWeightBased(d))
    .filter((d) => !q || drugSearchTerms(d, opts.localName(d)).some((s) => s.includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));
}
