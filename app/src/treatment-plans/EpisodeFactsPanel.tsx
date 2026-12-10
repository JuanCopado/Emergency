import {calculationHoldLabel} from './episodeCalculationHold';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {Link} from 'react-router-dom';
import {episodeFactNames,type EpisodePlanFacts} from './episodePlanFacts';

export default function EpisodeFactsPanel({episode}:{episode:EpisodePlanFacts}){
  const {draft,setDraft}=useClinicalNoteDraft();
  if(!episode.caseText&&!Object.keys(episode.facts).length&&!episode.allergies&&!episode.meds&&!episode.blocking)return null;
  return <section className="card space-y-3 p-4" aria-label="Datos de la historia del episodio">
    <h2 className="text-lg font-bold">Datos de la historia del episodio</h2>
    {!!episode.reviewCandidates.observations.length&&<section aria-label="Constantes pendientes de revisión" data-runtime-allowed="false">
      <h3>Constantes extraídas · revisión obligatoria</h3>
      <p>Propuesta sin autorización para cálculos. Revisar valor, unidad, temporalidad y procedencia en la historia.</p>
      {episode.reviewCandidates.observations.map((fact,i)=><p key={i}>{fact.name}: {fact.value} {fact.unit??''} · {fact.sourceKind==='override'?'Corrección clínica':fact.document} · {fact.literal}{fact.sourceKind==='override'&&<span> · Original conservado: {fact.original.literal}</span>} · {fact.temporal==='unspecified'?'Temporalidad no especificada':'Basal o histórico: aclarar'} · {fact.uncertain?'incierto':'sin marca de duda'}{episode.reviewCandidates.conflicts.includes(fact.key)?' · CONTRADICCIÓN: bloqueo':''}</p>)}
    </section>}
    {!!Object.keys(episode.structuredReview.candidates).length&&<section aria-label="Datos explícitos pendientes de revisión" data-runtime-allowed="false">
      <h3>Datos explícitos · revisión obligatoria</h3>
      <p>No se rellenan campos ni se autorizan cálculos. Confirmar los datos en la historia.</p>
      {Object.entries(episode.structuredReview.candidates).map(([key,value])=>{const fact=value as {value:string|number;literal:string;document:string;sourceKind?:string;original?:{literal:string}};return <p key={key}>{key==='age'?'Edad':key==='sex'?'Sexo':key}: {String(fact.value)} · {fact.literal} · {fact.sourceKind==='override'?'Corrección clínica':fact.document}{fact.sourceKind==='override'&&<span> · Original conservado: {fact.original?.literal}</span>}</p>;})}
    </section>}
    {!!episode.structuredReview.conflicts.length&&<p role="alert">Extracción ambigua o contradictoria: {episode.structuredReview.conflicts.join(', ')}. Revisión obligatoria.</p>}
    {!!episode.calculationHolds?.length&&<p role="alert">Datos extraídos solo para revisión: no disponibles para cálculos ({episode.calculationHolds.map(key=>episodeFactNames[key as keyof typeof episodeFactNames]??calculationHoldLabel(key)).join(', ')}).</p>}
    <dl className="grid gap-3 sm:grid-cols-2">
      {Object.entries(episode.facts).map(([name,observations])=><div key={name}>
        <dt className="font-semibold">{episodeFactNames[name as keyof typeof episodeFactNames]}</dt>
        {observations.map((fact,i)=><dd key={i} className="text-sm">
          {fact.literal} · {fact.document}{fact.date?(' · '+fact.date):''}{fact.time?(' '+fact.time):''}
        </dd>)}
      </div>)}
      <div><dt className="font-semibold">Alergias</dt><dd className="whitespace-pre-wrap">{episode.allergies||'No consta'}</dd></div>
      <div><dt className="font-semibold">Medicación habitual</dt><dd className="whitespace-pre-wrap">{episode.meds||'No consta'}</dd></div>
    </dl>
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
