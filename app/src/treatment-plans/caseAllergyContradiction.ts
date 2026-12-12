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

/** `signature`: identity of the held lines (id, name, dose, route, timing) so that a change of the affected lines invalidates a confirmation. */
export type AllergyHold={scope:'none'|'affected'|'all';affected:string[];allergies:string[];reason:string;signature:string};
type PlanLine={id:string;name:string;dose:string;route:string;timing:string};

const GENERIC=/^(?:(?:a|al|a la|a los|a las|de|del)\s+)?(?:(?:los|las|el|la|varios?|varias?|m[uú]ltiples?|algunos?|algunas?)\s+)*(?:medicament\w*|medicaci\w*|f[aá]rmac\w*|antibi[oó]tic\w*|drog\w*|alergia|alergias|desconocid\w*|sin especificar|no especificad\w*|\W)*$/iu;

/** The allergen part of a written allergy literal («Alergia a penicilina (exantema)» → «penicilina (exantema)»). */
const allergenOf=(literal:string)=>literal.replace(/^\s*(?:al[eé]rgi\w*|allerg\w*)(?:\s+medicament\w*)?\s*[:=-]?\s*/iu,'').trim();

export function caseAllergyHold(caseText:string,lines:PlanLine[]):AllergyHold {
  const blank={episodeId:'plan-case',sourceRevision:1,workspaceText:caseText,integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
  const allergies=episodePlanFacts(blank).allergies.split('\n').map(text=>text.trim()).filter(text=>text&&!isStrictGeneralAllergyNegation(text));
  const signatureOf=(held:PlanLine[])=>held.map(line=>[line.id,line.name,line.dose,line.route,line.timing].join('~')).sort().join('||');
  if(!allergies.length)return {scope:'none',affected:[],allergies:[],reason:'',signature:''};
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
  if(all)return {scope:'all',affected:lines.map(line=>line.id),allergies,signature:signatureOf(lines),reason:'Alergia escrita en el caso ('+allergies.join(' · ')+') frente a «sin alergia» en el selector: alérgeno genérico, ambiguo o no mapeable; se retienen todos los tratamientos.'};
  return {scope:'affected',affected:[...affected],allergies,signature:signatureOf(lines.filter(line=>affected.has(line.id))),reason:'Alergia escrita en el caso ('+allergies.join(' · ')+') frente a «sin alergia» en el selector: se retienen los tratamientos afectados.'};
}

/**
 * Revalidación (acta F, tres condiciones, todas obligatorias): (1) conciliación explícita de la fuente o selector
 * concordante con el texto; (2) confirmación médica auditada de ausencia de alergia al principio activo/clase antes de
 * desbloquear los afectados; (3) reevaluación con invalidación de aprobaciones previas ante cualquier cambio (huella).
 */
export type AllergyContext=Record<string,string|boolean|undefined>;
export type AllergyAuditEntry={action:'confirmada'|'invalidada';at:string;by:string;agent:string;fp:string};
export type AllergyGate={hold:AllergyHold;latched:boolean;fp:string;released:boolean;targets:'all'|string[];reason:string};

const fnv=(text:string)=>{let hash=0x811c9dc5;for(let index=0;index<text.length;index++){hash^=text.charCodeAt(index);hash=Math.imul(hash,0x01000193)>>>0;}return hash.toString(16).padStart(8,'0');};
const str=(context:AllergyContext,key:string)=>{const value=context[key];return typeof value==='string'?value.trim():'';};
/** Huella de las evidencias: texto del caso, selector, alcance, líneas afectadas, alergias leídas y principio activo/clase confirmado. */
export const allergyEvidenceFp=(caseText:string,selector:string,hold:AllergyHold,agent:string)=>
  fnv([selector,hold.scope,[...hold.affected].sort().join(','),hold.signature,hold.allergies.join('|').toLowerCase(),caseText.trim().toLowerCase().replace(/\s+/gu,' '),agent.trim().toLowerCase()].join('¦'));
export const allergyAgentIsSpecific=(agent:string)=>Boolean(agent.trim())&&!GENERIC.test(agent.trim());

/**
 * Decisión F, retención y liberación. Una vez visto el conflicto texto-selector queda registrado (`allergyLatched`): editar o
 * revertir el texto, cambiar el selector o la revisión general (`reviewed`) NO liberan nada. Solo libera una confirmación con
 * (1) fuente conciliada, (2) principio activo/clase específico confirmado por un médico identificado y fechado y (3) huella
 * vigente de las evidencias y de las líneas afectadas; cualquier cambio posterior la invalida.
 */
export function allergyGate(context:AllergyContext,lines:PlanLine[]):AllergyGate {
  const caseText=str(context,'caseText'),selector=str(context,'allergy');
  const hold=caseAllergyHold(caseText,lines);
  const latched=context.allergyLatched==='yes'||hold.scope!=='none';
  const agent=str(context,'allergyConfirmAgent');
  const fp=allergyEvidenceFp(caseText,selector,hold,agent);
  const confirmed=context.allergyReconciled==='yes'&&Boolean(str(context,'allergyConfirmBy')&&str(context,'allergyConfirmAt'))&&allergyAgentIsSpecific(agent)&&str(context,'allergyConfirmFp')===fp;
  const targets:'all'|string[]=hold.scope==='affected'?hold.affected:'all';
  const reason=hold.scope!=='none'?hold.reason
    :'Hubo un conflicto de alergia texto-selector registrado; editar o revertir el texto no lo libera: se exige conciliar la fuente y confirmar el principio activo/clase.';
  return {hold,latched,fp,released:!latched||confirmed,targets,reason};
}

/** Cambios de contexto que el recorrido de la pantalla debe aplicar: registrar el conflicto o invalidar una confirmación obsoleta. */
export function allergyStatePatch(context:AllergyContext,lines:PlanLine[],now:string):Record<string,string>|null {
  const gate=allergyGate(context,lines);
  const patch:Record<string,string>={};
  if(gate.hold.scope!=='none'&&context.allergyLatched!=='yes')patch.allergyLatched='yes';
  const stored=str(context,'allergyConfirmFp');
  if(stored&&stored!==gate.fp){
    Object.assign(patch,{allergyReconciled:'',allergyConfirmAgent:'',allergyConfirmBy:'',allergyConfirmAt:'',allergyConfirmFp:'',
      allergyAudit:appendAudit(context,{action:'invalidada',at:now,by:str(context,'allergyConfirmBy'),agent:str(context,'allergyConfirmAgent'),fp:stored})});
  }
  return Object.keys(patch).length?patch:null;
}

/** Registro de la confirmación médica específica (null si falta alguna condición). */
export function allergyConfirmationPatch(context:AllergyContext,lines:PlanLine[],input:{reconciled:boolean;agent:string;by:string;now:string}):Record<string,string>|null {
  if(!input.reconciled||!input.by.trim()||!allergyAgentIsSpecific(input.agent))return null;
  const next={...context,allergyConfirmAgent:input.agent.trim()};
  const gate=allergyGate(next,lines);
  if(!gate.latched)return null;
  return {allergyLatched:'yes',allergyReconciled:'yes',allergyConfirmAgent:input.agent.trim(),allergyConfirmBy:input.by.trim(),allergyConfirmAt:input.now,allergyConfirmFp:gate.fp,
    allergyAudit:appendAudit(context,{action:'confirmada',at:input.now,by:input.by.trim(),agent:input.agent.trim(),fp:gate.fp})};
}
export function readAllergyAudit(context:AllergyContext):AllergyAuditEntry[] {
  try{const parsed=JSON.parse(str(context,'allergyAudit')||'[]');return Array.isArray(parsed)?parsed as AllergyAuditEntry[]:[];}catch{return [];}
}
const appendAudit=(context:AllergyContext,entry:AllergyAuditEntry)=>JSON.stringify([...readAllergyAudit(context),entry].slice(-20));
