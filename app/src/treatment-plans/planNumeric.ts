import {ageFromMonths} from './convertedAge';
import { clinicalNumber, numericText, type ClinicalDecimal } from '../lib/clinicalNumber';
import { parseDecimal } from '../lib/format';

export type PlanContextValue=string|boolean|Record<string,ClinicalDecimal>;
export type PlanNumericContext={numericEntries:Record<string,ClinicalDecimal>};
const units:Record<string,string>={weight:'kg',resuscitationWeight:'kg',age:'years',crcl:'mL/min',egfr:'mL/min/1.73 m²',sbp:'mmHg',dbp:'mmHg',spo2:'%',pef:'%',priorDose:'mg',furoDose:'mg',loopFactor:'',atropineGiven:'mg',onsetMinutes:'min',evtHours:'h',priorIVTHours:'h',previousIM:'mg',elapsedIM:'min',nihss:'',gasPh:'',respRate:'breaths/min',gcs:''};
export function planNumericUnit(context:Record<string,PlanContextValue>,field:string):string {
  if(field==='glucose')return context.glucoseUnit==='mmol'||context.glucoseUnit==='mmol/L'?'mmol/L':context.glucoseUnit==='mgdl'||context.glucoseUnit==='mg/dL'?'mg/dL':'';
  if(field==='postGlucose')return context.postGlucoseUnit==='mmol'||context.postGlucoseUnit==='mmol/L'?'mmol/L':context.postGlucoseUnit==='mgdl'||context.postGlucoseUnit==='mg/dL'?'mg/dL':'';
  if(field==='gasCo2')return context.gasCo2Unit==='mmhg'?'mmHg':context.gasCo2Unit==='kpa'?'kPa':'';
  return units[field]??'';
}
/** A copied/restored context must revalidate both the canonical quantity and its
 * current field unit. An unrelated literal never inherits a previous choice. */
export function readPlanNumber(context:Record<string,PlanContextValue>,field:string,min=0,max=10000):number|null {
  const raw=context[field];
  if(typeof raw!=='string')return null;
  const entries=context.numericEntries;
  if(field==='age'&&entries&&typeof entries==='object'&&!Array.isArray(entries)&&entries.ageMonths){const years=ageFromMonths(entries.ageMonths,raw);return years!==null&&years>=min&&years<=max?years:null;}
  const saved=entries&&typeof entries==='object'&&!Array.isArray(entries)?entries[field]:undefined;
  const unit=planNumericUnit(context,field);
  if(['glucose','postGlucose','gasCo2'].includes(field)&&!unit)return null;
  const low=field==='weight'||field==='resuscitationWeight'?Math.max(1,min):min;
  const high=field==='weight'||field==='resuscitationWeight'?Math.min(180,max):max;
  const value=saved&&numericText(saved)===raw?clinicalNumber(saved,{unit,minimum:String(low),maximum:String(high)}):/^\d+(?:\.\d+)?$/.test(raw)?parseDecimal(raw):null;
  return value!==null&&value>=low&&value<=high?value:null;
}
