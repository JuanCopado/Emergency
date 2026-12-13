/**
 * C47 acta de Juan, decisión F (plan independiente): el selector dice «sin alergia» pero el texto del caso documenta una.
 *  - Alérgeno identificable y mapeable a líneas del plan (mismo motor que la historia: nombre, clase cerrada y reactividades
 *    ya declaradas): se retienen SOLO los tratamientos afectados.
 *  - Alérgeno genérico, ambiguo o no mapeable: se retienen TODOS los tratamientos.
 * Solo lectura: no decide dosis, no promueve estado clínico ni levanta retenciones. El desbloqueo exige las condiciones
 * del acta (ver `allergyGate`).
 */
import {episodePlanFacts} from './episodePlanFacts';
import {emptyState} from '../clinical-note/integration/engine';
import {isStrictGeneralAllergyNegation} from '../clinical-note/allergyStatus';
import {classesOf} from '../clinical-note/integration/drugClasses';
import {reviewNoteMedication} from '../clinical-note/medicationReview';

/** `signature`: identity of the held lines (id, name, dose, route, timing) so that a change of the affected lines invalidates a confirmation. */
export type AllergyHold={scope:'none'|'affected'|'all';affected:string[];allergies:string[];reason:string;signature:string;
  /** Names of the written allergens and of the affected drugs: a confirmation must correspond to them. */
  names:string[]};
type PlanLine={id:string;name:string;dose:string;route:string;timing:string};

const GENERIC=/^(?:(?:a|al|a la|a los|a las|de|del)\s+)?(?:(?:los|las|el|la|varios?|varias?|m[uú]ltiples?|algunos?|algunas?)\s+)*(?:medicament\w*|medicaci\w*|f[aá]rmac\w*|antibi[oó]tic\w*|drog\w*|alergia|alergias|desconocid\w*|sin especificar|no especificad\w*|\W)*$/iu;

/** The allergen part of a written allergy literal («Alergia a penicilina (exantema)» → «penicilina (exantema)»). */
const allergenOf=(literal:string)=>literal.replace(/^\s*(?:al[eé]rgi\w*|allerg\w*)(?:\s+medicament\w*)?\s*[:=-]?\s*/iu,'').trim();
const signatureOf=(held:PlanLine[])=>held.map(line=>[line.id,line.name,line.dose,line.route,line.timing].join('~')).sort().join('||');
const drugName=(line:PlanLine)=>line.name.split('·')[0]?.trim()??line.name;
const allergenName=(literal:string)=>allergenOf(literal).replace(/\([^)]*\)/gu,'').replace(/[.;,\s]+$/u,'').trim();

export function caseAllergyHold(caseText:string,lines:PlanLine[]):AllergyHold {
  const blank={episodeId:'plan-case',sourceRevision:1,workspaceText:caseText,integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
  const allergies=episodePlanFacts(blank).allergies.split('\n').map(text=>text.trim()).filter(text=>text&&!isStrictGeneralAllergyNegation(text));
  if(!allergies.length)return {scope:'none',affected:[],allergies:[],reason:'',signature:'',names:[]};
  const affected=new Set<string>();
  let all=false;
  for(const literal of allergies){
    if(GENERIC.test(allergenOf(literal))){all=true;continue;}
    const hit=lines.filter(line=>reviewNoteMedication({allergies:literal,meds:'',plan:'se pauta '+drugName(line)+' '+line.dose+' '+line.route+' '+line.timing})
      .some(finding=>finding.severity==='alert'&&finding.code==='allergy_vs_med'));
    // Mapeable = afecta a alguna línea, o es un nombre/clase de la tabla cerrada (penicilinas): entonces las demás líneas no se tocan.
    // Identificable pero fuera de la tabla y sin línea afectada (látex, sulfamidas…): no se puede demostrar que no afecte.
    if(!hit.length&&!classesOf(allergenName(literal)).length)all=true;
    hit.forEach(line=>affected.add(line.id));
  }
  const literalNames=allergies.map(allergenName).filter(Boolean);
  if(all)return {scope:'all',affected:lines.map(line=>line.id),allergies,signature:signatureOf(lines),names:literalNames,reason:'Alergia escrita en el caso ('+allergies.join(' · ')+') frente a «sin alergia» en el selector: alérgeno genérico, ambiguo o no mapeable; se retienen todos los tratamientos.'};
  const heldLines=lines.filter(line=>affected.has(line.id));
  return {scope:'affected',affected:[...affected],allergies,signature:signatureOf(heldLines),names:[...literalNames,...heldLines.map(drugName)],reason:'Alergia escrita en el caso ('+allergies.join(' · ')+') frente a «sin alergia» en el selector: se retienen los tratamientos afectados.'};
}

export type AllergyContext=Record<string,string|boolean|undefined>;
export type AllergyAuditEntry={action:'confirmada'|'invalidada';at:string;by:string;agent:string;fp:string};
export type AllergyGate={hold:AllergyHold;/** Conflict read now from the text (selector «none» + written allergy). */live:boolean;latched:boolean;fp:string;
  /** Huella de las evidencias sin el principio activo escrito: si cambia, la casilla de conciliación debe volver a marcarse. */evidence:string;
  released:boolean;targets:'all'|string[];reason:string;missing:string[]};

const fnv=(text:string)=>{let hash=0x811c9dc5;for(let index=0;index<text.length;index++){hash^=text.charCodeAt(index);hash=Math.imul(hash,0x01000193)>>>0;}return hash.toString(16).padStart(8,'0');};
const str=(context:AllergyContext,key:string)=>{const value=context[key];return typeof value==='string'?value.trim():'';};
const fold=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const tokens=(text:string)=>fold(text).split(/[^a-z0-9]+/u).filter(token=>token.length>=5);

/** Huella de las evidencias: texto del caso, selector, alcance, líneas afectadas, alergias leídas, fuente prevalente y principio activo/clase. */
export const allergyEvidenceFp=(caseText:string,selector:string,hold:AllergyHold,agent:string,sourceRef='')=>
  fnv([selector,hold.scope,[...hold.affected].sort().join(','),hold.signature,hold.allergies.join('|').toLowerCase(),caseText.trim().toLowerCase().replace(/\s+/gu,' '),sourceRef.trim().toLowerCase(),agent.trim().toLowerCase()].join('¦'));
export const allergyAgentIsSpecific=(agent:string)=>Boolean(agent.trim())&&!GENERIC.test(agent.trim());

/** El principio activo/clase confirmado corresponde a algún fármaco o alérgeno afectado (nombre, clase cerrada o raíz común). */
export function agentCorresponds(agent:string,names:string[]):boolean {
  if(!names.length)return true;
  const agentTokens=tokens(agent);
  return names.some(name=>{
    const nameTokens=tokens(name);
    if(agentTokens.some(a=>nameTokens.some(n=>a===n||a.slice(0,6)===n.slice(0,6))))return true;
    const agentClasses=classesOf(agent);
    return agentClasses.length>0&&classesOf(name).some(id=>agentClasses.includes(id));
  });
}

/** Snapshot of the conflict read from the text, kept so that editing the text away does not widen or drop the retention. */
type Latch={scope:'affected'|'all';affected:string[];allergies:string[];names:string[]};
const readLatch=(context:AllergyContext):Latch|null=>{
  try{const parsed=JSON.parse(str(context,'allergyLatchSnapshot')||'null') as Latch|null;return parsed&&(parsed.scope==='affected'||parsed.scope==='all')?parsed:null;}catch{return null;}
};

/**
 * Decisión F, retención y liberación. El conflicto texto-selector queda registrado (`allergyLatchSnapshot`, con su alcance):
 * editar o revertir el texto, cambiar el selector o la revisión general (`reviewed`) NO liberan nada y el alcance selectivo
 * se conserva. Libera solo una confirmación con (1) casilla de conciliación marcada para estas evidencias, (2) principio
 * activo/clase específico que CORRESPONDE a lo afectado, confirmado por un médico identificado y fechado, (3) si el texto
 * sigue documentando la alergia con el selector «Ninguna», fuente prevalente registrada, y (4) huella vigente de evidencias
 * y líneas afectadas; cualquier cambio posterior la invalida.
 */
export function allergyGate(context:AllergyContext,lines:PlanLine[]):AllergyGate {
  const caseText=str(context,'caseText'),selector=str(context,'allergy');
  const liveHold=caseAllergyHold(caseText,lines);
  const live=liveHold.scope!=='none';
  const latch=readLatch(context);
  const latched=context.allergyLatched==='yes'||latch!==null||live;
  // Sin conflicto en el texto actual pero conflicto registrado: se conserva el alcance registrado (nunca se amplía ni se libera).
  const held:PlanLine[]=latch?.scope==='affected'?lines.filter(line=>latch.affected.includes(line.id)):lines;
  const hold:AllergyHold=live?liveHold:latch?{scope:latch.scope,affected:latch.scope==='all'?lines.map(line=>line.id):latch.affected,allergies:latch.allergies,names:latch.names,
    signature:signatureOf(held),reason:''}:liveHold;
  const agent=str(context,'allergyConfirmAgent'),sourceRef=str(context,'allergySourceRef');
  const fp=allergyEvidenceFp(caseText,selector,hold,agent,sourceRef);
  const evidence=allergyEvidenceFp(caseText,selector,hold,'',sourceRef);
  const missing:string[]=[];
  if(context.allergyReconciled!=='yes')missing.push('conciliación explícita de la fuente');
  if(!str(context,'allergyConfirmBy')||!str(context,'allergyConfirmAt'))missing.push('médico que confirma');
  if(!allergyAgentIsSpecific(agent))missing.push('principio activo o clase específico');
  else if(hold.scope==='affected'&&!agentCorresponds(agent,hold.names))missing.push('principio activo que corresponda al fármaco o clase afectado');
  if(live&&selector==='none'&&!sourceRef)missing.push('fuente prevalente (o selector concordante)');
  if(str(context,'allergyConfirmFp')!==fp)missing.push('confirmación vigente para estas evidencias');
  const targets:'all'|string[]=hold.scope==='affected'?hold.affected:'all';
  const reason=live?liveHold.reason
    :'Hubo un conflicto de alergia texto-selector registrado; editar o revertir el texto no lo libera: se exige conciliar la fuente y confirmar el principio activo/clase afectado.';
  return {hold,live,latched,fp,evidence,released:!latched||missing.length===0,targets,reason,missing};
}

/** Cambios de contexto que el recorrido de la pantalla debe aplicar: registrar el conflicto o invalidar una confirmación obsoleta. */
export function allergyStatePatch(context:AllergyContext,lines:PlanLine[],now:string):Record<string,string>|null {
  const gate=allergyGate(context,lines);
  const patch:Record<string,string>={};
  if(gate.live){
    const snapshot=JSON.stringify({scope:gate.hold.scope,affected:gate.hold.affected,allergies:gate.hold.allergies,names:gate.hold.names});
    if(str(context,'allergyLatchSnapshot')!==snapshot)patch.allergyLatchSnapshot=snapshot;
    if(context.allergyLatched!=='yes')patch.allergyLatched='yes';
  }
  const stored=str(context,'allergyConfirmFp');
  if(stored&&stored!==gate.fp){
    Object.assign(patch,{allergyReconciled:'',allergyConfirmAgent:'',allergyConfirmBy:'',allergyConfirmAt:'',allergyConfirmFp:'',allergySourceRef:'',
      allergyAudit:appendAudit(context,{action:'invalidada',at:now,by:str(context,'allergyConfirmBy'),agent:str(context,'allergyConfirmAgent'),fp:stored})});
  }
  return Object.keys(patch).length?patch:null;
}

/** Registro de la confirmación médica específica (null si falta alguna condición). */
export function allergyConfirmationPatch(context:AllergyContext,lines:PlanLine[],input:{reconciled:boolean;agent:string;by:string;now:string;sourceRef?:string}):Record<string,string>|null {
  if(!input.reconciled||!input.by.trim()||!allergyAgentIsSpecific(input.agent))return null;
  const next:AllergyContext={...context,allergyConfirmAgent:input.agent.trim(),allergySourceRef:(input.sourceRef??'').trim(),allergyReconciled:'yes',
    allergyConfirmBy:input.by.trim(),allergyConfirmAt:input.now};
  const first=allergyGate(next,lines);
  if(!first.latched)return null;
  const confirmed:AllergyContext={...next,allergyConfirmFp:first.fp};
  if(!allergyGate(confirmed,lines).released)return null;
  return {allergyLatched:'yes',allergyReconciled:'yes',allergyConfirmAgent:input.agent.trim(),allergySourceRef:(input.sourceRef??'').trim(),allergyConfirmBy:input.by.trim(),allergyConfirmAt:input.now,allergyConfirmFp:first.fp,
    allergyAudit:appendAudit(context,{action:'confirmada',at:input.now,by:input.by.trim(),agent:input.agent.trim(),fp:first.fp})};
}
export function readAllergyAudit(context:AllergyContext):AllergyAuditEntry[] {
  try{const parsed=JSON.parse(str(context,'allergyAudit')||'[]');return Array.isArray(parsed)?parsed as AllergyAuditEntry[]:[];}catch{return [];}
}
const appendAudit=(context:AllergyContext,entry:AllergyAuditEntry)=>JSON.stringify([...readAllergyAudit(context),entry].slice(-20));
