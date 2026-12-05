import { useMemo, useState } from 'react';
import {ClinicalNoteDraftScope,useClinicalNoteDraft,useNoteDraftField} from '../clinical-note/draft';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import { adultSources, adultSourceFor } from '../treatment-plans/adultPlanModel';
import CompleteAcutePlan from '../treatment-plans/CompleteAcutePlan';
import CompleteFourPlan from '../treatment-plans/CompleteFourPlan';
import CompleteFrequentPlan from '../treatment-plans/CompleteFrequentPlan';
import {frequentCatalog} from '../treatment-plans/frequentCatalog';
const catalog=[...adultSources,...frequentCatalog];

export default function AdultTreatmentPlans() {
  return <ClinicalNoteDraftScope><AdultTreatmentPlanEpisode/></ClinicalNoteDraftScope>;
}

function AdultTreatmentPlanEpisode(){
  const {draft,setDraft}=useClinicalNoteDraft();
  const {workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets}=draft;
  const episode=useMemo(()=>episodePlanFacts({workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets}),
    [workspaceText,integration,age,ageUnit,therapyWeight,allergies,meds,vitalSets]);
  const [boundEpisode,setBoundEpisode]=useState(episode);
  const [episodeVersion,setEpisodeVersion]=useState(0);
  if(episode!==boundEpisode){
    setBoundEpisode(episode);
    setEpisodeVersion(version=>version+1);
  }
  const [condition,writeCondition]=useNoteDraftField('adultPlanCondition');
  const setCondition=(next:string)=>{
    const current=draft.adultPlanReview;
    if(current&&!current.stale&&current.condition!==next){
      setDraft(prev=>prev.adultPlanReview===current?{...prev,adultPlanCondition:next,adultPlanReview:{...current,stale:true}}:prev);
    }else writeCondition(next);
  };
  const [caseText,setCaseText]=useState('');
  const source=adultSourceFor(condition);
  if(frequentCatalog.some(item=>item.key===condition))return <CompleteFrequentPlan key={condition+episodeVersion} episode={episode} condition={condition} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/>;
  if(source && ['sepsis-shock','edema-agudo-pulmon'].includes(source.key)) return <CompleteAcutePlan key={source.key+episodeVersion} episode={episode}
    source={source} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/>;
  if(source) return <CompleteFourPlan key={source.key+episodeVersion} episode={episode} source={source} catalog={catalog} caseText={caseText}
    onCaseChange={setCaseText} onConditionChange={setCondition}/>;
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="adult-treatment-plans">
    <header className="space-y-2"><h1 className="text-2xl font-bold">Plan de urgencias del adulto por patología</h1>
      <p>18 planes: seis candidatos ya aceptados y doce nuevos. Tratamientos, dosis, cuidados y seguimiento juntos; una revisión del conjunto por caso.</p>
      <p className="rounded-xl border border-warn p-3 font-semibold">Solo evaluación sintética local. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.</p></header>
    <EpisodeFactsPanel episode={episode}/>
    <section className="card space-y-3 p-4"><label className="block space-y-1"><span>Patología del adulto</span>
      <select className="input" value={condition} onChange={event=>setCondition(event.target.value)}><option value="">Seleccionar patología</option>
        {catalog.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select></label>
      <p>Elige una patología. El conjunto dependerá de la rama clínica, los datos revisados y las contraindicaciones; no se administran todas las alternativas del catálogo.</p>
    </section>
  </div>;
}
