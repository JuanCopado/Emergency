import type {ReactNode} from 'react';
import {clinicalText} from './clinicalText';
import {applicability,type ReviewAction,type TreatmentLine} from './actionReview';
import PlanActions,{ActionReasons,ActionReviewControl} from './PlanActions';
import type {usePlanReview} from './usePlanReview';

type Review = ReturnType<typeof usePlanReview>;
type Sources = Record<string,{title:string;url:string}>;
type ActionSection = {items:readonly ReviewAction[];sources:Sources;review:Review};

function Regimen({line,sources}:{line:TreatmentLine;sources:Sources}) {
  return <>
    <dl className="space-y-2">
      <div><dt className="font-semibold">Dosis</dt><dd>{clinicalText(line.dose)}</dd></div>
      <div><dt className="font-semibold">Vía, frecuencia y duración</dt><dd>{clinicalText(line.route)} · {clinicalText(line.timing)}</dd></div>
      <div><dt className="font-semibold">Preparación, administración y precauciones</dt><dd>{clinicalText(line.administration)}</dd></div>
      <div><dt className="font-semibold">Condición y límites</dt><dd>{clinicalText(line.condition)}</dd></div>
    </dl>
    <p className="mt-3 text-sm">{line.sources.map(id=><a key={id} href={sources[id]?.url} target="_blank" rel="noreferrer"
      className="me-3 underline">{clinicalText(sources[id]?.title??id)}</a>)}</p>
  </>;
}

/**
 * Three explicit groups: APLICABLE (proposed for this case), REFERENCIA (regimen consultable but not applicable until pending
 * data resolve) and EXCLUIDO (contraindicated/not indicated here). Non-applicable regimens stay consultable inside a closed
 * disclosure labelled as reference; they are never presented as treatment for the case.
 */
export function PlanTreatments({lines,items,sources,review,description,empty,omitted=[]}:ActionSection&
  {lines:readonly TreatmentLine[];description:string;empty?:string;omitted?:readonly ReviewAction[]}) {
  const actions=new Map(items.map(item=>[item.id,item]));
  const grouped=lines.map(line=>{const action=actions.get('treatment:'+line.id);return {line,action,kind:action?applicability(action):'REFERENCIA' as const};});
  const applicable=grouped.filter(g=>g.kind==='APLICABLE'),reference=grouped.filter(g=>g.kind==='REFERENCIA'),excluded=grouped.filter(g=>g.kind==='EXCLUIDO');
  return <section className="card space-y-4 p-4" aria-label="Plan conjunto con dosis">
    <h2 className="text-lg font-bold">Tratamiento conjunto</h2>
    <p>{description}</p>
    <h3 className="font-bold" data-treatment-group="applicable">Aplicable al caso</h3>
    {applicable.map(({line,action})=><article key={line.id} data-medication={line.id} data-applicability="APLICABLE" className="rounded-xl border border-border p-4 [overflow-wrap:anywhere]">
      <h3 className="mb-2 text-lg font-bold">{clinicalText(line.name)}</h3>
      <Regimen line={line} sources={sources}/>
      {action&&<ActionReviewControl action={action} review={review}/>}
    </article>)}
    {applicable.length===0&&<p data-testid="no-applicable-treatment">Ningún tratamiento farmacológico es aplicable al caso con los datos actuales.{lines.length===0&&empty?' '+empty:''}</p>}
    {reference.length>0&&<div className="space-y-3" data-treatment-group="reference">
      <h3 className="font-bold">Pautas de referencia · no aplicables al caso hasta resolver los pendientes</h3>
      {reference.map(({line,action})=><article key={line.id} data-medication={line.id} data-applicability="REFERENCIA" role="note" className="rounded-xl border border-warn p-4 [overflow-wrap:anywhere]">
        <h4 className="mb-1 font-bold">REFERENCIA · {clinicalText(line.name)}</h4>
        {action&&<ActionReviewControl action={action} review={review}/>}
        <details><summary className="cursor-pointer underline">Consultar la pauta de referencia (no es una indicación para este caso)</summary><Regimen line={line} sources={sources}/></details>
      </article>)}
    </div>}
    {excluded.length>0&&<div className="space-y-3" data-treatment-group="excluded">
      <h3 className="font-bold">Excluido para este caso</h3>
      {excluded.map(({line,action})=><article key={line.id} data-medication={line.id} data-applicability="EXCLUIDO" role="note" className="rounded-xl border-2 border-danger p-4 [overflow-wrap:anywhere]">
        <h4 className="mb-1 font-bold">EXCLUIDO · {action?.status} · {clinicalText(line.name)}</h4>
        {action&&<ActionReviewControl action={action} review={review}/>}
        <details><summary className="cursor-pointer underline">Pauta de referencia: {action?.status==='CONTRAINDICADO'?'contraindicada':'no indicada'} en este caso, no aplicable</summary><Regimen line={line} sources={sources}/></details>
      </article>)}
    </div>}
    {omitted.map(action=><article key={action.id} data-omitted={action.id.replace(/^decision:/,'')} role="note"
      className="rounded-xl border border-warn p-4 [overflow-wrap:anywhere]">
      <h3 className="mb-1 font-bold">No incluido en la propuesta: {clinicalText(action.title)}</h3>
      <p><strong>{action.status}</strong> · sin dosis mostrada. {clinicalText(action.detail)}</p>
      <ActionReasons action={action} shared={review.sharedReasons}/>
    </article>)}
  </section>;
}

export function PlanContinuationActions({items,sources,review}:ActionSection) {
  return <>
    <PlanActions title="Vigilancia, reevaluación y destino"
      actions={items.filter(action=>action.id.startsWith('monitoring:')||action.id.startsWith('destination:'))} sources={sources} review={review}/>
    <PlanActions title="Precauciones del caso" actions={items.filter(action=>action.id.startsWith('precaution:'))} sources={sources} review={review}/>
  </>;
}

export function PlanReviewClosure({count,missing,review,children,footer,partial}:
  {count:number;missing:readonly string[];review:Review;children?:ReactNode;footer?:string;partial?:boolean}) {
  return <section className="card space-y-3 p-4" aria-label={partial?'Revisión de la propuesta inicial':'Validación del plan completo'}>
    <h2 className="text-lg font-bold">Cierre de la revisión</h2>
    {children}
    {missing.length>0&&<ul id="pendientes-del-plan" className="list-disc space-y-1 ps-5 text-warn" aria-label="Pendientes del plan">
      {missing.map(reason=><li key={reason}>{clinicalText(reason)}</li>)}
    </ul>}
    <button type="button" className="btn-primary min-h-11" disabled={!review.allEligible||review.complete}
      onClick={review.reviewComplete}>{partial?'Vincular actuaciones revisadas':'Validar plan completo'}</button>
    <p role="status" className="font-semibold">{review.complete?(partial?'Actuaciones iniciales revisadas en simulación.':'Plan completo revisado en simulación.'):
      `Plan pendiente de revisión. ${review.reviewedIds.length} de ${count} actuaciones registradas.`}</p>
    {review.transferred&&<p>Propuesta revisada vinculada a la nota y al informe.</p>}
    {footer&&<p className="text-sm text-muted">{footer}</p>}
  </section>;
}
