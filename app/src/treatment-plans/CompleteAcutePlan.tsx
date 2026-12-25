import {useClinicalNoteDraft} from '../clinical-note/draft';
import PlanNumericField from './PlanNumericField';
import {clinicalText} from './clinicalText';
import EpisodeFactsPanel from './EpisodeFactsPanel';
import ReferencePlanDocument from './PlanDocumentView';
import {contextForPlan,episodeActionBlocks,isEpisodeField,type EpisodePlanFacts} from './episodePlanFacts';
import PlanActions from './PlanActions';
import {PlanContinuationActions,PlanReviewClosure,PlanTreatments} from './PlanReviewSections';
import {omittedTreatments,reviewProjection} from './actionReview';
import {usePlanContext,usePlanReview} from './usePlanReview';
import { adultSources, type AdultSource } from './adultPlanModel';
import { acuteEvidence, emptyAcuteContext, mrsaRiskCriteria, nitrateConfirmation, sepsisFoci, verifiedAcutePlan, type AcuteCondition, type AcuteContext } from './verifiedAcutePlan';

export default function CompleteAcutePlan({source,episode,caseText,onCaseChange,onConditionChange,catalog=adultSources}:{catalog?:{key:string;title:string}[];source:AdultSource;episode:EpisodePlanFacts;caseText:string;onCaseChange:(text:string)=>void;onConditionChange:(condition:string)=>void}){
 const {draft}=useClinicalNoteDraft();
  const [local,setContext]=usePlanContext<AcuteContext>(source.key,{...emptyAcuteContext,caseText});
 const context:AcuteContext=contextForPlan(local,episode);
  const sepsis=source.key==='sepsis-shock';
  const plan=verifiedAcutePlan(source.key as AcuteCondition,context);
 const episodeBlocks=episodeActionBlocks(episode,plan.lines);
 plan.missing.push(...episodeBlocks.map(block=>block.reason));
 const items=reviewProjection({...plan,primarySource:plan.sourceIds[0]??''},episodeBlocks);
 const review=usePlanReview(items,plan.missing,episode,{condition:source.key,title:source.title,revision:plan.revision,catalogs:['acute']},acuteEvidence.sources);
  const update=(patch:Partial<AcuteContext>)=>{setContext(c=>({...c,...patch,...(patch.sbp!==undefined||patch.phenotype!==undefined?{nitrateHemodynamics:''}:{}),contextReviewed:false}));};
  const input=(key:keyof AcuteContext,label:string)=> isEpisodeField(episode,key)?null:<label className="block space-y-1"><span>{clinicalText(label)}</span><PlanNumericField context={context} field={key} label={clinicalText(label)} scope={`acute:${source.key}:${draft.encounter}:${draft.planFactSourceRevision}`} onChange={(raw,numericEntries)=>update({[key]:raw,numericEntries})}/></label>;
  const select=(key:keyof AcuteContext,label:string,options:readonly(readonly[string,string])[])=> isEpisodeField(episode,key)?null:<label className="block space-y-1"><span>{clinicalText(label)}</span><select className="input" value={String(context[key])} onChange={event=>update({[key]:event.target.value})}><option value="">Por aclarar</option>{options.map(([value,text])=><option key={value} value={value}>{clinicalText(text)}</option>)}</select></label>;
  const check=(key:keyof AcuteContext,label:string)=> <label className="flex min-h-11 items-start gap-2"><input type="checkbox" className="mt-1" checked={context[key]===true} onChange={event=>update({[key]:event.target.checked})}/><span>{label}</span></label>;
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="complete-acute-plan">
    <header className="space-y-2"><h1 className="text-2xl font-bold">Plan inicial · {source.title}</h1>
      <p>Tratamientos seleccionados, dosis, vías, tiempos, cuidados y reevaluación reunidos para revisar el conjunto.</p>
      <p role="note" className="rounded-xl border border-warn p-3 font-semibold">SIMULACIÓN · NO USAR EN PACIENTES. Contenido candidato aceptado por el propietario para evaluación local el {acuteEvidence.ownerAcceptance.date}; siguen vigentes los límites y la revisión de cada caso. Sin despliegue. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.</p></header>
  <ReferencePlanDocument family="acute" planKey={source.key} title={source.title}/>
  <EpisodeFactsPanel episode={episode}/>
  <PlanActions actions={items.filter(action=>action.id.startsWith("decision:"))} sources={acuteEvidence.sources} review={review}/>
    <section className="card space-y-4 p-4" aria-label="Caso y condiciones del plan">
      <label className="block space-y-1"><span>Patología del adulto</span><select className="input" value={source.key} onChange={event=>onConditionChange(event.target.value)}>{catalog.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select></label>
      {!episode.caseText&&<label className="block space-y-1"><span>Caso de evaluación · entrada libre</span><textarea className="input min-h-24" value={context.caseText} placeholder="Solo datos ficticios. El texto no se interpreta ni confirma automáticamente." onChange={event=>{onCaseChange(event.target.value);update({caseText:event.target.value});}}/></label>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{input('weight','Peso real (kg)')}{input('crcl','ClCr revisado (mL/min)')}{input('sbp','Presión sistólica (mmHg)')}{input('spo2','SpO₂ (%)')}</div>
      <p className="text-sm text-muted">ClCr no equivale automáticamente al eGFR indexado. Peso imprescindible si hay fluidos, vancomicina o soporte vasoactivo. Los datos se conservan solo en memoria; ninguna IA recibe el caso.</p>
      <div className="grid gap-3 sm:grid-cols-2">{select('allergy','Alergias a los tratamientos propuestos',[['none','Ninguna, tras revisión'],['present','Alguna presente · individualizar']])}
        {select('scope','Contexto clínico de este candidato',[['standard','Alcance estándar (criterios debajo)'],['complex','Alguna situación especial · individualizar']])}
        {select('respiratoryRisk','Riesgo de insuficiencia respiratoria hipercápnica',[['no','No, tras revisión'],['yes','Sí · objetivo de oxígeno específico']])}
        {select('phenotype',sepsis?'Situación hemodinámica':'Fenotipo de EAP',sepsis?[['sepsis','Sepsis sin shock'],['shock','Shock séptico']]:[['congestion','Congestión sin shock'],['hypertensive','Hipertensión grave/isquemia · valorar nitrato'],['shock','Shock / hipoperfusión']])}</div>
      <p className="text-sm text-muted" data-testid="scope-criteria">Alcance estándar: adulto no gestante, sin diálisis, lesión renal aguda ni insuficiencia hepática grave.</p>
      {sepsis?<>
        <div className="grid gap-3 sm:grid-cols-2">{select('focus','Foco infeccioso',sepsisFoci)}{select('resistance','Riesgo microbiológico y opción empírica',[['low','Sin riesgo resistente que invalide la pauta, sensibilidad esperada revisada'],['pseudomonas','Riesgo Pseudomonas, sin BLEE ni resistencia a la opción'],['esbl','Riesgo alto/infección invasiva BLEE susceptible a meropenem']])}{select('mrsa','Cobertura SARM justificada',[['no','No'],['yes','Sí · añadir carga de vancomicina']])}</div>
        <details className="rounded-lg border border-border p-3" data-testid="mrsa-risk-criteria"><summary className="cursor-pointer font-semibold">Criterios de alto riesgo de SARM</summary><p className="mt-3 text-sm">Ayuda para decidir. La aplicación no los evalúa ni elige la cobertura.</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{mrsaRiskCriteria.map(rule=><li key={rule}>{rule}</li>)}</ul></details>
        {(['abdomen','unknown'].includes(context.focus)||['pseudomonas','esbl'].includes(context.resistance))&&<div className="space-y-2">{select('betaMode','Perfil de perfusión betalactámica',[['extended','Prolongada tras carga · perfil UCSF explícito'],['smpc','Corta · ficha técnica, con motivo clínico']])}{context.betaMode==='smpc'&&<label className="block space-y-1"><span>Motivo de perfusión corta</span><input className="input" value={context.betaReason} onChange={event=>update({betaReason:event.target.value})}/></label>}<p className="text-sm">SSC2026 recomienda mantenimiento prolongado. El perfil UCSF excluye, entre otros, fibrosis quística, acceso insuficiente, microorganismo resistente/intermedio y entorno periprocedimiento; comprobar adecuación antes de usarlo.</p></div>}
        {context.phenotype!=='shock'&&check('fluid','Hay hipoperfusión: incluir reanimación con fluidos')}
        {(context.fluid||context.phenotype==='shock')&&<div className="grid gap-3 sm:grid-cols-2">{select('obesity','IMC superior a30 kg/m²',[['no','No · peso real'],['yes','Sí · peso ideal/ajustado revisado']])}{context.obesity==='yes'&&input('resuscitationWeight','Peso ideal/ajustado para fluidos (kg)')}</div>}
        {context.phenotype==='shock'&&<details className="rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">Adyuvantes solo si el shock los requiere</summary><div className="mt-3 space-y-2">{check('vasopressin','Noradrenalina en escalada y PAM insuficiente: añadir vasopresina')}{check('hydrocortisone','Necesidad persistente de vasopresores: añadir hidrocortisona')}</div></details>}
      </>:<>
        {context.phenotype==='shock'&&check('congestion','Congestión confirmada pese al shock: incluir diurético tras revisar perfusión')}
        {(context.phenotype!=='shock'||context.congestion)&&<div className="grid gap-3 sm:grid-cols-2">{select('priorLoop','Diurético de asa previo',[['no','No'],['yes','Sí · perfil ACC por equivalente oral diario']])}{context.priorLoop==='no'&&input('furoDose','Furosemida IV inicial elegida (mg)')}{context.priorLoop==='yes'&&<>{input('priorDose','Equivalente oral DIARIO de furosemida revisado (mg/24 h)')}{select('loopFactor','Factor de total diario IV elegido por el médico',[['1','1 vez'],['2','2 veces'],['2.5','2,5 veces']])}</>}</div>}
        {context.priorLoop==='no'&&<p className="text-sm">Referencia de ficha:20–40 mg IV. Elegir20 o40 mg según el caso; la dosis no se decide por la aplicación.</p>}
        {context.phenotype==='hypertensive'&&select('nitrateHemodynamics','Conciliación de la indicación con PAS y perfusión',[[nitrateConfirmation(context.sbp),'Fenotipo e indicación confirmados con la PA y perfusión actuales'],['incompatible','Presión o perfusión incompatibles · reevaluar']])}
        {context.phenotype==='hypertensive'&&select('nitrateContra','Contraindicaciones de nitratos, PDE5/riociguat y lesiones obstructivas',[['no','Excluidas tras revisión'],['yes','Presentes · no validar esta rama con nitrato']])}
        {context.phenotype==='shock'&&check('dobutamine','Bajo gasto persistente tras corregir presión/precarga: incluir dobutamina')}
      </>}
      {check('preparationVerified','He comprobado productos exactos, concentraciones, preparación, compatibilidad, vías y monitorización; la referencia UK no acredita disponibilidad en mi país.')}
      <label className="flex min-h-11 items-start gap-2"><input type="checkbox" className="mt-1" checked={context.contextReviewed} onChange={event=>{const checked=event.target.checked;setContext(c=>({...c,contextReviewed:checked}));}}/><span>He revisado el caso completo, alergias/medicación, función renal y condiciones de cada tratamiento. En sepsis, también cultivos, resistencia y sensibilidad local; en EAP, perfusión, congestión y contraindicaciones.</span></label>
    </section>
  <PlanActions title="Actuaciones iniciales" actions={items.filter(action=>action.id.startsWith("initial:"))} sources={acuteEvidence.sources} review={review}/>
    <PlanTreatments lines={plan.lines} items={items} omitted={omittedTreatments(plan.actions,plan.lines,items)} sources={acuteEvidence.sources} review={review} description="Solo figuran la rama y los adyuvantes seleccionados." empty="Seleccionar la rama y el contexto para construir la propuesta."/>
   <PlanContinuationActions items={items} sources={acuteEvidence.sources} review={review}/>
    <section className="card space-y-3 p-4"><h2 className="text-lg font-bold">4. Precauciones del conjunto</h2><details><summary className="cursor-pointer underline">Fuentes, versión y resolución del pendiente</summary><div className="mt-3 space-y-3"><p>{acuteEvidence.revision} · consultadas {acuteEvidence.consulted}</p><p>{sepsis?acuteEvidence.resolution.sepsis:acuteEvidence.resolution.eap}</p>{plan.sourceIds.map(id=><p key={id}><a href={acuteEvidence.sources[id].url} target="_blank" rel="noreferrer" className="underline">{clinicalText(acuteEvidence.sources[id].title)}</a> · {clinicalText(acuteEvidence.sources[id].section)}<br/>{clinicalText(acuteEvidence.sources[id].scope)}</p>)}</div></details></section>
    <PlanReviewClosure count={items.length} missing={plan.missing} review={review} footer="Cualquier cambio invalida la revisión, incluso si después se restaura el valor previo. El registro queda en memoria." />
  </div>;
}
