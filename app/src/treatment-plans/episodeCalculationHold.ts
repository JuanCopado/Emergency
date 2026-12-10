/** C44 runtime remains disabled: extracted numerical evidence is review-only, even after reconciliation. */
export const numericFields=['age','weight','sbp','dbp','spo2','glucose','glucoseUnit','crcl','egfr','onsetMinutes','nihss'] as const;
export type NumericField=typeof numericFields[number];
export function calculationHolds(keys:Iterable<string>):NumericField[]{
  const aliases:Record<string,readonly NumericField[]>={bp:['sbp','dbp'],glu:['glucose','glucoseUnit'],clcr:['crcl'],creat:['crcl','egfr']};
  return [...new Set([...keys].flatMap(key=>aliases[key]??(numericFields.includes(key as NumericField)?[key as NumericField]:[])))];
}
export function holdCalculationInputs<T extends Record<string,string|boolean>>(context:T,holds:readonly string[]):T{
  const safe:Record<string,string|boolean>={...context};
  for(const key of holds)safe[key]='';
  if(holds.includes('weight'))safe.resuscitationWeight='';
  if(holds.includes('age')){safe.age='';safe.scope='';safe.weight='';safe.resuscitationWeight='';}
  if(holds.includes('sbp'))safe.nitrateHemodynamics='';
  return safe as T;
}
