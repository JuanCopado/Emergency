import type {GuideKey} from './guideReference';

import {products} from './guideProductData';

export function GuideProducts({id,country,drug,change}:{id:GuideKey;country:string;drug:string;change:(drug:string,country:string)=>void}){
  if(id!=='hypertensive-emergencies' && id!=='cns-infection')return null;
  return <>
    {id==='cns-infection'&&<label className="no-print block">País de la ficha
      <select className="input" value={country} onChange={e=>change('',e.target.value)}>
        <option value="">Sin país seleccionado</option><option value="ES">España</option>
        <option value="other">Otra jurisdicción</option>
      </select>
    </label>}
    <p>El idioma no determina la jurisdicción. La información de consulta no sustituye la ficha del país seleccionado.
      Verificar disponibilidad y protocolo locales. Para consultar las fichas AEMPS elegir España{id==='hypertensive-emergencies'?' y labetalol':''}.</p>
    {country==='ES'&&(id==='cns-infection'||drug==='labetalol')&&<section className="space-y-3" data-product-references>
    <h3 className="font-bold">Fichas de producto · España · solo consulta</h3>
    <p className="font-semibold text-warn">Cotejo documental focal del 13/12/2026. Validación médica pendiente.
      Comprobar indicación, producto exacto y protocolo local. Estas opciones no se seleccionan ni pasan al episodio.</p>
    {products[id].map(p=><article key={p.name} className="space-y-2 rounded-xl border p-3">
      <h4 className="font-bold">{p.name}</h4>
      {'contra' in p&&<p className="border-s-4 border-danger ps-2"><strong>Contraindicaciones</strong> · {p.contra}</p>}
      <p>{p.indication}</p><p>{p.regimen}</p><p>{p.preparation}</p>
      <p className="border-s-4 border-warn ps-2"><strong>Precauciones</strong> · {p.limits}</p>
      <p>{p.monitor}</p>
      {p.sources.map(([label,url])=><a key={url} className="block underline" href={url} target="_blank" rel="noreferrer">{label}</a>)}
    </article>)}
  </section>}
  </>;
}
