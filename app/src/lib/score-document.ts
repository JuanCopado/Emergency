import {AMBIGUOUS_DECIMAL,clinicalNumber,numericText,structuredDecimal,decimalBoundary,type ClinicalDecimal} from './clinicalNumber';
export type Field = { key:string; label:string; type:'number'|'choice'; unit?:string; minimum?:number|null; maximum?:number|null; integer?:boolean; optional:boolean; options?:{value:string|number|boolean;label:string;aliases?:string[]}[] };
export type Candidate = { value:string; source:string; numeric?:ClinicalDecimal; unresolved?:'ambiguous'|'invalid' };
export type Sample = { label:string; lines:string[]; blockNumber:number; pageNumber?:number };
const canonicalMicro = (s:string) => s.replaceAll('μ','µ');
const fold = (s:string) => canonicalMicro(s).trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ');
const aliases:Record<string,string[]> = {
  bun_mg_dL:['BUN'], heart_rate_bpm:['FC'], pulse_bpm:['FC'], respiratory_rate:['FR'],
  systolic_bp_mmHg:['PAS'], diastolic_bp_mmHg:['PAD'], bilirubin_mg_dL:['Bilirrubina total'],
};

export function candidates(fields:Field[], lines:string[]) {
  const found:Record<string,Candidate[]> = {};
  for (const field of fields) {
    for (const source of lines) {
      const line = fold(source);
      const name = [field.label,...(aliases[field.key] ?? [])].map(fold).find(label =>
        line.startsWith(label) && /^[\s:=]/.test(line.slice(label.length)));
      if (!name) continue;
      const raw = line.slice(name.length).replace(/^\s*[:=]?\s*/, '');
      let value:string;
      let numeric:ClinicalDecimal|undefined;
      let unresolved:Candidate['unresolved'];
      if (field.type === 'choice') {
        const option = field.options?.find(o => [o.label, ...(o.aliases ?? [])].some(label => fold(label) === raw));
        if (!option) continue;
        value = JSON.stringify(option.value);
      } else {
        const unit=field.unit??'',suffix=fold(unit);
        const rawNumber=(suffix?raw.slice(0,-suffix.length):raw).trimEnd();
        if (!canonicalMicro(source).trimEnd().endsWith(canonicalMicro(unit)) || suffix&&!raw.endsWith(suffix)) {
          // Keep rejected observations visible; a valid sibling never replaces them.
          (found[field.key]??=[]).push({value:source,source,unresolved:'invalid'});continue;
        }
        const n=clinicalNumber(rawNumber,{unit,integer:field.integer,...(field.minimum!=null?{minimum:decimalBoundary(field.minimum)}:{}),...(field.maximum!=null?{maximum:decimalBoundary(field.maximum)}:{})});
        if(n===null){value=rawNumber;unresolved=AMBIGUOUS_DECIMAL.test(rawNumber)?'ambiguous':'invalid';}
        else {numeric=structuredDecimal(rawNumber,unit,{kind:'validated_text',raw:rawNumber})??undefined;value=numeric?numericText(numeric):rawNumber;}
      }
      (found[field.key] ??= []).push({value,source,...(numeric?{numeric}:{}),...(unresolved?{unresolved}:{})});
    }
  }
  return found;
}

export function samples(text:string, page:string):Sample[] {
  const sections = text.replace(/\r/g,'').split(/\n\s*\n|\n(?=(?:muestra|sample|amostra|fecha|hora)\s*[:=])/i);
  return sections.map(section=>section.trim().split('\n').map(line=>line.trim())).filter(lines=>lines.some(Boolean))
    .map((lines,i)=>({label:`${page} · bloque ${i+1} · ${lines[0]!.slice(0,90)}`,lines,blockNumber:i+1}));
}

