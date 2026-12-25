import PlanNumericField from './PlanNumericField';
import EpisodeFactsPanel from './EpisodeFactsPanel';
import ReferencePlanDocument from './PlanDocumentView';
import {contextForPlan,episodeActionBlocks,isEpisodeField,type EpisodePlanFacts} from './episodePlanFacts';
import PlanActions from './PlanActions';
import {PlanContinuationActions,PlanReviewClosure,PlanTreatments} from './PlanReviewSections';
import {omittedTreatments,reviewProjection} from './actionReview';
import {usePlanContext,usePlanReview} from './usePlanReview';
import {clinicalText} from './clinicalText';
import {scopeContextLabel} from './scopeContext';
import {type CatalogChoice} from './frequentCatalog';
import {useEffect} from 'react';
import {rememberAllergens,writtenAllergy} from './allergyTextConflict';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {emptyFrequentContext,frequentEvidence,frequentFields,verifiedFrequentPlan,type FrequentContext} from './verifiedFrequentPlan';

const sources:Record<string,{title:string;url:string;section:string;scope:string}>=frequentEvidence.sources;
export default function CompleteFrequentPlan({condition,episode,catalog,caseText,onCaseChange,onConditionChange}:{condition:string;catalog:CatalogChoice[];episode:EpisodePlanFacts;caseText:string;onCaseChange:(value:string)=>void;onConditionChange:(value:string)=>void}){
 const [local,setContext]=usePlanContext<FrequentContext>(condition,{...emptyFrequentContext,caseText});
 const {draft}=useClinicalNoteDraft();
 // Acta F (Codex 7642583428, Work 7649717524): every allergen documented in this episode, in any plan, stays on record
 // until it is reconciled; replacing or removing it in the text never lifts its retention. A new episode starts empty.
 const episodeSeen=Object.values(draft.adultPlanDrafts).reduce((seen,slot)=>rememberAllergens(seen,String(slot?.context?.allergyTextSeen??'')),'');
 const c:FrequentContext={...contextForPlan(local,episode),allergyTextSeen:rememberAllergens(episodeSeen,local.allergyTextSeen)};
 const written=writtenAllergy(c.caseText);
 const remembered=rememberAllergens(local.allergyTextSeen,written);
 useEffect(()=>{if(written&&remembered!==local.allergyTextSeen)setContext(old=>({...old,allergyTextSeen:rememberAllergens(old.allergyTextSeen,written)}));},[written,remembered,local.allergyTextSeen,setContext]);
 const plan=verifiedFrequentPlan(condition,c);
 const episodeBlocks=episodeActionBlocks(episode,plan.lines);
 plan.missing.push(...episodeBlocks.map(block=>block.reason));
 const items=reviewProjection({...plan,initial:plan.definition.initial,monitoring:[],destination:plan.definition.followUp,primarySource:plan.definition.sources[0]??''},episodeBlocks);
 const review=usePlanReview(items,plan.missing,episode,{condition,title:plan.definition.title,revision:plan.revision,catalogs:['frequent']},sources);
 const update=(patch:Partial<FrequentContext>)=>{setContext(old=>({...old,...patch,...(patch.branch!==undefined||patch.careSetting!==undefined||patch.spo2!==undefined||patch.pef!==undefined?{ipratropium:''}:{}),...(patch.sex!==undefined&&patch.sex!==old.sex||patch.maleProfile!==undefined&&patch.maleProfile!==old.maleProfile?{criteria:false}:{}),...(patch.allergy!==undefined||patch.caseText!==undefined?{allergyTextResolution:''}:{}),reviewed:false}));};
 const field=(key:keyof FrequentContext,label:string,options?:readonly(readonly[string,string])[])=>isEpisodeField(episode,key)?null:<label className="block space-y-1" key={key}><span>{clinicalText(label)}</span>{options?<select className="input" aria-label={label} value={String(c[key])} onChange={e=>update({[key]:e.target.value})}><option value="">Por aclarar</option>{options.map(([value,title])=><option value={value} key={value}>{clinicalText(title)}</option>)}</select>:key==='thiamineProductRef'?<input className="input" aria-label={label} value={String(c[key])} onChange={e=>update({[key]:e.target.value})}/>:<PlanNumericField context={c} field={key} label={clinicalText(label)} scope={`frequent:${condition}:${draft.encounter}:${draft.planFactSourceRevision}`} onChange={(raw,numericEntries)=>update({[key]:raw,numericEntries})}/>}</label>;
 const check=(key:'reviewed'|'criteria'|'products',label:string)=><label className="flex min-h-11 items-start gap-3"><input className="mt-1" type="checkbox" checked={c[key]} onChange={e=>{if(key==='reviewed'){const reviewed=e.target.checked;setContext(old=>({...old,reviewed}));}else update({[key]:e.target.checked});}}/><span>{label}</span></label>;
 const needsWeight=c.support==='paracetamol'||condition==='migrana-aguda'&&(c.option.includes('paracetamol')||c.antiemetic==='metoclopramide');
 return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="complete-frequent-plan">
  <header className="space-y-2"><h1 className="text-2xl font-bold">Plan conjunto · {plan.definition.title}</h1><p>Tratamiento inicial, dosis, cuidados y seguimiento juntos. Una revisión del conjunto; alternativas y fases claramente separadas.</p><p className="rounded-xl border border-warn p-3 font-semibold" role="note">SIMULACIÓN · NO USAR EN PACIENTES. Nuevos planes candidatos pendientes de aceptación de su alcance. Se conservan las aceptaciones de los seis planes anteriores. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Sin despliegue.</p></header>
  <ReferencePlanDocument family="frequent" planKey={condition}/>
  <EpisodeFactsPanel episode={episode}/>
  <PlanActions actions={items.filter(action=>action.id.startsWith("decision:"))} sources={sources} review={review}/>
  <section className="card space-y-4 p-4" aria-label="Datos de la propuesta">
   <label className="block space-y-1"><span>Patología del adulto</span><select className="input" aria-label="Patología del adulto" value={condition} onChange={e=>onConditionChange(e.target.value)}>{catalog.map(s=><option value={s.key} key={s.key}>{s.title}</option>)}</select></label>
   {!episode.caseText&&<label className="block space-y-1"><span>Caso de evaluación · entrada libre</span><textarea className="input min-h-24" aria-label="Caso de evaluación · entrada libre" value={c.caseText} placeholder="Solo datos ficticios. No se infieren diagnóstico ni datos ausentes." onChange={e=>{onCaseChange(e.target.value);update({caseText:e.target.value});}}/></label>}
   {(()=>{const label=scopeContextLabel(condition,c.sex);return label?<p className="rounded-xl border border-warn p-2 text-sm font-semibold" role="note" data-testid={label.id} data-review-status={label.reviewStatus} data-translation-status={label.translationStatus} lang="es">{label.text}</p>:null;})()}
   <p className="text-sm text-muted">{plan.definition.scope} Datos solo en memoria; no IA ni envío del caso. La revisión de la app no debe retrasar tratamiento urgente.</p>
   <div className="grid gap-3 sm:grid-cols-2">
    {field('age','Edad (años)')}{needsWeight&&field('weight','Peso real (kg)')}
    {field('allergy','Alergia a medicamentos/productos de ESTE plan',[['none','Ninguna relevante tras revisión'],['present','Presente · revisar estrategia/producto']])}
    {field('scope','Alcance del perfil',[['standard','Dentro del perfil (criterios debajo)'],['complex','Situación fuera del perfil · individualizar']])}<p className="text-sm text-muted" data-testid="scope-criteria">Perfil: adulto no gestante, sin lesión renal aguda, diálisis ni hepatopatía grave que exija otra pauta.</p>
    {!['anafilaxia-adulto','hipoglucemia-adulto','asma-adulto'].includes(condition)&&field('redFlags','Banderas rojas del perfil',[['no','Excluidas tras revisión clínica'],['yes','Presentes o sospechadas · otra estrategia']])}
    {frequentFields(condition,c).map(f=>field(f.key,f.label,f.options))}
   </div>
  </section>
  <PlanActions title="Actuaciones iniciales" actions={items.filter(action=>action.id.startsWith("initial:"))} sources={sources} review={review}/>
  <PlanTreatments lines={plan.lines} items={items} omitted={omittedTreatments(plan.actions,plan.lines,items)} sources={sources} review={review} description="Las dosis visibles son propuestas. Resuelve los pendientes antes de registrar la revisión."/>
   <PlanContinuationActions items={items} sources={sources} review={review}/>

  <PlanReviewClosure count={items.length} missing={plan.missing} review={review}>
    {check('criteria',plan.definition.safety)}{check('products','He comprobado producto exacto, formulación/concentración, vía, contraindicaciones y dosis previas/totales de todos los medicamentos elegidos.')}
   {check('reviewed','He revisado el caso completo, alergias y medicación, decisiones de incluir/omitir, dosis y fases, función renal/hepática y seguimiento. Los datos sin aclarar no se consideran negativos.')}
   </PlanReviewClosure>
  <details className="card p-4"><summary className="cursor-pointer underline">Fuentes, reutilización y límites</summary><div className="mt-3 space-y-3"><p>{frequentEvidence.revision} · consultadas {frequentEvidence.consulted}. {frequentEvidence.decisionId}: aceptación del contenido nuevo pendiente. Módulo reutilizado: {plan.definition.moduleId} · {plan.definition.canonicalPath}.</p>{plan.sources.map(id=><p key={id}><a href={sources[id]?.url} className="underline" target="_blank" rel="noreferrer">{sources[id]?.title??id}</a> · {sources[id]?.section}<br/>{clinicalText(sources[id]?.scope??'')}</p>)}</div></details>
 </div>;
}
