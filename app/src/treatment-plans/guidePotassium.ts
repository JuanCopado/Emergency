import {numericField,numericText,type ClinicalDecimal} from '../lib/clinicalNumber';
import {parseDecimal} from '../lib/format';
import {checkPotassium} from '../clinical-guides/potassiumCheck';

export type Sample = {numericEntries?:Record<string,ClinicalDecimal>;value:string;unit:string;lower:string;upper:string;origin?:string;date?:string;time?:string};

// Compare explicit literals only. No inferred values or treatment selection.
export function compareSample(history:{text:string;document:string}[],sample:Sample){
  const found=[];
  for(const {text,document} of history){
    const pattern=/(?:^|[^\p{L}\d])((?:potasio|potássio|potassium|k(?:[\p{Zs}\t]*[+⁺＋])?)(?:\s+(?:sérico|plasmático|actual|atual|current|de|es|hoy|serum)){0,3}\s*[:=]?\s*([0-9]+(?:[.,][0-9]+)?)\s*(mmol\s*\/\s*l|meq\s*\/\s*l)?)(?![\p{L}\d])/giu;
    for(const m of text.matchAll(pattern)){
      const value=parseDecimal(m[2]!);
      const unit=m[3]?.replace(/\s/g,'').toLowerCase();
      const discrepancy=!unit||unit!==sample.unit.toLowerCase()||value===null||value!==numericField(sample,'value',{unit:sample.unit,minimum:'0',exclusiveMinimum:true});
      found.push({document,literal:m[1]!.trim(),discrepancy});
    }
  }
  return found;
}

export const sampleOrigins=[['lab','Informe de laboratorio'],['point','Análisis a pie de cama'],['history','Historia del episodio']] as const;

function validSampleDate(date:string){
  if(!/^\d{4}-\d{2}-\d{2}$/u.test(date)||date.startsWith('0000'))return false;
  const day=new Date(date+'T00:00:00Z');
  return Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)===date;
}

export function sampleSource(sample:Sample){
  const origin=sampleOrigins.find(([id])=>id===sample.origin)?.[1]??'Origen no documentado';
  return origin+' · '+(sample.date||'Fecha no documentada')+' · '+(sample.time||'Hora no documentada');
}

// A manual cross-check in the simulation, not an extractor or a branch selector.
// Existing checklist-only reviews continue to require explicit sample verification.
export function checkGuideSample(branch:string, sample:Sample) {
  const {value,unit,lower,upper}=sample;
  if(!value&&!unit&&!lower&&!upper&&!sample.origin&&!sample.date&&!sample.time)return {receipt:'',reason:''};
  const quantity=(field:'value'|'lower'|'upper')=>{const entry=sample.numericEntries?.[field];return entry?.unit===unit&&numericText(entry)===sample[field]?entry:sample[field];};
  const result=checkPotassium({population:'adult',value:quantity('value'),lower:quantity('lower'),upper:quantity('upper'),doubtful:false,
    unit:unit==='mmol/L'||unit==='mEq/L'?unit:'other'});
  const reject=(reason:string)=>({receipt:'',reason});
  if(sample.origin&&!sampleOrigins.some(([id])=>id===sample.origin)||
    sample.date&&!validSampleDate(sample.date)||
    sample.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(sample.time))
    return reject('Revisar el origen, la fecha y la hora de la muestra de potasio.');
  if(result.kind==='invalid')return reject('Revisar el valor, la unidad y el intervalo de potasio.');
  if(result.kind==='needs_interval')return reject('Falta el intervalo del laboratorio para cotejar la rama.');
  if(result.kind!=='hypo'&&result.kind!=='hyper')return reject('La muestra no respalda esta rama de potasio.');
  if(result.intervalConflict||result.intervalInvalid||
     (result.kind==='hypo'&&result.severity==='below_interval'))
    return reject('Conciliar la muestra con el intervalo del laboratorio.');
  const compatible=result.kind==='hyper'
    ? branch==='hyper-ecg'||(branch==='hyper-severe'&&result.ukkaSevere)
    : branch==='hypo-iv'||(branch==='hypo-oral'&&!result.immediate);
  if(!compatible)return reject('La rama elegida no concuerda con el potasio. Revisar sin selección automática.');
  const interval=lower&&upper?' · Intervalo '+lower.trim()+'–'+upper.trim():'';
  const label=sample.origin&&sample.date&&sample.time?'Potasio · transcripción manual revisada':'Potasio · transcripción de trazabilidad incompleta';
  return {receipt:label+' · '+value.trim()+' '+unit+interval+' · '+sampleSource(sample),reason:''};
}
