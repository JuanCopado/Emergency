import {kclProducts} from './kclReview';
import {isCardiovascularGuide} from './cardiovascularGuides';
import {CardiovascularLanguageGate} from './CardiovascularSupplement';
import {guideReference} from './guideReference';
import {HdaReference} from './HdaReference';
import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {guideLabels} from './guideLabels';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {guideKeys,type GuideKey} from './guideReference';
import {GuidePreview} from './GuideSupplement';
import {EvidenceExtensionNotice} from './EvidenceExtensionNotice';


import {GuideReader} from '../clinical-guides/GuideReader';

export default function GuidePlans({episode,requested,onApply}:{requested?:GuideKey;onApply?:(id:GuideKey)=>void;episode:Pick<EpisodePlanFacts,'blocking'|'conflicts'|'needsReview'>}){
  const [key,select]=useState<GuideKey|null>(requested??null);
  const {i18n}=useTranslation();
  const lang=(i18n.resolvedLanguage??'es').split('-')[0]||'es';
  const labels=guideLabels(lang);
  const guide=key&&getCanonicalGuide(key);
  const blocked=episode.blocking||episode.conflicts.length>0||episode.needsReview.length>0;
  return <section lang={lang} dir={lang==='ar'?'rtl':'ltr'} className="card space-y-3 p-4" aria-labelledby="guide-plan-heading">
    <h2 id="guide-plan-heading" className="text-lg font-bold">{labels.heading}</h2>
    <p>{labels.reference}</p>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {guideKeys.map(id=><button key={id} type="button" aria-pressed={key===id}
        className="btn-ghost min-h-11 whitespace-normal text-start aria-pressed:underline"
        onClick={()=>select(id===key?null:id)}>{labels.titles[id]}</button>)}
    </div>
    {key&&guide&&<div key={key} className="space-y-3">
      {blocked&&<p role="status" className="font-semibold text-warn">{labels.blocked}</p>}
      {onApply&&<button type="button" className="btn-primary min-h-11" onClick={()=>onApply(key)}>{labels.prepare}</button>}
      <div data-quick-reference={key} lang={lang}>
        <div className="hidden font-bold" data-reference-header><div><bdi>{labels.titles[key]}</bdi> · {labels.printNotice}</div></div>
        <div data-reference-body>
        <EvidenceExtensionNotice id={key}/>
        {key==='potassium-emergencies'&&lang!=='es'&&lang!=='pt'&&
          <aside className="space-y-1 print:space-y-0 print:text-[8pt] print:leading-tight" data-kcl-references>
            <p>{labels.original}</p>
            {guideReference(key).sources.filter(s=>kclProducts.some(p=>p.source===s.id)).map(s=>
              <a className="block underline print:inline-block print:me-3" lang="es" dir="ltr" key={s.id} href={s.url} target="_blank" rel="noreferrer">
                {s.title.split('. ')[0]}
              </a>)}
          </aside>}
        {key==='upper-gi-bleeding'&&(lang==='pt'||lang==='en')&&<HdaReference lang={lang}/>}
        {lang==='es'?<GuidePreview key={key} id={key}/>:isCardiovascularGuide(key)?<CardiovascularLanguageGate key={key+lang} id={key} lang={lang}/>:<GuideReader guide={guide} lang={lang} planReference/>}
        </div>
      </div>
      {lang!=='es'&&<details key={lang}><summary>{labels.original}</summary>
        <GuidePreview key={key} id={key}/></details>}
    </div>}
  </section>;
}
