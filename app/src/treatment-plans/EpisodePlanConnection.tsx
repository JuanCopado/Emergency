import {type Dispatch,type SetStateAction} from 'react';
import {Link} from 'react-router-dom';
import {useClinicalNoteDraft,useNoteDraftField} from '../clinical-note/draft';
import MedicationReviewCard from '../clinical-note/MedicationReviewCard';
import {reviewNoteMedication} from '../clinical-note/medicationReview';
import {episodePatient,type EpisodePlanSlot} from './episodePatient';
import {clinicalText} from './clinicalText';
import {episodePlanDocumentsCurrent,restoreLinkedDocumentBase} from './episodePlanDocuments';

export function useEpisodePlan<T extends Record<string,string|boolean>>(condition:string,initial:T){
  const {draft}=useClinicalNoteDraft();
  const [slots,setSlots]=useNoteDraftField('adultPlanDrafts');
  const [,setReceipt]=useNoteDraftField('adultPlanReview');
  const patient=episodePatient(draft);
  const slot=slots[condition]??{context:initial,version:0,review:null};
  const change=(fn:(slot:EpisodePlanSlot)=>EpisodePlanSlot)=>setSlots(all=>({...all,[condition]:fn(all[condition]??{context:initial,version:0,review:null})}));
  const context={...slot.context,caseText:patient.caseText,weight:patient.weight,...('age'in initial?{age:patient.age}:{}),...(patient.allergyNone&&slot.context.allergy!=='present'?{allergy:'none'}:{})} as unknown as T;
  const setContext:Dispatch<SetStateAction<T>>=action=>{setReceipt(old=>old?{...old,stale:true}:null);change(old=>({...old,context:typeof action==='function'?action(old.context as T):action}));};
  const setVersion:Dispatch<SetStateAction<number>>=action=>change(old=>({...old,version:typeof action==='function'?action(old.version):action}));
  const setReview=(review:EpisodePlanSlot['review'])=>change(old=>({...old,review}));
  const unclear=(value:string)=>!value.trim()||/^(?:no|no consta[n]?|desconocid[oa]s?|por aclarar|sin datos|no documentad[oa]s?|pendiente|unknown)[.!]?$/iu.test(value.trim());
  const missing=[...patient.conflicts,...(!patient.adult?['Aclarar edad adulta en la nota.']:[]),...(unclear(patient.allergies)?['Aclarar alergias en la nota; vacío/desconocido no significa ninguna.']:[]),...(unclear(patient.meds)?['Aclarar medicación habitual en la nota; vacío/desconocido no significa ninguna.']:[])];
  if(draft.adultPlanDocuments?.conflicts.length)missing.push('El bloque vinculado fue alterado y no puede localizarse con seguridad. Revisa los documentos antes de validar.');
  return {context,setContext,version:slot.version,setVersion,review:slot.review,setReview,missing,
    medicationMissing:(text:string)=>reviewNoteMedication({allergies:patient.allergies,meds:patient.meds,plan:text}).filter(f=>f.severity==='alert').map(f=>`Resolver alerta de alergia antes de validar: ${f.drug} / ${f.allergen}.`),
    saveReview:(title:string,text:string)=>setReceipt({condition,title,text,revision:draft.adultPlanRevision,stale:false})};
}

export function EpisodePatientPanel(){
  const {draft,setDraft}=useClinicalNoteDraft(),p=episodePatient(draft);
  return <section className="card space-y-3 p-4" aria-label="Datos compartidos con la nota">
    <h2 className="text-xl font-bold">Un episodio · nota y tratamiento</h2>
    <p>Se reutilizan los datos explícitos de la nota. Completa aquí solo lo que falte; no se infieren negativos ni se cambia el original.</p>
    <dl className="grid gap-3 sm:grid-cols-2">{([['age','Edad',p.age?`${p.age} años`:'Sin aclarar'],['weight','Peso real',p.weight?`${p.weight} kg`:'Sin aclarar'],['allergies','Alergias',p.allergies||'Sin aclarar'],['meds','Medicación habitual',p.meds||'Sin aclarar']] as const).map(([key,label,value])=><div key={key}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap">{value}</dd><dd className="text-sm text-muted">{p.provenance[key]}</dd></div>)}</dl>
    {!!p.conflicts.length&&<ul role="alert">{p.conflicts.map(t=><li key={t}>{t}</li>)}</ul>}
    <details><summary className="cursor-pointer underline">Completar o corregir datos del episodio</summary><div className="grid gap-3 py-3 sm:grid-cols-2">
      <label>Edad en la nota<input className="input" value={draft.age} onChange={e=>setDraft(d=>({...d,age:e.target.value}))}/></label>
      <label>Unidad de edad<select className="input" value={draft.ageUnit} onChange={e=>setDraft(d=>({...d,ageUnit:e.target.value as 'years'|'months'}))}><option value="years">Años</option><option value="months">Meses</option></select></label>
      <label>Peso real en la nota (kg)<input className="input" value={draft.therapyWeight} onChange={e=>setDraft(d=>({...d,therapyWeight:e.target.value}))}/></label>
      <label>Alergias en la nota<textarea className="input" value={draft.allergies} onChange={e=>setDraft(d=>({...d,allergies:e.target.value}))}/></label>
      <label>Medicación habitual en la nota<textarea className="input" value={draft.meds} onChange={e=>setDraft(d=>({...d,meds:e.target.value}))}/></label>
    </div></details>
    <Link className="underline" to="/clinical-note">Volver a la nota clínica libre</Link><p className="text-sm">Solo memoria de esta pestaña. Un nuevo episodio o cerrar la página descarta los datos. Cambiar la nota invalida las revisiones previas.</p>
  </section>;
}

export function PlanMedicationContext({text,missing}:{text:string;missing:string[]}){
  const {draft}=useClinicalNoteDraft(),p=episodePatient(draft);
  return <section className="card space-y-3 p-4" aria-label="Conciliación con la nota">
    <MedicationReviewCard allergies={p.allergies} meds={p.meds} plan={text} planState="structured_pending"/>
    <p>Se conserva la medicación habitual para contrastarla con el conjunto. Esta comparación no verifica todas las interacciones. Revisar tratamientos previos, duplicidades y alergias aplicables al plan.</p>
    {!!missing.length&&<ul role="alert">{missing.map(t=><li key={t}>{t}</li>)}</ul>}
  </section>;
}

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

export function candidatePlanText(title:string,plan:unknown,sources:Record<string,{title:string;url:string}>){
  const p=plan as {definition?:{initial:string[];followUp:string[];sources:string[]};sources?:string[];sourceIds?:string[];initial?:string[];lines:{name:string;dose:string;route:string;timing:string;administration:string;condition:string;sources:string[]}[];monitoring?:string[];destination?:string[];warnings:string[]};
  const ids=[...new Set([...(p.sources??p.sourceIds??p.definition?.sources??[]),...p.lines.flatMap(l=>l.sources)])];
  return [title,'Candidato para evaluación local. No es una orden médica.',...(p.initial??p.definition?.initial??[]),
    ...p.lines.map(l=>`${l.name}\nDosis: ${l.dose}\nVía y frecuencia: ${l.route} · ${l.timing}\nAdministración: ${l.administration}\nCondición: ${l.condition}`),
    'Reevaluación y precauciones',...(p.monitoring??[]),...(p.destination??p.definition?.followUp??[]),...p.warnings].map(clinicalText).join('\n\n')+
    '\n\nFuentes\n\n'+ids.map(id=>sources[id]?`${sources[id]?.title}: ${sources[id]?.url}`:id).join('\n\n');
}

/** Adapter for the existing line-based reconciler; display names/doses remain unchanged in the full proposal. */
export function planMedicationText(plan:unknown){
  const p=plan as {lines:{name:string;dose:string;route:string;timing:string}[]};
  return p.lines.map(l=>`se pauta ${l.name.split('·')[0]?.trim()} ${l.dose} ${l.route} ${l.timing}`).join('\n');
}
