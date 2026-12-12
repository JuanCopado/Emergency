/**
 * C47 acta de Juan, decisión F (plan independiente): el selector dice «sin alergia» pero el texto del caso documenta una.
 *  - Alérgeno identificable y mapeable a líneas del plan (mismo motor que la historia: nombre, clase cerrada y reactividades
 *    ya declaradas): se retienen SOLO los tratamientos afectados.
 *  - Alérgeno genérico, ambiguo o no mapeable: se retienen TODOS los tratamientos.
 * Solo lectura: no decide dosis, no promueve estado clínico ni levanta retenciones. El desbloqueo exige las tres condiciones
 * del acta (ver `allergyReleased`).
 */
import {episodePlanFacts} from './episodePlanFacts';
import {emptyState} from '../clinical-note/integration/engine';
import {isStrictGeneralAllergyNegation} from '../clinical-note/allergyStatus';
import {classesOf} from '../clinical-note/integration/drugClasses';
import {reviewNoteMedication} from '../clinical-note/medicationReview';

export type AllergyHold={scope:'none'|'affected'|'all';affected:string[];allergies:string[];reason:string};
type PlanLine={id:string;name:string;dose:string;route:string;timing:string};

const GENERIC=/^(?:(?:a|al|a la|a los|a las|de|del)\s+)?(?:(?:los|las|el|la|varios?|varias?|m[uú]ltiples?|algunos?|algunas?)\s+)*(?:medicament\w*|medicaci\w*|f[aá]rmac\w*|antibi[oó]tic\w*|drog\w*|alergia|alergias|desconocid\w*|sin especificar|no especificad\w*|\W)*$/iu;

/** The allergen part of a written allergy literal («Alergia a penicilina (exantema)» → «penicilina (exantema)»). */
const allergenOf=(literal:string)=>literal.replace(/^\s*(?:al[eé]rgi\w*|allerg\w*)(?:\s+medicament\w*)?\s*[:=-]?\s*/iu,'').trim();

export function caseAllergyHold(caseText:string,lines:PlanLine[]):AllergyHold {
  const blank={episodeId:'plan-case',sourceRevision:1,workspaceText:caseText,integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
  const allergies=episodePlanFacts(blank).allergies.split('\n').map(text=>text.trim()).filter(text=>text&&!isStrictGeneralAllergyNegation(text));
  if(!allergies.length)return {scope:'none',affected:[],allergies:[],reason:''};
  const affected=new Set<string>();
  let all=false;
  for(const literal of allergies){
    if(GENERIC.test(allergenOf(literal))){all=true;continue;}
    const hit=lines.filter(line=>reviewNoteMedication({allergies:literal,meds:'',plan:'se pauta '+line.name.split('·')[0]?.trim()+' '+line.dose+' '+line.route+' '+line.timing})
      .some(finding=>finding.severity==='alert'&&finding.code==='allergy_vs_med'));
    // Mapeable = afecta a alguna línea, o es un nombre/clase de la tabla cerrada (penicilinas): entonces las demás líneas no se tocan.
    // Identificable pero fuera de la tabla y sin línea afectada (látex, sulfamidas…): no se puede demostrar que no afecte.
    const named=allergenOf(literal).replace(/\([^)]*\)/gu,'').replace(/[.;,\s]+$/u,'').trim();
    if(!hit.length&&!classesOf(named).length)all=true;
    hit.forEach(line=>affected.add(line.id));
  }
  if(all)return {scope:'all',affected:lines.map(line=>line.id),allergies,reason:'Alergia escrita en el caso ('+allergies.join(' · ')+') frente a «sin alergia» en el selector: alérgeno genérico, ambiguo o no mapeable; se retienen todos los tratamientos.'};
  return {scope:'affected',affected:[...affected],allergies,reason:'Alergia escrita en el caso ('+allergies.join(' · ')+') frente a «sin alergia» en el selector: se retienen los tratamientos afectados.'};
}

/**
 * Revalidación (acta F, tres condiciones, todas obligatorias): (1) conciliación explícita de la fuente o selector
 * concordante con el texto; (2) confirmación médica auditada de ausencia de alergia al principio activo/clase antes de
 * desbloquear los afectados; (3) reevaluación con invalidación de aprobaciones previas ante cualquier cambio (huella).
 */
export type AllergyRevalidation={sourceReconciled:boolean;medicalConfirmation:{by:string;at:string;fingerprint:string}|null;fingerprint:string};
export const allergyFingerprint=(caseText:string,selector:string,affected:string[])=>
  [selector,[...affected].sort().join(','),caseText.trim().toLowerCase()].join('|');
export function allergyReleased(hold:AllergyHold,state:AllergyRevalidation|undefined,caseText:string,selector:string):boolean {
  if(hold.scope==='none')return true;
  if(!state||!state.sourceReconciled||!state.medicalConfirmation)return false;
  const current=allergyFingerprint(caseText,selector,hold.affected);
  return state.fingerprint===current&&state.medicalConfirmation.fingerprint===current&&Boolean(state.medicalConfirmation.by&&state.medicalConfirmation.at);
}
