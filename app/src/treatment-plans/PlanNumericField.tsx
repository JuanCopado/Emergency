import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import { numericText, type ClinicalDecimal } from '../lib/clinicalNumber';
import { planNumericUnit, type PlanContextValue } from './planNumeric';

export default function PlanNumericField({context,field,label,scope,onChange}:{
  context:Record<string,PlanContextValue>;field:string;label:string;scope:string;
  onChange:(raw:string,entries:Record<string,ClinicalDecimal>)=>void;
}) {
  const raw=typeof context[field]==='string'?context[field] as string:'';
  const entries=context.numericEntries&&typeof context.numericEntries==='object'&&!Array.isArray(context.numericEntries)?context.numericEntries:{};
  const unit=planNumericUnit(context,field);
  const saved=entries[field];
  const value=saved&&numericText(saved)===raw?saved:raw;
  return <ClinicalNumericInput retainSourceTextOnUnitChange className="input" aria-label={label} scope={scope+':'+field}
    contract={{unit,...(field==='weight'||field==='resuscitationWeight'?{minimum:'1',maximum:'180'}:{})}}
    value={value} onChange={value=>{
      const next={...entries};
      if(typeof value==='object')next[field]=value;else delete next[field];
      onChange(numericText(value),next);
    }}/>;
}
