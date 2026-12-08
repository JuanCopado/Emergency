import {EpisodeHistoryPlanFacts} from '../clinical-note/history/EpisodeHistoryProjection';
import {Link,useInRouterContext,useSearchParams} from 'react-router-dom';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {ClinicalNoteDraftScope,useClinicalNoteDraft,useNoteDraftField} from '../clinical-note/draft';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import { adultSources, adultSourceFor } from '../treatment-plans/adultPlanModel';
import CompleteAcutePlan from '../treatment-plans/CompleteAcutePlan';
import CompleteFourPlan from '../treatment-plans/CompleteFourPlan';
import CompleteFrequentPlan from '../treatment-plans/CompleteFrequentPlan';
import {useTranslation} from 'react-i18next';
import '../i18n';
import {HTML_LANG,UI_PARAM,baseLang,copyFor,coveredLang,languageLabel,type CoveredLang} from '../direct-access/copy';
import {frequentCatalog} from '../treatment-plans/frequentCatalog';
const catalog=[...adultSources,...frequentCatalog];

export default function AdultTreatmentPlans() {
  return <ClinicalNoteDraftScope><AdultTreatmentPlanEpisode/></ClinicalNoteDraftScope>;
}

function AdultTreatmentPlanEpisode(){
  const {draft,setDraft,reset}=useClinicalNoteDraft();
  const {workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets,planFactReceipts,encounter,planFactSourceRevision}=draft;
  const episode=useMemo(()=>episodePlanFacts({workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets,episodeId:encounter,sourceRevision:planFactSourceRevision,reconciliationReceipts:planFactReceipts}),
    [workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets,planFactReceipts,encounter,planFactSourceRevision]);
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
  // #209 direct access: «?plan=<key>» selects an existing plan through the same setCondition (PLAN-05 rules apply).
  const inRouter=useInRouterContext();
  const withRequest=(node:ReactNode)=><>{inRouter&&<PlanRequest keys={catalog.map(item=>item.key)} apply={setCondition}/>}{node}</>;
  const source=adultSourceFor(condition);
  const titleOf=(key:string)=>catalog.find(item=>item.key===key)?.title??key;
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
    return withRequest(<>{caseBar}<HistoryBlock/></>);
  if(frequentCatalog.some(item=>item.key===condition))return withRequest(<>{caseBar}<CompleteFrequentPlan key={condition+episodeVersion} episode={episode} condition={condition} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/></>);
  if(source && ['sepsis-shock','edema-agudo-pulmon'].includes(source.key)) return withRequest(<>{caseBar}<CompleteAcutePlan key={source.key+episodeVersion} episode={episode}
    source={source} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/></>);
  if(source) return withRequest(<>{caseBar}<CompleteFourPlan key={source.key+episodeVersion} episode={episode} source={source} catalog={catalog} caseText={caseText}
    onCaseChange={setCaseText} onConditionChange={setCondition}/></>);
  return withRequest(<div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="adult-treatment-plans">
    <header className="space-y-2"><h1 className="text-2xl font-bold">Plan de urgencias del adulto por patología</h1>
      <p>18 planes: seis candidatos ya aceptados y doce nuevos. Tratamientos, dosis, cuidados y seguimiento juntos; una revisión del conjunto por caso.</p>
      <p className="rounded-xl border border-warn p-3 font-semibold">Solo evaluación sintética local. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.</p></header>
    <EpisodeFactsPanel episode={episode}/>
    <section className="card space-y-3 p-4"><label className="block space-y-1"><span>Patología del adulto</span>
      <select className="input" value={condition} onChange={event=>setCondition(event.target.value)}><option value="">Seleccionar patología</option>
        {catalog.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select></label>
      <p>Elige una patología. El conjunto dependerá de la rama clínica, los datos revisados y las contraindicaciones; no se administran todas las alternativas del catálogo.</p>
    </section>
  </div>);
}

/** Applies a «?plan=<key>» request once, then removes it from the URL. Unknown keys select nothing and say so. */
function PlanRequest({keys,apply}:{keys:string[];apply:(key:string)=>void}){
  const [params,setParams]=useSearchParams();
  const requested=params.get('plan');
  const [unknown,setUnknown]=useState('');
  useEffect(()=>{
    if(!requested)return;
    if(keys.includes(requested)){setUnknown('');apply(requested);}else setUnknown(requested);
    const next=new URLSearchParams(params);next.delete('plan');setParams(next,{replace:true});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[requested]);
  const flow=useFlowLang();
  return unknown?<p role="status" lang={HTML_LANG[flow.lang]} className="mx-auto mb-4 max-w-5xl rounded-xl border border-warn p-3" data-testid="plan-request-unknown"><FlowFallback flow={flow}/>{copyFor(flow.lang)('unknownPlan')}</p>:null;
}

/** Interface language of the plan-entry messages: the active es/pt-PT/en locale; under an uncovered locale, the language chosen
 *  explicitly in direct access (?ui=) or Spanish, always with a visible fallback note (never a silent switch). */
type FlowLang={lang:CoveredLang;fallbackFrom:string|null};
function useFlowLang():FlowLang{
  const {i18n}=useTranslation();const [params]=useSearchParams();
  const active=i18n.resolvedLanguage??i18n.language;const covered=coveredLang(active);
  if(covered)return {lang:covered,fallbackFrom:null};
  return {lang:coveredLang(params.get(UI_PARAM)??'')??'es',fallbackFrom:baseLang(active)};
}
function FlowFallback({flow}:{flow:FlowLang}){
  return flow.fallbackFrom?<span className="block text-sm" role="note" data-testid="plan-language-fallback">{languageLabel(flow.fallbackFrom)} → {languageLabel(flow.lang)}</span>:null;
}
function HistoryBlock(){
  const flow=useFlowLang();const t=copyFor(flow.lang);
  return <section className="card p-4" role="status" lang={HTML_LANG[flow.lang]} data-testid="plan-history-block"><FlowFallback flow={flow}/><h1>{t('hcBlockTitle')}</h1>
    <p>{t('hcBlockBody')}</p>
    <EpisodeHistoryPlanFacts/>
    <Link to="/clinical-note">{t('hcBlockBack')}</Link></section>;
}
