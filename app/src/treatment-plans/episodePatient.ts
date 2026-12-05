import {structureText} from '../clinical-note/textStructuring';

export type EpisodePatientSource = {
  age:string;ageUnit:'years'|'months';therapyWeight:string;allergies:string;meds:string;workspaceText:string;
  integration?:{excludedPaste?:string;docs:{id:string;scope:string}[]};
};
const normalized=(s:string)=>s.trim().replace(/\s+/gu,' ').toLocaleLowerCase();
const number=(s:string)=>/^\d+(?:[.,]\d+)?$/u.test(s.trim()) ? Number(s.replace(',','.')) : NaN;
/** Only explicit current-patient labels/introductions. No diagnostic or therapeutic inference. */
export function episodePatient(d:EpisodePatientSource){
  const conflicts:string[]=[];
  const usableText=d.integration?.excludedPaste===d.workspaceText||d.integration?.docs.find(doc=>doc.id==='paste')?.scope==='prior'?'':d.workspaceText;
  const lines=usableText.split(/\r?\n/u);
  const ages:string[]=[],weights:string[]=[];
  for(const line of lines){
    if(!/^\s*(?:edad\s*:|peso(?: real)?\s*:|paciente\b|varón\b|mujer\b|hombre\b)/iu.test(line))continue;
    if(/\b(?:madre|padre|hij[oa]|familiar|previo|anterior|ideal|ajustado|hace|no|sin peso|desconocido|estimado)\b/iu.test(line))continue;
    for(const m of line.matchAll(/(?:edad\s*:\s*|(?:paciente|varón|mujer|hombre)\s+(?:de\s+)?)(\d+(?:[.,]\d+)?)\s*(años|meses)\b/giu))ages.push(String(number(m[1]??'')/(m[2]?.toLowerCase()==='meses'?12:1)));
    for(const m of line.matchAll(/(?:peso(?: real)?\s*:\s*|\b)(\d+(?:[.,]\d+)?)\s*kg\b/giu))weights.push(String(number(m[1]??'')));
  }
  const sections=structureText(usableText);
  const fromText=(field:'allergies'|'meds')=>sections.filter(s=>s.field===field).map(s=>s.body.trim()).filter(Boolean).join('\n');
  const fallback=(kind:'allergies'|'meds')=>lines.filter(l=>kind==='allergies'?/^\s*Sin alergias(?: medicamentosas)? conocidas\.?\s*$/iu.test(l):/^\s*(?:Sin medicación habitual|No toma medicación habitual)\.?\s*$/iu.test(l)).join('\n');
  function resolve(label:string,values:string[]){const unique=[...new Set(values.filter(Boolean).map(normalized))];if(unique.length>1){conflicts.push(`${label}: datos diferentes en la nota y/o sus campos. Corrige la fuente antes de validar.`);return '';}return values.find(Boolean)?.trim()??'';}
  const structuredNumber=(label:string,text:string,divisor=1)=>{
    if(!text.trim())return '';
    const n=number(text)/divisor;
    if(!Number.isFinite(n)||n<=0){conflicts.push(`${label}: valor no válido en el campo de la nota.`);return '';}
    return String(n);
  };
  const age=resolve('Edad',[structuredNumber('Edad',d.age,d.ageUnit==='months'?12:1),...ages]);
  const weight=resolve('Peso',[structuredNumber('Peso',d.therapyWeight),...weights]);
  const allergies=resolve('Alergias',[d.allergies,fromText('allergies')||fallback('allergies')]);
  const meds=resolve('Medicación',[d.meds,fromText('meds')||fallback('meds')]);
  return {caseText:usableText,age,weight,allergies,meds,conflicts,allergyNone:/^(?:sin alergias(?: medicamentosas)?(?: conocidas)?|ninguna(?: conocida)?|no (?:refiere|conoce) alergias)\.?$/iu.test(allergies),
    adult:!!age&&Number.isFinite(Number(age))&&Number(age)>=18&&Number(age)<=120,
    provenance:{age:d.age?'Campo de la nota':'Texto original · edad explícita',weight:d.therapyWeight?'Campo de la nota':'Texto original · peso explícito',allergies:d.allergies?'Campo de la nota':'Texto original · alergias',meds:d.meds?'Campo de la nota':'Texto original · medicación'}};
}

export type EpisodePlanSlot={context:Record<string,string|boolean>;version:number;review:{snapshot:string;version:number}|null};
export type EpisodePlanReview={condition:string;title:string;text:string;revision:number;stale:boolean};
