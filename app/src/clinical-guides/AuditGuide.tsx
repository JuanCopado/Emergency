import notes from './reviewNotes.json';
import conflicts from './reviewConflicts.json';
const labels:Record<string,string>={
 es:'Fuentes discrepantes. No aplicar esta pauta.',pt:'Fontes divergentes. Não aplicar este esquema.',
 en:'Conflicting sources. Do not use this regimen.',fr:'Sources divergentes. Ne pas appliquer ce protocole.',
 it:'Fonti discordanti. Non applicare questo schema.',de:'Widersprüchliche Quellen. Dieses Schema nicht anwenden.',
 ar:'تعارض بين المراجع. لا تستخدم هذه الخطة العلاجية.',zh:'来源不一致。请勿使用此方案。',ja:'資料間に相違があります。この治療法は使用しないでください。',
 ko:'출처 간 차이가 있습니다. 이 치료 방식을 사용하지 마세요.',hi:'स्रोतों में मतभेद हैं। इस उपचार योजना का प्रयोग न करें।',
 tr:'Kaynaklar farklılık gösteriyor. Bu tedavi şemasını uygulamayın.',id:'Sumber berbeda. Jangan gunakan regimen ini.',
 ru:'Источники расходятся. Не применять эту схему.'};
import {useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';

const warnings:Record<string,string>={
es:'Traducción automática sin validar · solo auditoría · prohibido el uso clínico',
pt:'Tradução automática não validada · apenas auditoria · não utilizar em cuidados clínicos',
en:'Source comparison and unverified machine translation · audit only · no clinical use',
fr:'Traduction automatique non validée · audit uniquement · aucun usage clinique',
de:'Ungeprüfte maschinelle Übersetzung · nur zur Prüfung · nicht klinisch verwenden',
it:'Traduzione automatica non verificata · solo revisione · vietato l’uso clinico',
ar:'ترجمة آلية غير معتمدة للمراجعة فقط. يُمنع الاستخدام السريري',
zh:'机器翻译未经验证，仅供审核，禁止临床使用',
ja:'未検証の機械翻訳・監査専用・臨床使用禁止',
ko:'검증되지 않은 기계 번역 · 검토 전용 · 임상 사용 금지',
ru:'Непроверенный машинный перевод · только для аудита · не для клинического применения',
tr:'Doğrulanmamış makine çevirisi · yalnızca inceleme için · klinik kullanım yasaktır',
hi:'असत्यापित मशीन अनुवाद · केवल समीक्षा के लिए · नैदानिक उपयोग निषिद्ध',
id:'Terjemahan mesin belum divalidasi · hanya untuk audit · dilarang untuk penggunaan klinis'};
type Copy={title:string;blocks:string[];flags:string[][]};
type Pack={docs:Record<string,Copy>;controls:{back:string;print:string;summary:string}};

export function AuditGuide({lang,id}:{lang:string;id:string}){
  const navigate=useNavigate();
  const [pack,setPack]=useState<Pack>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const load=async(name:string)=>{
      const r=await fetch('/review-guides/'+name+'.json',{signal:controller.signal,cache:'no-store'});
      if(!r.ok)throw Error(name);
      return r.json();
    };
    Promise.all([load('manifest'),load(lang)]).then(([manifest,docs])=>{
      if(!warnings[lang]||Object.keys(docs).length!==manifest[lang].count)throw Error(lang);
      if(!controller.signal.aborted)setPack({docs,controls:manifest[lang].controls});
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[lang]);
  const doc=pack?.docs[id];
  if(!pack||!doc||!doc.blocks.length||doc.blocks.length!==doc.flags.length)
    return <p role="status">{failed||pack?'⚠':'…'} {warnings[lang]} <Link to="/guides">↩</Link></p>;
  const {controls}=pack;
  const flagged=doc.flags.filter(f=>f.length).length;
  const affected:Record<string,string>=conflicts[id as keyof typeof conflicts] ?? {};
  const body=doc.blocks.map((text,i)=><section key={i} className="my-3 border-s-4 ps-3 [overflow-wrap:anywhere]">
    <small className="font-bold">{i+1} / {doc.blocks.length} {!!doc.flags[i]?.length && <mark>⚠ {doc.flags[i]?.join(' · ')}</mark>}</small>
    {affected[i] && <aside className="border-s-4 border-red-700 p-2 font-bold [break-after:avoid]">
      ⚠ {labels[lang]} <span>{notes[lang as keyof typeof notes]?.[id as keyof typeof notes.es]}</span> <a href={affected[i]} rel="noreferrer" target="_blank" className="underline">{new URL(affected[i]).hostname} ↗</a>
    </aside>}
    <p>{text}</p>
  </section>);
  return <article lang={lang} dir={lang==='ar'?'rtl':'ltr'} className="guide-page clinical-guide-sheet min-w-0" data-testid="audit-reader">
    <div className="no-print flex flex-wrap items-center gap-2">
      <Link to={'/guides/'+id+'?reviewLang='+lang}>{controls.back}</Link>
      <select className="input min-w-0 max-w-full" aria-label={controls.back} value={id}
        onChange={e=>navigate('/guides/'+e.target.value+'?reviewLang='+lang+'&audit=1')}>
        {Object.entries(pack.docs).map(([k,d])=><option key={k} value={k}>{d.title}</option>)}
      </select>
      <button className="btn-primary" onClick={()=>window.print()}>{controls.print}</button>
    </div>
    <h1 className="my-3 text-2xl font-bold">{doc.title}</h1>
    <p className="border-2 border-amber-600 p-3 font-bold">⚠ {warnings[lang]} · {flagged}/{doc.blocks.length}</p>
    <details key={id} open className="no-print my-4">
      <summary className="cursor-pointer font-bold">{controls.summary}</summary>{body}
    </details>
    <div className="hidden print:block"><h2>{controls.summary}</h2>{body}</div>
  </article>;
}
