import EpisodeFactsPanel from './EpisodeFactsPanel';
import {episodeActionBlocks,isEpisodeField,type EpisodePlanFacts} from './episodePlanFacts';
import PlanActions,{ActionReviewControl} from './PlanActions';
import {reviewProjection} from './actionReview';
import {usePlanContext,usePlanReview} from './usePlanReview';
import {clinicalText} from './clinicalText';
import {type CatalogChoice} from './frequentCatalog';
import {emptyFrequentContext,frequentEvidence,frequentFields,verifiedFrequentPlan,type FrequentContext} from './verifiedFrequentPlan';

const sources:Record<string,{title:string;url:string;section:string;scope:string}>=frequentEvidence.sources;
export default function CompleteFrequentPlan({condition,episode,catalog,caseText,onCaseChange,onConditionChange}:{condition:string;catalog:CatalogChoice[];episode:EpisodePlanFacts;caseText:string;onCaseChange:(value:string)=>void;onConditionChange:(value:string)=>void}){
 const [local,setContext]=usePlanContext<FrequentContext>(condition,{...emptyFrequentContext,caseText});
 const c:FrequentContext={...local,...episode.values,caseText:episode.caseText||local.caseText};
 const plan=verifiedFrequentPlan(condition,c);
 const episodeBlocks=episodeActionBlocks(episode,plan.lines);
 plan.missing.push(...episodeBlocks.map(block=>block.reason));
 const items=reviewProjection({...plan,initial:plan.definition.initial,monitoring:[],destination:plan.definition.followUp,primarySource:plan.definition.sources[0]??''},episodeBlocks);
 const review=usePlanReview(items,plan.missing,episode,{condition,title:plan.definition.title,revision:plan.revision},sources);
 const update=(patch:Partial<FrequentContext>)=>{setContext(old=>({...old,...patch,...(patch.branch!==undefined||patch.careSetting!==undefined||patch.spo2!==undefined||patch.pef!==undefined?{ipratropium:''}:{}),reviewed:false}));};
 const field=(key:keyof FrequentContext,label:string,options?:readonly(readonly[string,string])[])=>isEpisodeField(episode,key)?null:<label className="block space-y-1" key={key}><span>{clinicalText(label)}</span>{options?<select className="input" aria-label={label} value={String(c[key])} onChange={e=>update({[key]:e.target.value})}><option value="">Por aclarar</option>{options.map(([value,title])=><option value={value} key={value}>{clinicalText(title)}</option>)}</select>:<input className="input" aria-label={label} inputMode="decimal" value={String(c[key])} onChange={e=>update({[key]:e.target.value})}/>}</label>;
 const check=(key:'reviewed'|'criteria'|'products',label:string)=><label className="flex min-h-11 items-start gap-3"><input className="mt-1" type="checkbox" checked={c[key]} onChange={e=>{if(key==='reviewed'){const reviewed=e.target.checked;setContext(old=>({...old,reviewed}));}else update({[key]:e.target.checked});}}/><span>{label}</span></label>;
 const needsWeight=c.support==='paracetamol'||condition==='migrana-aguda'&&(c.option.includes('paracetamol')||c.antiemetic==='metoclopramide');
 return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="complete-frequent-plan">
  <header className="space-y-2"><h1 className="text-2xl font-bold">Plan conjunto · {plan.definition.title}</h1><p>Tratamiento inicial, dosis, cuidados y seguimiento juntos. Una revisión del conjunto; alternativas y fases claramente separadas.</p><p className="rounded-xl border border-warn p-3 font-semibold" role="note">SIMULACIÓN · NO USAR EN PACIENTES. Nuevos planes candidatos pendientes de aceptación de su alcance. Se conservan las aceptaciones de los seis planes anteriores. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Sin despliegue.</p></header>
  <EpisodeFactsPanel episode={episode}/>
  <PlanActions actions={items.filter(action=>action.id.startsWith("decision:"))} sources={sources} review={review}/>
  <section className="card space-y-4 p-4" aria-label="Datos de la propuesta">
   <label className="block space-y-1"><span>Patología del adulto</span><select className="input" aria-label="Patología del adulto" value={condition} onChange={e=>onConditionChange(e.target.value)}>{catalog.map(s=><option value={s.key} key={s.key}>{s.title}</option>)}</select></label>
   {!episode.caseText&&<label className="block space-y-1"><span>Caso de evaluación · entrada libre</span><textarea className="input min-h-24" aria-label="Caso de evaluación · entrada libre" value={c.caseText} placeholder="Solo datos ficticios. No se infieren diagnóstico ni datos ausentes." onChange={e=>{onCaseChange(e.target.value);update({caseText:e.target.value});}}/></label>}
   <p className="text-sm text-muted">{plan.definition.scope} Datos solo en memoria; no IA ni envío del caso. La revisión de la app no debe retrasar tratamiento urgente.</p>
   <div className="grid gap-3 sm:grid-cols-2">
    {field('age','Edad (años)')}{needsWeight&&field('weight','Peso real (kg)')}
    {field('allergy','Alergia a medicamentos/productos de ESTE plan',[['none','Ninguna relevante tras revisión'],['present','Presente · revisar estrategia/producto']])}
    {field('scope','Alcance del perfil',[['standard','Adulto no gestante; sin AKI/diálisis/hepatopatía grave que exija otra pauta'],['complex','Situación fuera del perfil · individualizar']])}
    {!['anafilaxia-adulto','hipoglucemia-adulto','asma-adulto'].includes(condition)&&field('redFlags','Banderas rojas del perfil',[['no','Excluidas tras revisión clínica'],['yes','Presentes o sospechadas · otra estrategia']])}
    {frequentFields(condition,c).map(f=>field(f.key,f.label,f.options))}
   </div>
  </section>
  <PlanActions title="Actuaciones iniciales" actions={items.filter(action=>action.id.startsWith("initial:"))} sources={sources} review={review}/>
  <section className="card space-y-4 p-4" aria-label="Plan conjunto con dosis"><h2 className="text-lg font-bold">2. Tratamiento conjunto</h2><p>Las dosis visibles son una propuesta. Resolver los pendientes antes de registrar la revisión. No se administran todas las alternativas a la vez.</p>
   {plan.lines.map(line=><article className="rounded-xl border border-border p-4 [overflow-wrap:anywhere]" key={line.id} data-medication={line.id}><h3 className="mb-2 text-lg font-bold">{clinicalText(line.name)}</h3><dl className="space-y-2"><div><dt className="font-semibold">Dosis</dt><dd>{clinicalText(line.dose)}</dd></div><div><dt className="font-semibold">Vía, frecuencia y duración</dt><dd>{clinicalText(line.route)} · {clinicalText(line.timing)}</dd></div><div><dt className="font-semibold">Preparación y precauciones</dt><dd>{clinicalText(line.administration)}</dd></div><div><dt className="font-semibold">Condición</dt><dd>{clinicalText(line.condition)}</dd></div></dl><p className="mt-3 text-sm">{line.sources.map(id=><a key={id} href={sources[id]?.url} target="_blank" rel="noreferrer" className="me-3 underline">{sources[id]?.title??id}</a>)}</p><ActionReviewControl action={items.find(action=>action.id==="treatment:"+line.id)!} review={review}/></article>)}
  </section>
  <PlanActions title="Vigilancia, reevaluación y destino" actions={items.filter(action=>action.id.startsWith("monitoring:")||action.id.startsWith("destination:"))} sources={sources} review={review}/>
  <PlanActions title="Precauciones del caso" actions={items.filter(action=>action.id.startsWith("precaution:"))} sources={sources} review={review}/>

  <section className="card space-y-3 p-4"><h2 className="text-lg font-bold">4. Cierre de la revisión</h2>
   {check('criteria',plan.definition.safety)}{check('products','He comprobado producto exacto, formulación/concentración, vía, contraindicaciones y dosis previas/totales de todos los medicamentos elegidos.')}
   {check('reviewed','He revisado el caso completo, alergias y medicación, decisiones de incluir/omitir, dosis y fases, función renal/hepática y seguimiento. Los datos sin aclarar no se consideran negativos.')}
   {!!plan.missing.length&&<ul className="list-disc space-y-1 ps-5 text-warn" aria-label="Pendientes del plan">{plan.missing.map(t=><li key={t}>{clinicalText(t)}</li>)}</ul>}
   <button type="button" className="btn-primary min-h-11" disabled={!review.allEligible||review.complete} onClick={review.reviewComplete}>Validar plan completo</button>
   <p role="status" className="font-semibold">{review.complete?"Plan completo revisado en simulación.":"Plan pendiente de revisión. "+review.reviewedIds.length+" de "+items.length+" actuaciones registradas."}</p>
   {review.transferred&&<p>Propuesta revisada vinculada a la nota y al informe.</p>}
  </section>
  <details className="card p-4"><summary className="cursor-pointer underline">Fuentes, reutilización y límites</summary><div className="mt-3 space-y-3"><p>{frequentEvidence.revision} · consultadas {frequentEvidence.consulted}. {frequentEvidence.decisionId}: aceptación del contenido nuevo pendiente. Módulo reutilizado: {plan.definition.moduleId} · {plan.definition.canonicalPath}.</p>{plan.sources.map(id=><p key={id}><a href={sources[id]?.url} className="underline" target="_blank" rel="noreferrer">{sources[id]?.title??id}</a> · {sources[id]?.section}<br/>{clinicalText(sources[id]?.scope??'')}</p>)}</div></details>
 </div>;
}
