import {hdaReference} from './hdaReferenceData';
import {guideExpired,useGuideExpiry} from './guideValidity';

const key='upper-gi-bleeding';
export function HdaReference({lang}:{lang:string}){
  const expired=useGuideExpiry(key);
  const doc=hdaReference(lang);
  if(!doc)return null;
  const pt=lang==='pt';
  function download(){
    if(!doc||guideExpired(key))return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;
    a.download=key+'-'+lang+'-draft.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section data-hda-reference="" className="space-y-3" lang={lang}>
    <h3 className="text-lg font-bold">{pt?'Hemorragia digestiva alta · alternativas':'Upper GI bleeding · alternatives'}</h3>
    <p role="note" className="border-s-4 border-warn ps-2">{doc.notice}</p>
    {expired?<p role="alert">{pt?'Referência expirada':'Reference expired'}</p>:<>
      {doc.groups.map(g=><article key={g.branch} className="space-y-2">
        <h4 className="font-bold break-after-avoid">{g.title}</h4>
        {g.choices.map(c=>c&&<section key={c.id} data-hda-choice={c.id} className="break-inside-avoid border-s-2 ps-3">
          <h5 className="font-semibold">{c.label}</h5><p>{c.check}</p><p>{c.detail}</p>
        </section>)}
        {g.sources.map(s=><a className="me-3 underline" href={s.url} key={s.label}>{s.label}</a>)}
      </article>)}
      <button type="button" data-hda-export="" className="btn-ghost no-print" onClick={download}>
        {pt?'Exportar alternativas sem dados do episódio (JSON)':'Export alternatives without episode data (JSON)'}
      </button>
    </>}
  </section>;
}
