import { useDisplayCountry } from '../lib/displayDecimal';
import { displayDigits } from '../lib/displayDecimal';
import {useState} from 'react';
import {computeBolus} from '../lib/infusion';
import {clinicalNumber,type NumericEntry} from '../lib/clinicalNumber';
import {ClinicalNumericInput} from '../components/ClinicalNumericInput';

const labels={
 es:['Dosis única IV · adulto','Simulación. Verifica indicación, prescripción, concentración final y monitorización. La carga de una perfusión no se aplica aquí.','Indicación','Inducción de anestesia general · Ketolar, España','Otra indicación · dosis ya prescrita','Peso confirmado (kg)','Dosis prescrita','Concentración final verificada','Caso ficticio adulto. He verificado dosis, unidades, vía y presentación.','Cantidad por administración','Volumen de la dosis','Solo para inducción anestésica. La ficha indica 1–4,5 mg/kg IV en al menos 60 segundos. Requiere personal especializado, vigilancia y medios de reanimación. Riesgo de apnea y aumento de presión arterial. No extrapolar a analgesia ni sedación de procedimientos.','Fuera del intervalo de la ficha o peso incompatible con el cálculo.','Comprobación aritmética sin validación de indicación, límites ni velocidad. Sin concentración no se calcula el volumen.','Usa punto decimal. No uses separadores de miles.','Borrar','Dosis fija','Según peso'],
 pt:['Dose única IV · adulto','Simulação. Confirme indicação, prescrição, concentração final e monitorização. A dose de carga da perfusão não se aplica aqui.','Indicação','Indução da anestesia geral · Ketolar, Espanha','Outra indicação · dose já prescrita','Peso confirmado (kg)','Dose prescrita','Concentração final verificada','Caso fictício adulto. Confirmei dose, unidades, via e apresentação.','Quantidade por administração','Volume da dose','Apenas para indução anestésica. A ficha espanhola indica 1–4,5 mg/kg IV em pelo menos 60 segundos. Exige equipa especializada, vigilância e meios de reanimação. Risco de apneia e aumento da pressão arterial. Não extrapolar para analgesia nem sedação para procedimentos.','Fora do intervalo da ficha ou peso incompatível com o cálculo.','Verificação aritmética sem validação da indicação, limites ou velocidade. Sem concentração não se calcula o volume.','Use ponto decimal, sem separadores de milhares.','Limpar','Dose fixa','Por peso'],
 fr:['Dose IV unique · adulte','Simulation. Vérifier indication, prescription, concentration finale et surveillance. La dose de charge de la perfusion ne s’applique pas ici.','Indication','Induction de l’anesthésie générale · Ketolar, Espagne','Autre indication · dose déjà prescrite','Poids confirmé (kg)','Dose prescrite','Concentration finale vérifiée','Cas fictif adulte. Dose, unités, voie et présentation vérifiées.','Quantité par administration','Volume de la dose','Induction anesthésique uniquement. La fiche espagnole indique 1–4,5 mg/kg IV en au moins 60 secondes. Personnel spécialisé, surveillance et matériel de réanimation indispensables. Risque d’apnée et de hausse de pression artérielle. Ne pas extrapoler à l’analgésie ou à la sédation procédurale.','Hors intervalle ou poids incompatible avec le calcul.','Calcul arithmétique sans validation de l’indication, des limites ni de la vitesse. Sans concentration, aucun volume calculé.','Utiliser le point décimal sans séparateur de milliers.','Effacer','Dose fixe','Selon le poids'],
 en:['Single IV dose · adult','Simulation. Check indication, prescription, final concentration and monitoring. An infusion loading dose does not apply here.','Indication','General anaesthesia induction · Ketolar, Spain','Other indication · prescribed dose','Confirmed weight (kg)','Prescribed dose','Verified final concentration','Fictitious adult case. Dose, units, route and product confirmed.','Amount per administration','Dose volume','Anaesthetic induction only. The Spanish label specifies 1–4.5 mg/kg IV over at least 60 seconds. Specialist staff, monitoring and resuscitation equipment required. Risk of apnoea and elevated blood pressure. Do not extrapolate to analgesia or procedural sedation.','Outside the label range or incompatible weight.','Arithmetic only. Indication, limits and rate are not validated. No volume without a concentration.','Use a decimal point and no thousands separators.','Clear','Fixed dose','By weight']
};
export default function SingleDose({id,name,lang,initialWeight}:{id:string;name:string;lang:string;initialWeight:string}){
  useDisplayCountry();
 const c=labels[lang as keyof typeof labels]??labels.en;
 const [mode,setMode]=useState('');
 const [basis,setBasis]=useState('weight');
 const [weight,setWeight]=useState<NumericEntry>(initialWeight);
 const [dose,setDose]=useState<NumericEntry>('');
 const [conc,setConc]=useState<NumericEntry>('');
 const [confirmed,setConfirmed]=useState(false);
 const induction=mode==='induction';
 const unit=id==='fentanyl'?'mcg':'mg';
 const byWeight=induction||basis==='weight';
 const w=clinicalNumber(weight,{unit:'kg',minimum:'1',maximum:'180'}),d=clinicalNumber(dose,{unit:unit+(byWeight?'/kg':'')}),v=clinicalNumber(conc,{unit:unit+'/mL'});
 const invalid=!!((dose&&(!d||d<=0||(induction&&(d<1||d>4.5))))||(byWeight&&weight&&(!w||w<1||w>180))||(conc&&(!v||v<=0)));
 const amount=mode&&confirmed&&!invalid&&d&&d>0?(byWeight?w?computeBolus({dosePerKg:d,unit:unit==='mg'?'mg/kg':'mcg/kg',weightKg:w}).amount:null:d):null;
 const fmt=(n:number)=>displayDigits(new Intl.NumberFormat('en-US',{maximumSignificantDigits:10,useGrouping:false}).format(n),lang);
 function reset(next:string){setMode(next);setBasis('weight');setDose('');setConc('');setConfirmed(false);if(!next)setWeight('')}
 function field(title:string,value:NumericEntry,change:(s:NumericEntry)=>void,unitName:string){
  return <label className="block text-sm font-semibold">{title}<ClinicalNumericInput aria-label={title} className="input mt-1 w-full" contract={{unit:unitName,...(unitName==='kg'?{minimum:'1',maximum:'180'}:{minimum:'0',exclusiveMinimum:true})}} scope={`single:${id}:${title}`} value={value} onChange={value=>{change(value);setConfirmed(false)}}/></label>
 }
 return <section className="card space-y-3 p-4" data-testid="fast-single-dose">
  <h2 className="text-lg font-bold">{name} · {c[0]}</h2>
  <p className="text-sm">{c[1]}</p>
  <label className="block">{c[2]}<select className="input w-full" value={mode} onChange={e=>reset(e.target.value)}>
    <option value="">—</option>{id==='ketamine'&&<option value="induction">{c[3]}</option>}<option value="manual">{c[4]}</option>
  </select></label>
  {mode&&<>
   {induction?<p role="note" className="rounded-lg border p-3">{c[11]} <a className="underline" href="https://cima.aemps.es/cima/dochtml/ft/47034/FichaTecnica_47034.html" target="_blank" rel="noreferrer">AEMPS · Ketolar · 4.2 / 4.4</a></p>:
    <select className="input" aria-label={c[6]} value={basis} onChange={e=>{setBasis(e.target.value);setDose('');setConfirmed(false)}}><option value="weight">{c[17]}</option><option value="fixed">{c[16]}</option></select>}
   <p className="text-sm">{c[13]} {c[14]}</p>
   <div className="grid gap-3 sm:grid-cols-3">
    {byWeight&&field(c[5]!,weight,setWeight,'kg')}
    {field(c[6]+' ('+unit+(byWeight?'/kg':'')+')',dose,setDose,unit+(byWeight?'/kg':''))}
    {field(c[7]+' ('+unit+'/mL)',conc,setConc,unit+'/mL')}
   </div>
   {invalid&&<p role="alert">{c[12]} {c[14]}</p>}
   <label className="flex gap-2"><input type="checkbox" checked={confirmed} disabled={invalid||!dose||(byWeight&&!weight)} onChange={e=>setConfirmed(e.target.checked)}/>{c[8]}</label>
   {amount!==null&&amount>0&&Number.isFinite(amount)&&<output className="block rounded-lg border p-3 font-bold">{c[9]} · {fmt(amount)} {unit}
    {v&&amount/v>0&&Number.isFinite(amount/v)?<span className="block">{c[10]} · {fmt(amount/v)} mL</span>:null}</output>}
   <button type="button" className="btn-ghost" onClick={()=>reset('')}>{c[15]}</button>
  </>}
 </section>
}
