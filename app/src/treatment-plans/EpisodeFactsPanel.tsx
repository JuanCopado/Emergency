import {Link} from 'react-router-dom';
import {episodeFactNames,type EpisodePlanFacts} from './episodePlanFacts';

export default function EpisodeFactsPanel({episode}:{episode:EpisodePlanFacts}){
  if(!episode.caseText&&!Object.keys(episode.facts).length&&!episode.allergies&&!episode.meds&&!episode.blocking)return null;
  return <section className="card space-y-3 p-4" aria-label="Datos de la historia del episodio">
    <h2 className="text-lg font-bold">Datos de la historia del episodio</h2>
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
    {episode.blocking&&<p role="alert">Conciliar las fuentes pendientes en la historia antes de validar el plan.</p>}
    {!!episode.conflicts.length&&<p role="alert">Datos discordantes: {episode.conflicts.map(key=>episodeFactNames[key]).join(', ')}. Revisar los fragmentos en la historia.</p>}
    <Link className="underline" to="/clinical-note">Ir a la historia del episodio</Link>
  </section>;
}
