/** Runtime remains disabled. Every extracted input is review-only, including selectors. */
import {emptyState,findDemographics,integrate,makeDoc,upsertDoc,type Item} from '../clinical-note/integration/engine';
export const calculationFields=['age','sex','weight','sbp','dbp','spo2','glucose','glucoseUnit','crcl','egfr','onsetMinutes','nihss','respRate','gcs','gasPh','gasCo2','gasCo2Unit'] as const;
export type CalculationHold=typeof calculationFields[number]|'unmapped';
const aliases:Record<string,readonly CalculationHold[]>={bp:['sbp','dbp'],glu:['glucose','glucoseUnit'],clcr:['crcl'],creat:['crcl','egfr'],rr:['respRate'],ph:['gasPh'],pco2:['gasCo2','gasCo2Unit']};
export function calculationHolds(keys:Iterable<string>):CalculationHold[]{
  return [...new Set([...keys].flatMap(key=>(Object.hasOwn(aliases,key)?aliases[key]:undefined)??(calculationFields.includes(key as typeof calculationFields[number])?[key as CalculationHold]:['unmapped' as const])))];
}
/** Use the canonical extractors, independently of paste/text mode or candidate suppression by existing fields. */
export function extractedCalculationKeys(item:Item):string[]{
  const effective=item.edited?integrate(upsertDoc(emptyState(),makeDoc({id:'calculation-hold',name:'calculation-hold',kind:'paste',text:item.text}))).items:[];
  const demographic=[findDemographics(item.text),findDemographics(item.raw),item.demographics];
  return [...item.facts.map(f=>f.key),...effective.flatMap(i=>i.facts.map(f=>f.key)),
    ...(demographic.some(d=>d?.age)?['age']:[]),...(demographic.some(d=>d?.sex)?['sex']:[])];
}
export function holdCalculationInputs<T extends Record<string,string|boolean>>(context:T,holds:readonly string[]):T{
  const safe:Record<string,string|boolean>={...context};
  if(holds.includes('unmapped')){
    for(const key of Object.keys(safe))if(key!=='caseText')safe[key]=typeof safe[key]==='boolean'?false:'';
    return safe as T;
  }
  for(const key of holds)safe[key]='';
  if(holds.includes('weight'))safe.resuscitationWeight='';
  if(holds.includes('age')){safe.age='';safe.scope='';safe.weight='';safe.resuscitationWeight='';}
  if(holds.includes('sbp'))safe.nitrateHemodynamics='';
  return safe as T;
}
export function calculationHoldLabel(key:string):string{
  return ({sex:'Sexo',respRate:'Frecuencia respiratoria',gcs:'GCS',gasPh:'pH',gasCo2:'CO₂',gasCo2Unit:'Unidad de CO₂',unmapped:'Dato extraído sin política de cálculo'} as Record<string,string>)[key]??key;
}
