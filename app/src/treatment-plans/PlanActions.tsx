import type {PlanAction} from './planAction';

export default function PlanActions({actions,sources}:{actions:PlanAction[];sources:Record<string,{title:string;url:string}>}){
  if(!actions.length)return null;
  return <section className="card space-y-3 p-4" aria-label="Decisiones y actuaciones clínicas">
    <h2 className="text-lg font-bold">Decisiones y actuaciones clínicas</h2>
    <ul className="divide-y divide-border">
      {actions.map(action=>{
        const source=sources[action.source];
        return <li key={action.id} className="space-y-1 py-3" data-action={action.id}>
          <h3 className="font-semibold">{action.title}</h3>
          <p><strong>{action.status}</strong> · {action.detail}</p>
          {source&&<a className="text-sm underline" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>}
        </li>;
      })}
    </ul>
  </section>;
}
