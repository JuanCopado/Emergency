import type {TreatmentLine} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';

export const sncBProducts = {
  '85651': {name:'Normon', source:'3c45c2a89b4c0e'},
  '67282': {name:'Sala', source:'2c2ea25f431fd3'},
  '78672': {name:'MIP', source:'60ce749d6183cf'},
} as const;

export type SncBSelection = {
  vanRequest?:boolean;
  vanProduct?:string;
  vanPhase?:string;
  vanMgKg?:string;
  vanDiluent?:string;
  vanPregnancyExcluded?:boolean;
  vanRenalStable?:boolean;
  vanNoAminoglycoside?:boolean;
  vanSevereAllergy?:string;
  vanConfirmed?:boolean;
};

export const sncBOffLabel = 'USO FUERA DE FICHA TÉCNICA EN MENINGITIS (AEMPS §4.1) · COBERTURA EMPÍRICA CONDICIONAL (WHO 2025 B.2.2 / ESCMID 2016).';
export const sncBAllergyNote = 'Vancomicina bloqueada. En meningitis bacteriana comunitaria, solicitar valoración por Infecciosas/UCI. Solo con baja carga de tuberculosis, valorar rifampicina en combinación con el especialista (OMS B.2.2). Nota informativa sin prescripción.';

const phaseRanges = {ordinary:[15,20], loading:[25,30]} as const;
const number = (s?:string) => s && /^\d{1,3}(?:[.,]\d{1,3})?$/u.test(s) ? Number(s.replace(',','.')) : NaN;
const aminoglycoside = /\b(?:amino(?:glu|gli|gly)cosid|ami[ck]acin|gentam[yi]cin|tobram[yi]cin|neom[yi]cin|e?streptom[yi]cin|kanam[yi]cin|plazomicin|netilmicin|paromom[yi]cin|arbekacin|sisomicin)/iu;
const plain=(value:string)=>value.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu,'').toLowerCase();

/** Evaluates the first-dose proposal only. No repeated dose or maintenance order. */
export function evaluateSncB(episode:EpisodePlanFacts, s:SncBSelection, allergyIssue:string, baseReviewed:boolean){
  const issues:string[]=[];
  if(s.vanRequest!==true)return {issues};
  if(episode.blocking||episode.conflicts.length||episode.needsReview.length)
    issues.push('Resolver discrepancias de la historia antes de calcular la primera dosis.');
  const history=plain([episode.meds,episode.caseText,...(episode.reviewLiterals??[]).map(x=>x.text)].join('\n'));
  const product=Object.hasOwn(sncBProducts,s.vanProduct??'')?sncBProducts[s.vanProduct as keyof typeof sncBProducts]:undefined;
  const phase=Object.hasOwn(phaseRanges,s.vanPhase??'')?phaseRanges[s.vanPhase as keyof typeof phaseRanges]:undefined;
  const age=number(episode.values.age), weight=number(episode.values.weight), clcr=number(episode.values.crcl);
  const mgKg=number(s.vanMgKg);
  const diluent=s.vanDiluent==='saline'?'SF 0,9%':s.vanDiluent==='glucose'?'SG 5%':undefined;
  if(!baseReviewed)issues.push('Confirmar la cobertura de base compatible y la indicación por resistencia local.');
  if(!(age>=18&&age<=120)||s.vanPregnancyExcluded!==true||
    /\b(?:embarazada|gestante|embarazo (?:confirmado|de \d+|positivo)|pregnant|gravida)\b/u.test(history.replace(/\bno (?:gestante|embarazada|gravida)\b/gu,'')))issues.push('Confirmar edad adulta y descartar embarazo.');
  if(!(weight>=40&&weight<=120))issues.push('Confirmar peso corporal total actual entre 40 y 120 kg.');
  if(!(clcr>=20)||s.vanRenalStable!==true||
    /\b(?:anuria|anuric[oa]|ira inestable|(?:hemo)?dialisis|hd|dp|crrt|rrt|trr|terapia renal sustitutiva)\b/u.test(history.replace(/\b(?:sin|no) (?:anuria|(?:hemo)?dialisis|ira inestable|terapia renal sustitutiva)\b/gu,'')))issues.push('Confirmar ClCr ≥20 mL/min y descartar anuria, IRA inestable y terapia renal sustitutiva. Si hay insuficiencia grave o diálisis, individualizar con el especialista según niveles, función residual y modalidad.');
  if(allergyIssue)issues.push(allergyIssue);
  if(s.vanSevereAllergy==='yes')issues.push(sncBAllergyNote);
  else if(s.vanSevereAllergy!=='no')issues.push('Confirmar ausencia de alergia grave a vancomicina.');
  if(!product)issues.push('Seleccionar expresamente una presentación.');
  if(s.vanProduct==='78672'&&(s.vanNoAminoglycoside!==true||aminoglycoside.test(history)))
    issues.push('Vancomicina MIP retenida. Conciliar aminoglucósidos concomitantes (AEMPS 78672 §4.5).');
  if(!phase||!(mgKg>=phase[0]&&mgKg<=phase[1]))issues.push('Elegir ordinaria o carga y transcribir mg/kg dentro de su rango.');
  if(!diluent)issues.push('Seleccionar el diluyente de uso inmediato.');
  if(s.vanConfirmed!==true)issues.push('Confirmar preparación, vigilancia y lavado de la vía IV antes y después frente a betalactámicos.');
  if(issues.length||!product||!diluent||!phase)return {issues};

  // Quantities are positive. Exact half steps round upward, with a conservative cap.
  // Integer thousandths avoid binary floating-point ambiguity at the half step.
  const units=Math.round(weight*1000)*Math.round(mgKg*1000);
  const rounded=Math.floor((units+125_000_000)/250_000_000)*250;
  const dose=Math.min(2000,rounded);
  const volume=Math.ceil(dose/5), time=Math.max(60,Math.ceil(dose/10));
  const followUp=clcr<50
    ? 'Referencia no prescriptiva, sin programar mantenimiento. Valorar cada 24 h con Infecciosas/Farmacia según niveles y función renal.'
    : 'Sin pauta de mantenimiento. Individualizar según situación renal y niveles, sin inferir normalidad por ClCr. Con función renal normal confirmada, solo como referencia no prescriptiva, 15–20 mg/kg cada 8–12 h (máximo 2 g/dosis). Control obligatorio de niveles el día 2 antes de la siguiente dosis. Referencia de valle 10–20 mg/L y 15–20 mg/L si CMI ≥1 mg/L.';
  const line:TreatmentLine={
    id:'guide-snc-b-first-dose',name:'Vancomicina '+product.name+' · AEMPS '+s.vanProduct,dose:dose+' mg',route:'IV',
    timing:'Primera dosis manual única en simulación. Sin mantenimiento programado.',
    administration:'Uso inmediato. '+diluent+' · volumen final mínimo '+volume+' mL · concentración ≤5 mg/mL. Perfusión de al menos '+time+' min y no superar 10 mg/min. Lavar la vía con SF 0,9% antes y después frente a betalactámicos.',
    condition:sncBOffLabel+' Resistencia neumocócica local alta confirmada. Solo añadida a la cobertura de base. Vigilar función renal, niveles y reacción a la perfusión. · '+(s.vanPhase==='loading'?'Carga en paciente grave':'Inicial ordinaria')+
      ' · TBW '+weight+' kg × '+mgKg+' mg/kg · redondeo a 250 mg'+(rounded>2000?' · aplicado tope conservador de 2.000 mg':'')+
      ' · ClCr '+clcr+' mL/min. '+followUp,
    sources:[product.source,'cns-infection'],
  };
  return {issues,line};
}
