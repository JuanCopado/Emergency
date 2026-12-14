import {HdaReference} from './HdaReference';
import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import titles from '../clinical-guides/titles.json';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {guideKeys,type GuideKey} from './guideReference';
import {GuidePreview} from './GuideSupplement';


import {GuideReader} from '../clinical-guides/GuideReader';

export default function GuidePlans({episode,requested,onApply}:{requested?:GuideKey;onApply?:(id:GuideKey)=>void;episode:Pick<EpisodePlanFacts,'blocking'|'conflicts'|'needsReview'>}){
  const [key,select]=useState<GuideKey|null>(requested??null);
  const {i18n}=useTranslation();
  const lang=(i18n.resolvedLanguage??'es').split('-')[0]||'es';
  const guide=key&&getCanonicalGuide(key);
  const blocked=episode.blocking||episode.conflicts.length>0||episode.needsReview.length>0;
  return <section className="card space-y-3 p-4" aria-labelledby="guide-plan-heading">
    <h2 id="guide-plan-heading" className="text-lg font-bold">Consulta rápida · algoritmos y alternativas</h2>
    <p>Solo referencia. Consultar una guía no cambia el plan del episodio.</p>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {guideKeys.map(id=><button key={id} type="button" aria-pressed={key===id}
        className="btn-ghost min-h-11 whitespace-normal text-start aria-pressed:underline"
        onClick={()=>select(id===key?null:id)}>{titles[id][lang==='pt'?1:0]}</button>)}
    </div>
    {key&&guide&&<div key={key} className="space-y-3">
      {blocked&&<p role="status" className="font-semibold text-warn">Hay datos pendientes o contradictorios. No se ha seleccionado tratamiento.</p>}
      {onApply&&<button type="button" className="btn-primary min-h-11" onClick={()=>onApply(key)}>Preparar propuesta para este episodio</button>}
      <div data-quick-reference={key} lang={lang}>
        <p className="hidden print:block font-bold">{lang==='es'?'Solo referencia · Simulación · Sin datos del episodio':lang==='pt'?'Apenas referência · Simulação · Sem dados do episódio':'Reference only · Simulation · No episode data'}</p>
        {key==='upper-gi-bleeding'&&(lang==='pt'||lang==='en')&&<HdaReference lang={lang}/>}
        {lang==='es'?<GuidePreview key={key} id={key}/>:<GuideReader guide={guide} lang={lang} planReference/>}
      </div>
      {lang!=='es'&&<details><summary>Original en español · Traducción pendiente / Translation pending</summary>
        <GuidePreview key={key} id={key}/></details>}
    </div>}
  </section>;
}
