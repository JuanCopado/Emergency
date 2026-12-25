import { AMBIGUOUS_DECIMAL, clinicalNumber, numericText, structuredDecimal, type ClinicalDecimal, type NumericContract } from '../lib/clinicalNumber';
import { separateMeasurementsInPlace } from '../lib/closedMeasurements';
import { parseDecimal } from '../lib/format';
import type { ReconObservation } from './factReconciliation';

export type NumericChoices=Record<string,ClinicalDecimal>;
export type NumericCell={key:string;raw:string;contract:NumericContract};
/** Called only after the extractor has checked the complete token boundaries.
 * This is lexical provenance, never authentication of a source document. */
export function unambiguousQuantity(raw:string,unit:string):ClinicalDecimal|null {
  return parseDecimal(raw)===null?null:structuredDecimal(raw,unit,{kind:'validated_text',raw});
}
/** Exact binding to the immutable observation, not a client "validated" flag. */
export const observationIdentity=(observation:ReconObservation)=>JSON.stringify([
  observation.field,observation.value,observation.unit,observation.literal,observation.written,
  observation.sourceId,observation.docId,observation.offset,observation.order,observation.role,
]);
export function numericCells(observation:ReconObservation):NumericCell[] {
  // Only the tail of a longer number was beside the unit: there is no whole figure to offer a reading of.
  if(observation.numericDetached||observation.weightUnread)return [];
  if(!observation.numericInvalid)return [];
  const root=observationIdentity(observation);
  const writtenAt=observation.literal.indexOf(observation.written);
  const at=writtenAt>=0?writtenAt:observation.literal.indexOf(observation.value.split(/[ /]/)[0]??'');
  if(at<0)return [];
  const wholeOnly=observation.field==='weight'||observation.field==='age';
  const before=(wholeOnly?separateMeasurementsInPlace(observation.literal):observation.literal).slice(0,at),after=observation.literal.slice(at+(writtenAt>=0?observation.written.length:observation.value.split(/[ /]/)[0]!.length));
  if((/[+\u2212\uff0b\uff0d-]\s*$/.test(before)&&!/[0-9][-–]\s*$/.test(before))
      // The tail of «72, 5.125 kg» is not a number to interpret.
      ||wholeOnly&&/[0-9]\s*[.,'\u2019\u2018`\u00b7]\s*$/.test(before)
      ||/[0-9][ \t\u00a0\u202f]+$/.test(before)||/^(?:[.,/]\s*[0-9]|e[+-]?[0-9])/i.test(after))return [];
  if(observation.field==='bp') {
    const pieces=observation.value.split('/');
    if(pieces.length!==2||!pieces.some(raw=>AMBIGUOUS_DECIMAL.test(raw)))return [];
    if(pieces.some(raw=>!AMBIGUOUS_DECIMAL.test(raw)&&parseDecimal(raw)===null))return [];
    return pieces.map((raw,index)=>({key:root+':'+index,raw,contract:{unit:'mmHg',integer:true}}));
  }
  const matched=/^([^\s]+)(?:\s+(mg\/dl|mmol\/l|umol\/l))?$/i.exec(observation.value);
  if(!matched?.[1]||!AMBIGUOUS_DECIMAL.test(matched[1]))return [];
  const units:Record<string,string>={weight:'kg',age:'years',crcl:'mL/min',onsetMinutes:'min'};
  const writtenUnit=matched[2]?.toLowerCase();
  const unit=writtenUnit==='mg/dl'?'mg/dL':writtenUnit==='mmol/l'?'mmol/L':writtenUnit==='umol/l'?'µmol/L':units[observation.field];
  if(!unit)return [];
  return [{key:root,raw:matched[1],contract:{unit,...(observation.field==='weight'?{minimum:'1',maximum:'180'}:{})}}];
}
export function validNumericChoices(observations:ReconObservation[],choices:NumericChoices):NumericChoices {
  return Object.fromEntries(observations.flatMap(observation=>numericCells(observation).flatMap(cell=>{
    const selected=choices[cell.key];
    return AMBIGUOUS_DECIMAL.test(cell.raw)&&selected?.origin?.kind==='explicit_choice'&&selected.origin.raw===cell.raw
      &&clinicalNumber(selected,cell.contract)!==null?[[cell.key,selected]]:[];
  })));
}
/** Resolution never changes a quote. This returns a derived observation and
 * keeps the original normalized token alongside the chosen structured value. */
export function resolveNumericObservation(observation:ReconObservation,choices:NumericChoices):ReconObservation {
  const cells=numericCells(observation);
  if(!cells.length)return observation;
  const values:string[]=[];
  const quantities:ClinicalDecimal[]=[];
  const accepted:NumericChoices={};
  for(const cell of cells){
    const selected=choices[cell.key];
    if(AMBIGUOUS_DECIMAL.test(cell.raw)){
      if(!selected||selected.origin.kind!=='explicit_choice'||selected.origin.raw!==cell.raw
          ||clinicalNumber(selected,cell.contract)===null)return observation;
      values.push(numericText(selected));accepted[cell.key]=selected;
      quantities.push(selected);
    }else{
      const number=parseDecimal(cell.raw);
      if(number===null||(cell.contract.integer&&!Number.isInteger(number)))return observation;
      values.push(String(number));
      const quantity=unambiguousQuantity(cell.raw,cell.contract.unit);if(!quantity)return observation;
      quantities.push(quantity);
    }
  }
  const suffix=observation.value.match(/\s+(mg\/dl|mmol\/l|umol\/l)$/i)?.[0]??'';
  const effective:ReconObservation={...observation,originalValue:observation.value,numericResolution:accepted,quantities,
    value:observation.field==='bp'?values.join('/'):values[0]+suffix};
  delete effective.numericInvalid;
  return effective;
}
