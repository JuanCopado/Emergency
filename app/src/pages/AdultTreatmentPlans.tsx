import {EpisodeHistoryPlanFacts} from '../clinical-note/history/EpisodeHistoryProjection';
import {useTranslation} from 'react-i18next';
import {Link,useInRouterContext,useSearchParams} from 'react-router-dom';
import { lazy, Suspense, useMemo, useState } from 'react';
import {ClinicalNoteDraftScope,useClinicalNoteDraft,useNoteDraftField} from '../clinical-note/draft';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import { adultSources, adultSourceFor } from '../treatment-plans/adultPlanModel';
import CompleteAcutePlan from '../treatment-plans/CompleteAcutePlan';
import CompleteFourPlan from '../treatment-plans/CompleteFourPlan';
import CompleteFrequentPlan from '../treatment-plans/CompleteFrequentPlan';
import {frequentCatalog} from '../treatment-plans/frequentCatalog';
import {isGuideKey,type GuideKey} from '../clinical-guides/guidePlanKeys';
import titles from '../clinical-guides/titles.json';
const GuideEpisode=lazy(()=>import('../treatment-plans/GuideEpisode'));
const GuidePlans=lazy(()=>import('../treatment-plans/GuidePlans'));
const catalog=[...adultSources,...frequentCatalog];

export default function AdultTreatmentPlans() {
  const routed=useInRouterContext();
  return <ClinicalNoteDraftScope>{routed?<RoutedEpisode/>:<AdultTreatmentPlanEpisode/>}</ClinicalNoteDraftScope>;
}

function RoutedEpisode(){
  const [query,setQuery]=useSearchParams();
  const id=query.get('guide');
  return <AdultTreatmentPlanEpisode requested={isGuideKey(id)?id:undefined} dismiss={()=>{const next=new URLSearchParams(query);next.delete('guide');setQuery(next,{replace:true});}}/>;
}

function AdultTreatmentPlanEpisode({requested,dismiss}:{requested?:GuideKey|undefined;dismiss?:()=>void}){
  const {i18n}=useTranslation();
  const numericLanguage=i18n.resolvedLanguage??'es';
  const {draft,setDraft,reset}=useClinicalNoteDraft();
  const {noteNumericEntries,workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets,planFactReceipts,encounter,planFactSourceRevision}=draft;
  const episode=useMemo(()=>episodePlanFacts({noteNumericEntries,numericLanguage,workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets,episodeId:encounter,sourceRevision:planFactSourceRevision,reconciliationReceipts:planFactReceipts}),
    [noteNumericEntries,numericLanguage,workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets,planFactReceipts,encounter,planFactSourceRevision]);
  const [boundEpisode,setBoundEpisode]=useState(episode);
  const [episodeVersion,setEpisodeVersion]=useState(0);
  if(episode!==boundEpisode){
    setBoundEpisode(episode);
    setEpisodeVersion(version=>version+1);
  }
  const [condition,writeCondition]=useNoteDraftField('adultPlanCondition');
  // PLAN-05: a pathology change keeps the same case (text and episode) and invalidates the previous plan review;
  // a different case is only started through the explicit, confirmed «Nuevo caso». Nothing is cleared silently.
  const [changedFrom,setChangedFrom]=useState('');
  const [confirmNewCase,setConfirmNewCase]=useState(false);
  const setCondition=(next:string)=>{
    if(condition&&next!==condition)setChangedFrom(condition);
    const current=draft.adultPlanReview;
    if(current&&!current.stale&&current.condition!==next){
      setDraft(prev=>prev.adultPlanReview===current?{...prev,adultPlanCondition:next,adultPlanReview:{...current,stale:true}}:prev);
    }else writeCondition(next);
  };
  const [caseText,setCaseText]=useState('');
  const source=adultSourceFor(condition);
  const titleOf=(key:string)=>isGuideKey(key)?titles[key][0]:catalog.find(item=>item.key===key)?.title??key;
  const caseBar=<section className="mx-auto mb-4 max-w-5xl space-y-2 rounded-xl border border-border p-3" aria-label="Caso en evaluación" data-testid="plan-case-bar">
    {changedFrom&&condition&&changedFrom!==condition&&<p role="status" data-testid="plan-condition-changed">Cambio de patología en el mismo caso ({titleOf(changedFrom)} → {titleOf(condition)}): se conservan el texto del caso y los datos del episodio; la revisión del plan anterior queda invalidada. Si se trata de otro paciente o caso, use «Nuevo caso».</p>}
    {confirmNewCase
      ?<div className="flex flex-wrap items-center gap-2"><p className="font-semibold">Se borrarán el texto del caso, los datos de todos los planes y la nota de este episodio.</p>
        <button type="button" className="btn-primary min-h-11" onClick={()=>{setConfirmNewCase(false);setChangedFrom('');reset();}}>Confirmar nuevo caso</button>
        <button type="button" className="btn-ghost min-h-11" onClick={()=>setConfirmNewCase(false)}>Cancelar</button></div>
      :<button type="button" className="btn-ghost min-h-11" onClick={()=>setConfirmNewCase(true)}>Nuevo caso</button>}
  </section>;
  // No operational consumer exists for the draft HC-LIBRE contract. Prevent mixed episodes
  // from falling through to an older quick-note or saved plan context.
  if(draft.hcLibre.state.docs.length || draft.hcLibre.draft.trim() || draft.hcLibre.withdrawn.length)
    return <>{caseBar}<section className="card p-4" role="status"><h1>Historia libre pendiente de integración</h1>
      <p>El contrato de transferencia está en borrador. Este episodio conserva la historia y no permite calcular un plan desde ella.</p>
      <EpisodeHistoryPlanFacts/>
      <Link to="/clinical-note">Volver a la historia del episodio</Link></section></>;
  const openGuide=(id:GuideKey)=>{setCondition(id);dismiss?.();};
  if(requested)return <>{caseBar}<div className="mx-auto max-w-5xl space-y-4">
    <button type="button" className="btn-ghost min-h-11" onClick={dismiss}>Volver al episodio</button>
    <Suspense fallback={<p role="status">Cargando guía…</p>}>
      <GuidePlans key={requested+episodeVersion} episode={episode} requested={requested} onApply={openGuide}/>
    </Suspense>
  </div></>;
  if(isGuideKey(condition))return <>{caseBar}<Suspense fallback={<p role="status">Cargando propuesta…</p>}>
    <GuideEpisode key={condition+episodeVersion} id={condition} episode={episode} onExit={()=>setCondition('')}/>
  </Suspense></>;
  if(frequentCatalog.some(item=>item.key===condition))return <>{caseBar}<CompleteFrequentPlan key={condition+episodeVersion} episode={episode} condition={condition} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/></>;
  if(source && ['sepsis-shock','edema-agudo-pulmon'].includes(source.key)) return <>{caseBar}<CompleteAcutePlan key={source.key+episodeVersion} episode={episode}
    source={source} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/></>;
  if(source) return <>{caseBar}<CompleteFourPlan key={source.key+episodeVersion} episode={episode} source={source} catalog={catalog} caseText={caseText}
    onCaseChange={setCaseText} onConditionChange={setCondition}/></>;
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="adult-treatment-plans">
    <header className="space-y-2"><h1 className="text-2xl font-bold">Plan de urgencias del adulto por patología</h1>
      <p>18 planes: seis candidatos ya aceptados y doce nuevos. Tratamientos, dosis, cuidados y seguimiento juntos; una revisión del conjunto por caso.</p>
      <p className="rounded-xl border border-warn p-3 font-semibold">Solo evaluación sintética local. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.</p></header>
    <Suspense fallback={<p role="status">Cargando referencias…</p>}>
      <GuidePlans key={episodeVersion} episode={episode} onApply={openGuide}/>
    </Suspense>
    <EpisodeFactsPanel episode={episode}/>
    <section className="card space-y-3 p-4"><label className="block space-y-1"><span>Patología del adulto</span>
      <select className="input" value={condition} onChange={event=>setCondition(event.target.value)}><option value="">Seleccionar patología</option>
        {catalog.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select></label>
      <p>Elige una patología. El conjunto dependerá de la rama clínica, los datos revisados y las contraindicaciones; no se administran todas las alternativas del catálogo.</p>
    </section>
  </div>;
}
