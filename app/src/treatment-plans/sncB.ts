import type {TreatmentLine} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {isStrictGeneralAllergyNegation} from '../clinical-note/allergyStatus';

export const sncBProducts = {
  '85651': {name:'Normon', source:'149d75bbcb46e6'},
  '67282': {name:'Sala', source:'ff06f4b231e55a'},
  '78672': {name:'MIP', source:'a33b5e20d7d8d0'},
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
  vanAminoglycosideReviewed?:boolean;
  vanSevereAllergy?:string;
  vanConfirmed?:boolean;
};

export const sncBOffLabel = 'Uso fuera de ficha técnica en meningitis (AEMPS §4.1) · cobertura empírica condicional (OMS 2025 B.2.2 / ESCMID 2016).';
export const sncBAllergyNote = 'Alergia grave a vancomicina documentada. Vancomicina bloqueada. En meningitis bacteriana comunitaria, solicitar valoración por Infecciosas/UCI. La OMS B.2.2 contempla la valoración especializada de rifampicina en combinación en entornos con baja carga de tuberculosis. Nota informativa sin prescripción.';
export const sncBAllergyMissing = 'Registrar la alergia grave a vancomicina en la historia y retirar cualquier declaración incompatible antes de revisar o exportar.';
export const sncBAminoglycosideWarning = 'Posible aminoglucósido concomitante: mayor riesgo de toxicidad renal y auditiva. Conciliar con el equipo tratante y confirmar vigilancia renal y de niveles antes de proponer la dosis (ficha AEMPS §4.5).';

const phaseRanges = {ordinary:[15,20], loading:[25,30]} as const;
const number = (s?:string) => s && /^\d{1,3}(?:[.,]\d{1,3})?$/u.test(s) ? Number(s.replace(',','.')) : NaN;
const fold=(s:string)=>s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu,'').toLowerCase();
const aminoglycoside = /\b(?:aminogl[ui]c[oa]sid\w*|ami[ck]a(?:cin\w*)?|genta(?:micin\w*|mycin\w*)?|tobra(?:(?:micin|mycin)\w*)?|neo(?:micin|mycin)\w*|e?strepto(?:micin|mycin)\w*|kana(?:micin|mycin)\w*|plazo(?:micin|mycin)\w*|netil(?:micin|mycin)\w*|paro(?:momicin|momycin)\w*|arbekacin\w*|siso(?:micin|mycin)\w*)\b/u;
export const sncBAminoglycosideSignal = (medications:string) => aminoglycoside.test(fold(medications));

const severeAllergyLine = /^(?:(?:alergia grave|anafilaxia|reaccion alergica grave|reacao alergica grave|scar|sindrome de kounis)\s+(?:(?:confirmad[ao]|documentad[ao])\s+)?a|(?:anaphylaxis|severe allergy|severe allergic reaction)\s+to)\s+(?:vancomicina|vancomycin)[.!]?$/u;
const allergyLine=(line:string)=>fold(line).trim().replace(/^[-•*]\s*/u,'');
const vancomycinName=/\b(?:vancomicina|vancomycin)\b/u;
export function sncBSevereAllergyMention(history:string){
  return history.split(/\r?\n/u).some(line=>severeAllergyLine.test(allergyLine(line)));
}
export function sncBSevereAllergyDocumented(history:string){
  const lines=history.split(/\r?\n/u);
  return sncBSevereAllergyMention(history)&&!lines.some(line=>{
    const value=allergyLine(line);
    return isStrictGeneralAllergyNegation(line)||(vancomycinName.test(value)&&!severeAllergyLine.test(value));
  });
}

/** Evaluates the first-dose proposal only. No repeated dose or maintenance order. */
export function evaluateSncB(episode:EpisodePlanFacts, s:SncBSelection, allergyIssue:string, baseReviewed:boolean){
  const issues:string[]=[];
  if (!s.vanRequest) return {issues};
  const product=Object.hasOwn(sncBProducts,s.vanProduct??'')?sncBProducts[s.vanProduct as keyof typeof sncBProducts]:undefined;
  const phase=Object.hasOwn(phaseRanges,s.vanPhase??'')?phaseRanges[s.vanPhase as keyof typeof phaseRanges]:undefined;
  const age=number(episode.values.age), weight=number(episode.values.weight), clcr=number(episode.values.crcl);
  const mgKg=number(s.vanMgKg);
  const diluent=s.vanDiluent==='saline'?'SF 0,9%':s.vanDiluent==='glucose'?'SG 5%':undefined;
  if(!baseReviewed)issues.push('Confirmar la cobertura de base compatible y la indicación por resistencia local.');
  if(!(age>=18&&age<=120)||s.vanPregnancyExcluded!==true)issues.push('Confirmar edad adulta y descartar embarazo.');
  if(!(weight>=40&&weight<=120))issues.push('Confirmar peso corporal total actual entre 40 y 120 kg.');
  if(!(clcr>=20)||s.vanRenalStable!==true)issues.push('Confirmar ClCr ≥20 mL/min y descartar anuria, IRA inestable y terapia renal sustitutiva.');
  if(allergyIssue)issues.push(allergyIssue);
  if(s.vanSevereAllergy==='yes'||sncBSevereAllergyMention(episode.allergies))
    issues.push(sncBSevereAllergyDocumented(episode.allergies)?sncBAllergyNote:sncBAllergyMissing);
  else if(s.vanSevereAllergy!=='no')issues.push('Confirmar ausencia de alergia grave a vancomicina.');
  if(!product)issues.push('Seleccionar expresamente una presentación.');
  const amino=sncBAminoglycosideSignal(episode.meds);
  if(s.vanProduct==='78672'&&(s.vanNoAminoglycoside!==true||amino))
    issues.push('Vancomicina MIP retenida. Conciliar aminoglucósidos concomitantes (AEMPS 78672 §4.5).');
  if(product&&s.vanProduct!=='78672'&&amino&&s.vanAminoglycosideReviewed!==true)
    issues.push(sncBAminoglycosideWarning);
  if(!phase||!(mgKg>=phase[0]&&mgKg<=phase[1]))issues.push('Elegir ordinaria o carga y transcribir mg/kg dentro de su rango.');
  if(!diluent)issues.push('Seleccionar el diluyente de uso inmediato.');
  if(s.vanConfirmed!==true)issues.push('Confirmar preparación, vigilancia y lavado de la vía IV antes y después frente a betalactámicos.');
  if(issues.length||!product||!diluent)return {issues};

  // Quantities are positive. Exact half steps round upward, with a conservative cap.
  // Integer thousandths avoid binary floating-point ambiguity at the half step.
  const units=Math.round(weight*1000)*Math.round(mgKg*1000);
  const rounded=Math.floor((units+125_000_000)/250_000_000)*250;
  const dose=Math.min(2000,rounded);
  const volume=Math.ceil(dose/5), time=Math.max(60,Math.ceil(dose/10));
  const followUp=clcr<50
    ? 'Referencia de seguimiento: intervalo orientativo cada 24 h, sujeto a TDM y ajuste por especialista.'
    : 'Referencia de ficha §4.2, sin pauta de mantenimiento: 15–20 mg/kg cada 8–12 h, máximo 2 g por dosis. Individualizar según situación renal y niveles. Con función renal normal confirmada, controlar niveles el día 2 antes de la siguiente dosis. Referencia de valle 10–20 mg/L y 15–20 mg/L si CMI ≥1 mg/L.';
  const line:TreatmentLine={
    id:'guide-snc-b-first-dose',name:'Vancomicina '+product.name,dose:dose+' mg',route:'IV',
    timing:'Primera dosis manual única en simulación. Sin mantenimiento programado.',
    administration:'Uso inmediato. '+diluent+' · volumen final mínimo '+volume+' mL · concentración ≤5 mg/mL. Perfusión de al menos '+time+' min y no superar 10 mg/min. Lavar la vía con SF 0,9% antes y después frente a betalactámicos.',
    condition:sncBOffLabel+' · '+(s.vanPhase==='loading'?'Carga en paciente grave':'Inicial ordinaria')+
      ' · TBW '+weight+' kg × '+mgKg+' mg/kg · redondeo a 250 mg'+(rounded>dose?' · aplicado tope conservador de 2.000 mg':'')+
      ' · ClCr '+clcr+' mL/min. '+followUp+(amino?' '+sncBAminoglycosideWarning+' Conciliación y vigilancia confirmadas en simulación.':''),
    sources:[product.source,'cns-infection'],
  };
  return {issues,line};
}
