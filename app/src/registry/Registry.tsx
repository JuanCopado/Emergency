import { ProductReview } from './ProductReview';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import copy from './copy.json';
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
function routeLabel(value: string, lang: string) {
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

export default function Registry({query,rows}: {query: string; rows: ReturnType<typeof indexRows>}) {
  const {i18n,t} = useTranslation();
  const lang = i18n.resolvedLanguage as keyof typeof copy;
  const [title,hint,warning,source,missing] = copy[lang] ?? copy.en;
  const [market,setMarket] = useState('');
  const [limit,setLimit] = useState(15);
  const found = useMemo(() => {
    const terms = normalize(query.trim()).split(/\s+/);
    const matches = rows.filter(r => (!market || market === r.country) && terms.every(term => r.text.includes(term)));
    if (!query.trim()) return matches;
    const exact = (r: typeof rows[number]) => terms.includes(normalize(r.entry[0]));
    return matches.filter(exact).concat(matches.filter(r => !exact(r)));
  },[query,market,rows]);
  return <section className="card space-y-3 p-4" aria-label={title}>
    <h2 className="text-xl font-bold">{title}</h2>
    <p>{hint}</p>
    <div className="flex flex-wrap gap-2">{['','ES','PT'].map(code =>
      <button type="button" key={code} className="chip aria-pressed:bg-primary aria-pressed:text-primary-fg" aria-pressed={market===code}
        onClick={()=>{setMarket(code);setLimit(15);}}>{code ? new Intl.DisplayNames([lang || 'en'],{type:'region'}).of(code) : 'ES + PT'}</button>)}</div>
    <p className="text-sm text-muted">{warning} · 03/12/2026</p>
    <p aria-live="polite">{t('list.results',{count:found.length})}</p>
    <ul className="divide-y divide-border">{found.slice(0,limit).map(({entry:[active,product,routes,reg,code],country}) =>
      <li key={JSON.stringify([country,code,product,active])} className="space-y-1 py-3" dir="auto">
        <strong>{country} · {product}</strong>
        <p>{active}</p>
        <p>{routes.map(route => routeLabel(route, lang)).join(' · ') || missing}</p>
        <p className="text-sm text-muted">{reg ? 'CN '+code : code}</p>
        <ProductReview reg={reg} product={product} lang={lang} />
        <a className="text-primary underline" target="_blank" rel="noreferrer noopener"
          href={reg ? 'https://cima.aemps.es/cima/publico/detalle.html?nregistro='+encodeURIComponent(reg) : 'https://extranet.infarmed.pt/INFOMED-fo/'}>
          {source} · {reg ? 'AEMPS / CIMA · ES · '+reg : 'INFARMED / INFOMED · PT'}
        </a>
      </li>)}</ul>
    {limit<found.length && <button className="btn-ghost" onClick={()=>setLimit(limit+15)}>{t('nav.more')}</button>}
  </section>;
}
