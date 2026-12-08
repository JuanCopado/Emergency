import {allowActionReview,type ReviewAction} from './actionReview';
import {clinicalText} from './clinicalText';

type Controls = {
  reviewedIds: readonly string[];
  complete: boolean;
  record: (action:ReviewAction)=>void;
};
type Sources = Record<string,{title:string;url:string}>;

export function ActionReviewControl({action,review}:{action:ReviewAction;review:Controls}) {
  const reviewed=review.reviewedIds.includes(action.id);
  const exclusion=action.status==='NO INDICADO'||action.status==='CONTRAINDICADO';
  return <div className="space-y-2">
    <p><strong>{action.status}</strong></p>
    {!!action.reasons.length&&<ul className="list-disc ps-5 text-warn">{action.reasons.map(reason=><li key={reason}>{clinicalText(reason)}</li>)}</ul>}
    <button type="button" className="btn-ghost min-h-9 px-2"
      disabled={review.complete||reviewed||!allowActionReview(action)}
      aria-label={action.id.startsWith('treatment:')?('Revisar '+clinicalText(action.title)):undefined}
      data-review-action={action.id} onClick={()=>review.record(action)}>
      {reviewed?'Registrada':exclusion?'Registrar exclusión':'Revisar actuación'}
    </button>
  </div>;
}

export default function PlanActions({actions,sources,review,title='Decisiones y actuaciones clínicas'}:
  {actions:readonly ReviewAction[];sources:Sources;review:Controls;title?:string}) {
  if(!actions.length)return null;
  return <section className="card space-y-3 p-4" aria-label={title}>
    <h2 className="text-lg font-bold">{title}</h2>
    <ul className="divide-y divide-border">
      {actions.map(action=><li key={action.id} className="space-y-1 py-3" data-action={action.id.startsWith('decision:')?action.id.slice(9):action.id}>
        {action.id.startsWith('decision:')&&<h3 className="font-semibold">{action.title}</h3>}
        <p>{clinicalText(action.detail)}</p>
        {action.sources.map(id=>sources[id]&&<a key={id} className="text-sm underline" href={sources[id].url}
          target="_blank" rel="noreferrer">{sources[id].title}</a>)}
        <ActionReviewControl action={action} review={review}/>
      </li>)}
    </ul>
  </section>;
}
