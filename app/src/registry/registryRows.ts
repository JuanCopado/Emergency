// Equivalences for display only. Preserve the exact national wording in the record.
const terms = [
  ['Vía intravenosa','Via intravenosa','Intravenous'], ['Vía oral','Via oral','Oral'],
  ['Vía intramuscular','Via intramuscular','Intramuscular'], ['Vía subcutánea','Via subcutânea','Subcutaneous'],
  ['Vía inhalatoria','Via inalatória','Inhalation'], ['Vía rectal','Via retal','Rectal'],
  ['Vía nasal','Via nasal','Nasal'], ['Vía sublingual','Via sublingual','Sublingual'],
  ['Vía transdérmica','Via transdérmica','Transdermal'], ['Uso cutáneo','Uso cutâneo','Cutaneous'],
  ['Vía oftálmica','Uso oftálmico','Ophthalmic'], ['Vía epidural','Via epidural','Epidural'],
  ['Vía intratecal','Via intratecal','Intrathecal'], ['Vía intradérmica','Via intradérmica','Intradermal'],
];
const routeNames = new Map(terms.flatMap(group => group.map(value => [normalize(value), group] as const)));
export function routeLabel(value: string, lang: string) {
  return routeNames.get(normalize(value))?.[['es','pt','en'].indexOf(lang)] ?? value;
}
type Entry = [string, string, string[], string, string];
export function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b[ck]etorolaco?\b/g, 'ketorolac').replace(/\b(endovenos[ao]|intravenous|intravenoso|iv|ev)\b/g, 'intravenosa')
    .replace(/\b(dipirona|metamizole)\b/g, 'metamizol').replace(/\bacetaminophen\b/g, 'paracetamol');
}
export const indexRows = (data: unknown[]) => data.map(raw => {
  const entry = raw as Entry;
  const [active, product, routes, reg, code] = entry;
  return {entry, country: reg ? 'ES' : 'PT', text: normalize([active, product, ...routes.flatMap(v => routeNames.get(normalize(v)) ?? [v]), reg, code].join(' '))};
}).sort((a,b) => a.entry[1].localeCompare(b.entry[1]));
