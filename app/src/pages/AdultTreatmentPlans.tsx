import { useState } from 'react';
import { adultSources, adultSourceFor } from '../treatment-plans/adultPlanModel';
import CompleteAcutePlan from '../treatment-plans/CompleteAcutePlan';
import CompleteFourPlan from '../treatment-plans/CompleteFourPlan';
import CompleteFrequentPlan from '../treatment-plans/CompleteFrequentPlan';
import {frequentCatalog} from '../treatment-plans/frequentCatalog';
const catalog=[...adultSources,...frequentCatalog];

export default function AdultTreatmentPlans() {
  const [condition,setCondition]=useState('');
  const [caseText,setCaseText]=useState('');
  const source=adultSourceFor(condition);
  if(frequentCatalog.some(item=>item.key===condition))return <CompleteFrequentPlan key={condition} condition={condition} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/>;
  if(source && ['sepsis-shock','edema-agudo-pulmon'].includes(source.key)) return <CompleteAcutePlan key={source.key}
    source={source} catalog={catalog} caseText={caseText} onCaseChange={setCaseText} onConditionChange={setCondition}/>;
  if(source) return <CompleteFourPlan key={source.key} source={source} catalog={catalog} caseText={caseText}
    onCaseChange={setCaseText} onConditionChange={setCondition}/>;
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="adult-treatment-plans">
    <header className="space-y-2"><h1 className="text-2xl font-bold">Plan de urgencias del adulto por patología</h1>
      <p>18 planes: seis candidatos ya aceptados y doce nuevos. Tratamientos, dosis, cuidados y seguimiento juntos; una revisión del conjunto por caso.</p>
      <p className="rounded-xl border border-warn p-3 font-semibold">Solo evaluación sintética local. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.</p></header>
    <section className="card space-y-3 p-4"><label className="block space-y-1"><span>Patología del adulto</span>
      <select className="input" value={condition} onChange={event=>setCondition(event.target.value)}><option value="">Seleccionar patología</option>
        {catalog.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select></label>
      <p>Elige una patología. El conjunto dependerá de la rama clínica, los datos revisados y las contraindicaciones; no se administran todas las alternativas del catálogo.</p>
    </section>
  </div>;
}
