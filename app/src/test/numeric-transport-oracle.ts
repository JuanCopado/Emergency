/** Independent wire oracle for legacy clinical value assertions. No product parser. */
export function wireValues<T>(value:T):T {
  if(Array.isArray(value))return value.map(v=>wireValues(v)) as T;
  if(value&&typeof value==='object'){
    const row=value as Record<string,unknown>;
    if(row.schema==='clinical-decimal/v1'){
      if(Object.keys(row).sort().join(',')!=='fraction,origin,schema,unit,whole'||typeof row.unit!=='string'||typeof row.whole!=='string'||typeof row.fraction!=='string'||!/^(-?(?:0|[1-9][0-9]*))$/.test(row.whole)||!/^([0-9]*[1-9])?$/.test(row.fraction))throw Error('Invalid numeric wire structure');
      const origin=row.origin as Record<string,unknown>;
      const raw= row.whole+(row.fraction?'.'+row.fraction:'');
      if(!origin||!['validated_text','explicit_choice','decimal_control'].includes(String(origin.kind)))throw Error('Missing numeric provenance');
      if(origin.kind!=='decimal_control'){
        if(typeof origin.raw!=='string'||! /^-?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(origin.raw))throw Error('Invalid source token');
        const ambiguous=/^[1-9][0-9]{0,2}\.[0-9]{3}$/.test(origin.raw);
        if(origin.kind==='validated_text'&&ambiguous)throw Error('Unresolved source ambiguity');
        const expected=origin.kind==='explicit_choice'&&origin.interpretation==='integer'?origin.raw.replace('.',''):origin.raw;
        if(origin.kind==='explicit_choice'&&(!ambiguous||!['decimal','integer'].includes(String(origin.interpretation))))throw Error('Invalid explicit resolution');
        if(Number(expected)!==Number(raw))throw Error('Source does not correspond to effective quantity');
      }
      const n=Number(raw);if(!Number.isFinite(n))throw Error('Nonfinite wire quantity');return n as T;
    }
    return Object.fromEntries(Object.entries(row).map(([key,v])=>[key,wireValues(v)])) as T;
  }
  return value;
}
