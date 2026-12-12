import {useClinicalNoteDraft} from '../clinical-note/draft';
import {Link} from 'react-router-dom';
import {episodeFactNames,type EpisodePlanFacts} from './episodePlanFacts';

export default function EpisodeFactsPanel({episode}:{episode:EpisodePlanFacts}){
  const {draft,setDraft}=useClinicalNoteDraft();
  if(!episode.caseText&&!Object.keys(episode.facts).length&&!episode.allergies&&!episode.meds&&!episode.blocking&&!Object.keys(episode.baseline).length)return null;
  return <section className="card space-y-3 p-4" aria-label="Datos de la historia del episodio">
    <h2 className="text-lg font-bold">Datos de la historia del episodio</h2>
    <dl className="grid gap-3 sm:grid-cols-2">
      {Object.entries(episode.facts).map(([name,observations])=><div key={name}>
        <dt className="font-semibold">{episodeFactNames[name as keyof typeof episodeFactNames]}</dt>
        {observations.map((fact,i)=><dd key={i} className="text-sm">
          {fact.literal} · {fact.document}{fact.date?(' · '+fact.date):''}{fact.time?(' '+fact.time):''}
          {fact.origin==='edit'&&<span> · edición del usuario (original: {fact.original})</span>}
        </dd>)}
      </div>)}
      <div><dt className="font-semibold">Alergias</dt><dd className="whitespace-pre-wrap">{episode.allergies||'No consta'}</dd></div>
      <div><dt className="font-semibold">Medicación habitual</dt><dd className="whitespace-pre-wrap">{episode.meds||'No consta'}</dd></div>
    </dl>
    {Object.entries(episode.baseline).map(([name,observations])=><p key={'baseline-'+name} data-testid={'plan-baseline-'+name} className="text-sm">
      {episodeFactNames[name as keyof typeof episodeFactNames]} basal, excluido del cálculo: {observations.map(fact=>fact.value+(fact.unit?' '+fact.unit:'')+' («'+fact.literal+'»)'+(fact.fragment&&fact.fragment!==fact.literal?' · fragmento: '+fact.fragment:'')+' · '+fact.document).join(' | ')}</p>)}
    {episode.alerts.map(alert=><p key={'alert-'+alert.field} role="alert" data-testid={'plan-alert-'+alert.field}>{alert.text}</p>)}
    {!!episode.ambiguousBaseline.length&&<p role="alert" data-testid="plan-baseline-ambiguous">No se distingue el valor basal del actual en: {episode.ambiguousBaseline.map(key=>episodeFactNames[key]).join(', ')}. Confirmar el valor actual en la historia antes de usarlo.</p>}
    {Object.values(episode.reconciliation).map(state=><div key={state.field} data-testid={'plan-recon-'+state.field}>
      {state.observations.map((obs,i)=><p key={i}>{state.superseded.includes(obs)?<del>{obs.written} (sustituido)</del>:obs.written} · {obs.docId} · {obs.literal}</p>)}
      {state.needsReview&&<p>Dato pendiente de conciliación.</p>}
      {state.needsReview && !episode.blocking && state.options.map(value=><button key={value} className="btn-ghost" type="button"
        onClick={()=>setDraft(prev=>prev.encounter!==draft.encounter||prev.adultPlanRevision!==draft.adultPlanRevision?prev:
          {...prev,planFactReceipts:[...prev.planFactReceipts.filter(r=>r.field!==state.field),{field:state.field,value,fingerprint:state.fingerprint,episodeId:prev.encounter,sourceRevision:prev.planFactSourceRevision}]})}>
        Confirmar {state.written[value]??value}</button>)}
      {state.status==='reconciled'&&<p>Vigente confirmado · {state.written[state.value!]??state.value}</p>}
    </div>)}
    {episode.blocking&&<p role="alert">Conciliar las fuentes pendientes en la historia antes de validar el plan.</p>}
    {!!episode.conflicts.length&&<p role="alert">Datos discordantes: {episode.conflicts.map(key=>episodeFactNames[key]).join(', ')}. Revisar los fragmentos en la historia.</p>}
    <Link className="underline" to="/clinical-note">Ir a la historia del episodio</Link>
  </section>;
}
