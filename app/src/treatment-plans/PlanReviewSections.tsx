import type {ReactNode} from 'react';
import {clinicalText} from './clinicalText';
import type {ReviewAction,TreatmentLine} from './actionReview';
import PlanActions,{ActionReviewControl} from './PlanActions';
import type {usePlanReview} from './usePlanReview';

type Review = ReturnType<typeof usePlanReview>;
type Sources = Record<string,{title:string;url:string}>;
type ActionSection = {items:readonly ReviewAction[];sources:Sources;review:Review};

export function PlanTreatments({lines,items,sources,review,description,empty,omitted=[]}:ActionSection&
  {lines:readonly TreatmentLine[];description:string;empty?:string;omitted?:readonly ReviewAction[]}) {
  const actions=new Map(items.map(item=>[item.id,item]));
  return <section className="card space-y-4 p-4" aria-label="Plan conjunto con dosis">
    <h2 className="text-lg font-bold">Tratamiento conjunto</h2>
    <p>{description}</p>
    {lines.map(line=>{
      const action=actions.get('treatment:'+line.id);
      return <article key={line.id} data-medication={line.id} className="rounded-xl border border-border p-4 [overflow-wrap:anywhere]">
        <h3 className="mb-2 text-lg font-bold">{clinicalText(line.name)}</h3>
        <dl className="space-y-2">
          <div><dt className="font-semibold">Dosis</dt><dd>{clinicalText(line.dose)}</dd></div>
          <div><dt className="font-semibold">Vía, frecuencia y duración</dt><dd>{clinicalText(line.route)} · {clinicalText(line.timing)}</dd></div>
          <div><dt className="font-semibold">Preparación, administración y precauciones</dt><dd>{clinicalText(line.administration)}</dd></div>
          <div><dt className="font-semibold">Condición y límites</dt><dd>{clinicalText(line.condition)}</dd></div>
        </dl>
        <p className="mt-3 text-sm">{line.sources.map(id=><a key={id} href={sources[id]?.url} target="_blank" rel="noreferrer"
          className="me-3 underline">{clinicalText(sources[id]?.title??id)}</a>)}</p>
        {action&&<ActionReviewControl action={action} review={review}/>}
      </article>;
    })}
    {omitted.map(action=><article key={action.id} data-omitted={action.id.replace(/^decision:/,'')} role="note"
      className="rounded-xl border border-warn p-4 [overflow-wrap:anywhere]">
      <h3 className="mb-1 font-bold">No incluido en la propuesta: {clinicalText(action.title)}</h3>
      <p><strong>{action.status}</strong> · sin dosis mostrada. {clinicalText(action.detail)}</p>
      {!!action.reasons.length&&<ul className="list-disc ps-5 text-warn">{action.reasons.map(reason=><li key={reason}>{clinicalText(reason)}</li>)}</ul>}
    </article>)}
    {lines.length===0&&omitted.length===0&&empty&&<p>{empty}</p>}
  </section>;
}

export function PlanContinuationActions({items,sources,review}:ActionSection) {
  return <>
    <PlanActions title="Vigilancia, reevaluación y destino"
      actions={items.filter(action=>action.id.startsWith('monitoring:')||action.id.startsWith('destination:'))} sources={sources} review={review}/>
    <PlanActions title="Precauciones del caso" actions={items.filter(action=>action.id.startsWith('precaution:'))} sources={sources} review={review}/>
  </>;
}

export function PlanReviewClosure({count,missing,review,children,footer}:
  {count:number;missing:readonly string[];review:Review;children?:ReactNode;footer?:string}) {
  return <section className="card space-y-3 p-4" aria-label="Validación del plan completo">
    <h2 className="text-lg font-bold">Cierre de la revisión</h2>
    {children}
    {missing.length>0&&<ul className="list-disc space-y-1 ps-5 text-warn" aria-label="Pendientes del plan">
      {missing.map(reason=><li key={reason}>{clinicalText(reason)}</li>)}
    </ul>}
    <button type="button" className="btn-primary min-h-11" disabled={!review.allEligible||review.complete}
      onClick={review.reviewComplete}>Validar plan completo</button>
    <p role="status" className="font-semibold">{review.complete?'Plan completo revisado en simulación.':
      `Plan pendiente de revisión. ${review.reviewedIds.length} de ${count} actuaciones registradas.`}</p>
    {review.transferred&&<p>Propuesta revisada vinculada a la nota y al informe.</p>}
    {footer&&<p className="text-sm text-muted">{footer}</p>}
  </section>;
}
