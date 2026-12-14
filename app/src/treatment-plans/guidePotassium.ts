import {checkPotassium} from '../clinical-guides/potassiumCheck';

export type Sample = {value:string;unit:string;lower:string;upper:string};

// A manual cross-check in the simulation, not an extractor or a branch selector.
// Existing checklist-only reviews continue to require explicit sample verification.
export function checkGuideSample(branch:string, sample:Sample) {
  const {value,unit,lower,upper}=sample;
  if(!value&&!unit&&!lower&&!upper)return {receipt:'',reason:''};
  const result=checkPotassium({population:'adult',value,lower,upper,doubtful:false,
    unit:unit==='mmol/L'||unit==='mEq/L'?unit:'other'});
  const reject=(reason:string)=>({receipt:'',reason});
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
  return {receipt:'Potasio actual · transcripción manual revisada · '+value.trim()+' '+unit+interval,reason:''};
}
