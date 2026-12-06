import {Link} from 'react-router-dom';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {episodePlanDocumentsCurrent,restoreLinkedDocumentBase} from './episodePlanDocuments';

export function EpisodePlanInNote(){
  const {draft}=useClinicalNoteDraft(),r=draft.adultPlanReview;
  return <section className="card space-y-3 p-4" aria-label="Tratamiento conjunto del episodio">
    <h2 className="text-xl font-bold">Tratamiento conjunto por patología</h2>
    {r?<><p role="status">{r.stale?'Revisión desactualizada: la nota o el plan han cambiado.':'Plan completo revisado en simulación.'} {r.title}</p><details><summary>Ver tratamiento, cuidados y fuentes</summary><p className="whitespace-pre-wrap">{r.text}</p></details></>:<p>Los 18 planes reutilizan edad, peso, alergias y medicación de esta nota.</p>}
    <Link className="btn-primary inline-block" to="/treatment-plans">{r?.stale?'Revisar de nuevo el tratamiento':'Elegir y revisar tratamiento completo'}</Link>
    <EpisodePlanDocumentsStatus/>
    <p className="text-sm">La revisión incorpora el conjunto con dosis y fuentes a la nota final y al informe profesional de alta. Conserva el original y no lo convierte en tratamiento domiciliario. La exportación clínica mantiene sus controles de privacidad y recibo terapéutico. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.</p>
  </section>;
}

export function EpisodePlanDocumentsStatus(){
  const {draft,setDraft}=useClinicalNoteDraft();
  if(!draft.adultPlanReview)return null;
  const current=episodePlanDocumentsCurrent(draft);
  const names={plan:'Tratamiento de la nota',final:'Nota final',report:'Informe de alta'};
  return <aside className="space-y-2 rounded-xl border border-border p-3" data-testid="episode-plan-documents-status">
    <p role="status">{current?'Tratamiento incorporado automáticamente a la nota final y al informe de alta, con dosis y fuentes.':'Tratamiento pendiente de nueva validación. El bloque automático se retira de los documentos hasta revisarlo de nuevo.'}</p>
    {!current&&<Link className="btn-ghost inline-block" to="/treatment-plans">Volver al plan y validar de nuevo</Link>}
    {!!draft.adultPlanDocuments?.conflicts.length&&<p role="alert">No se puede retirar con seguridad el bloque alterado de: {draft.adultPlanDocuments.conflicts.map(key=>names[key]).join(', ')}. Se conserva el texto y se bloquea su validación/exportación hasta resolverlo.</p>}
    {draft.adultPlanDocuments?.conflicts.map(key=><button type="button" className="btn-ghost" key={key} onClick={()=>{
      if(window.confirm('Se restaurará la copia anterior de este documento. Su borrador editado se conservará en el historial local. Después debe volver a validar el plan.'))setDraft(s=>restoreLinkedDocumentBase(s,key));
    }}>Recuperar copia anterior · {names[key]}</button>)}
    {!!draft.adultPlanDocuments?.withdrawn.length&&<details><summary>Ver borradores editados retirados de los documentos</summary>{draft.adultPlanDocuments.withdrawn.map((item,i)=><div key={i}><h3>{names[item.destination]}</h3><p className="whitespace-pre-wrap">{item.text}</p></div>)}</details>}
    <p className="text-sm">Es una propuesta revisada del episodio; no acredita que se haya administrado ni prescribe por defecto medicación para casa.</p>
  </aside>;
}
