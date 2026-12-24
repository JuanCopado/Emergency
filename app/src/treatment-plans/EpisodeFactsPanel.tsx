import NumericReconciliationChoices from '../clinical-note/NumericReconciliationChoices';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {Link} from 'react-router-dom';
import {episodeFactNames,type EpisodePlanFacts} from './episodePlanFacts';

const baselineUnits={weight:'kg',spo2:'%',sbp:'mmHg',dbp:'mmHg'};

export default function EpisodeFactsPanel({episode}:{episode:EpisodePlanFacts}){
  const {draft,setDraft}=useClinicalNoteDraft();
  if(!episode.caseText&&!Object.keys(episode.facts).length&&!episode.baselines.length&&!episode.notices.length&&!episode.allergies&&!episode.meds&&!episode.blocking)return null;
  return <section className="card space-y-3 p-4" aria-label="Datos de la historia del episodio">
    <h2 className="text-lg font-bold">Datos de la historia del episodio</h2>
    <dl className="grid gap-3 sm:grid-cols-2">
      {Object.entries(episode.facts).map(([name,observations])=><div key={name}>
        <dt className="font-semibold">{episodeFactNames[name as keyof typeof episodeFactNames]}</dt>
        {observations.map((fact,i)=><dd key={i} className="text-sm">
          {(name==='weight'||name==='spo2')&&episode.baselines.some(b=>b.field===name&&b.literal===fact.literal)
            ?<span data-testid={'plan-current-'+name}>Actual ({episode.values[name]===undefined?'no se usa en el cálculo':'usado en el cálculo'}): {fact.value} {name==='weight'?'kg':'%'} · procedencia: «{fact.literal}»</span>
            :fact.literal} · {fact.document}{fact.date?(' · '+fact.date):''}{fact.time?(' '+fact.time):''}
          {fact.origin==='edit'&&<span> · edición del usuario (original: {fact.original})</span>}
        </dd>)}
      </div>)}
      <div><dt className="font-semibold">Alergias</dt><dd className="whitespace-pre-wrap">{episode.allergies||'No consta'}</dd></div>
      <div><dt className="font-semibold">Medicación habitual</dt><dd className="whitespace-pre-wrap">{episode.meds||'No consta'}</dd></div>
    </dl>
    {Object.values(episode.reconciliation).map(state=><div key={state.field} data-testid={'plan-recon-'+state.field}>
      {state.observations.map((obs,i)=><p key={i}>{state.superseded.includes(obs)?<del>{obs.written} (sustituido)</del>:obs.written} · {obs.docId} · {obs.literal}</p>)}
      {state.needsReview&&<p>Dato pendiente de conciliación.</p>}
      {state.unconfirmed&&<div role="note" data-testid={'plan-'+state.field+'-confirm'}><p>{state.field==='age'?'Edad leída del texto: no se usa en ningún cálculo hasta confirmar que es la del paciente. Si no lo es, escribe la correcta.':'Peso leído del texto: no se usa en ningún cálculo hasta confirmar que es el actual del paciente. Si no lo es, escribe el correcto.'}</p></div>}
      {(state.field==='age'||state.field==='weight')&&episode.contexts?.[state.field]?.map(phrase=><p key={phrase} className="text-sm" data-testid={'plan-'+state.field+'-phrase'}>En el texto: «{phrase}»</p>)}
      {!episode.blocking&&<NumericReconciliationChoices state={state} onChange={(numericChoices,numericLanguage)=>setDraft(prev=>prev.encounter!==draft.encounter||prev.adultPlanRevision!==draft.adultPlanRevision?prev:{...prev,planFactReceipts:[...prev.planFactReceipts.filter(r=>r.field!==state.field),{field:state.field,value:'',fingerprint:state.fingerprint,numericSourceFingerprint:state.numericSourceFingerprint,numericChoices,numericLanguage,episodeId:prev.encounter,sourceRevision:prev.planFactSourceRevision}]})}/>}
      {(state.needsReview||state.unconfirmed&&!episode.conflicts.includes(state.field==='age'?'age':'weight')) && !episode.blocking && state.options.map(value=><button key={value} className="btn-ghost" type="button"
        onClick={()=>setDraft(prev=>prev.encounter!==draft.encounter||prev.adultPlanRevision!==draft.adultPlanRevision?prev:
          {...prev,planFactReceipts:[...prev.planFactReceipts.filter(r=>r.field!==state.field),{field:state.field,value,fingerprint:state.fingerprint,numericSourceFingerprint:state.numericSourceFingerprint,numericChoices:state.numericChoices,numericLanguage:state.numericLanguage,episodeId:prev.encounter,sourceRevision:prev.planFactSourceRevision}]})}>
          {state.unconfirmed?(state.field==='age'?'Es la edad del paciente:':'Es el peso actual del paciente:'):'Confirmar'} {state.observations.some(o=>o.value===value&&o.numericResolution)?`${value} ${state.observations.find(o=>o.value===value)?.unit??''} ← `:''}{state.written[value]??value}</button>)}
      {state.status==='reconciled'&&<p>Vigente confirmado · {state.written[state.value!]??state.value}</p>}
    </div>)}
    {episode.baselines.map((b,i)=><p key={'basal-'+i} className="text-sm" data-testid={'plan-baseline-'+b.field}>
      {episodeFactNames[b.field]} · basal (excluido del cálculo): {b.value} {baselineUnits[b.field]} · descartado · procedencia: «{b.literal}» · {b.document}</p>)}
    {episode.notices.map((notice,i)=><p key={'notice-'+i} role="alert" data-testid="plan-baseline-notice">{notice}</p>)}
    {episode.blocking&&<p role="alert">Conciliar las fuentes pendientes en la historia antes de validar el plan.</p>}
    {!!episode.conflicts.length&&<p role="alert">Datos discordantes: {episode.conflicts.map(key=>episodeFactNames[key]).join(', ')}. Revisar los fragmentos en la historia.</p>}
    <Link className="underline" to="/clinical-note">Ir a la historia del episodio</Link>
  </section>;
}
