import {urgent,UrgentFlow} from './UrgentFlow';
import axes from './axes.json';
import {DecisionPath} from './DecisionPath';
import type { CanonicalGuide } from './canonical';
import { ClinicalFlow, hasFlow } from './ClinicalFlow';
import { Sedation } from './StudyMap';

function InlineSource({text}:{text:string}) {
  return <>{text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((part,i)=>{
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2,-2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <span key={i}>{part.slice(1,-1)}</span>;
    const link=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) return link[2]?.startsWith('https://') ? <a key={i} className="underline" target="_blank" rel="noreferrer" href={link[2]}>{link[1]}</a> : <span key={i}>{link[1]}</span>;
    return part;
  })}</>;
}
export function GuideReader({guide,lang}:{guide:CanonicalGuide;lang:string}) {
  const local=lang==='es'||lang==='pt';
  const pt=lang==='pt';
  const steps=axes[guide.id as keyof typeof axes]?.[pt?1:0];
  const originalEs=['toxicology','pediatric-outpatient-medications','anticoagulation-reversal','emergency-procedures','clinical-scores-calculators'].includes(guide.id);
  const original=<section className="canonical-body mt-4 space-y-3 break-words text-sm leading-relaxed" dir="ltr">
    {[guide.sharedPreamble,guide.sectionBody].map((part,j)=><div key={j} className="space-y-3" lang={j===1&&originalEs?'es':'en'}>
      {part.split(/\n(?=#+ |[-] |\n)/).map((block,i)=>{
        const clean=block.trim().replace(/^#{1,4} |^- /,'');
        if(!clean) return null;
        return block.trim().startsWith('#')?<h3 className="text-lg font-bold" key={i}><InlineSource text={clean}/></h3>:
          <p key={i} className="border-s-2 border-sky-200 ps-3"><InlineSource text={clean}/></p>;
      })}
    </div>)}
  </section>;
  if(!local) return original;
  const dedicated=hasFlow(guide.id,lang)||guide.id==='sedoanalgesia';
  return <>
    {urgent(guide.id)?<UrgentFlow id={guide.id} lang={lang}/>:guide.id==='sedoanalgesia'?<Sedation lang={lang}/>:dedicated?<ClinicalFlow id={guide.id} lang={lang}/>:import.meta.env.DEV?<DecisionPath id={guide.id} pt={pt}/>:
      <section className="clinical-flow" data-testid="guide-overview">
        <h2>{pt?'Questões para a revisão':'Claves para la revisión'}</h2>
        <ol className="guide-path">{steps?.map((s,i)=><li key={s}><span>0{i+1}</span><strong>{s}</strong></li>)}</ol>
        <p className="mt-3 text-sm text-slate-700">{pt?'Esquema de estudo. Consulte o texto integral para decisões, doses e alertas.':'Esquema de estudio. Consulta el texto íntegro para decisiones, dosis y alertas.'}</p>
      </section>}
    <details key={guide.id} className="guide-source my-4 rounded-xl border border-slate-300 p-4">
      <summary className="cursor-pointer font-semibold text-sky-900">{pt?'Abrir texto integral e avisos · incluir na impressão':'Abrir texto íntegro y advertencias · incluir en la impresión'} · {originalEs?'ES / EN':'EN'}</summary>
      {original}
    </details>
  </>;
}
