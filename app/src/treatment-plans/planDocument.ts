/**
 * Transversal clinical plan document (contrato global 09/12/2026 §1, §2 y §5).
 *
 * Two modes, never mixed:
 * - REFERENCIA: built only from the canonical engines with an EMPTY case (no patient data). It enumerates the algorithm
 *   branches/selectors the form offers, so the algorithm and every reference alternative are consultable from the first
 *   opening. It is printable as a draft: BORRADOR NO VALIDADO, not an executable medical order, no case data.
 * - PLAN_INDIVIDUAL: projection of the current case (items from reviewProjection). It only carries the regimen of
 *   APLICABLE treatments; reference/excluded options keep name, status and reasons. Its export stays on the existing
 *   reviewed route (clinical + privacy controls of the exact case version); this module never bypasses it.
 *
 * Reusable contract for other conditions/procedures: provide a `PlanSnapshot` producer and a list of selector variants.
 */
import {referenceScopeNote,scopeContextLabel} from './scopeContext';
import {applicability,reviewProjection,type ActionBlock,type ReviewAction,type TreatmentLine} from './actionReview';
import type {PlanAction} from './planAction';
import {frequentCatalog} from './frequentCatalog';
import {emptyFrequentContext,frequentEvidence,frequentFields,verifiedFrequentPlan,type FrequentContext} from './verifiedFrequentPlan';
import {acuteEvidence,emptyAcuteContext,sepsisFoci,verifiedAcutePlan,type AcuteCondition,type AcuteContext} from './verifiedAcutePlan';
import {bradyReferenceSnapshot} from './bradyReference';
import {strokeReferenceSnapshot} from './strokeReference';
import {emptyFourContext,fourEvidence,fourSources,verifiedFourPlan,type FourCondition,type FourContext} from './verifiedFourPlan';

export const PLAN_DOCUMENT_STATUS='CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false';
export type PlanFamily='frequent'|'acute'|'four';
export type Sources=Record<string,{title:string;url:string}>;

/** Common shape the three engine families already produce. */
export type PlanSnapshot={
  lines:readonly TreatmentLine[];actions:readonly PlanAction[];blocks:readonly ActionBlock[];missing:readonly string[];
  initial:readonly string[];monitoring:readonly string[];destination:readonly string[];warnings:readonly string[];sourceIds:readonly string[];
};
export type DocTreatment={
  id:string;name:string;group:'APLICABLE'|'REFERENCIA'|'EXCLUIDO';status:string;branches:string[];
  /** Present only when the document may show dose/route/preparation (see module doc). */
  regimen:{dose:string;route:string;timing:string;administration:string;condition:string}|null;
  reasons:string[];sources:string[];
};
export type PlanDocument={
  mode:'REFERENCIA'|'PLAN_INDIVIDUAL';family:PlanFamily|'guide';key:string;title:string;revision:string;scope:string;
  /** Etiquetas contextuales del alcance (scopeContext.ts); no modifican `scope` ni las pautas. */
  scopeNotes:string[];
  banner:string[];provenance:{label:string;value:string}[];
  decisions:{title:string;detail:string;branches:string[]}[];algorithm:string[];
  treatments:DocTreatment[];monitoring:string[];destination:string[];precautions:string[];pending:string[];
  sources:{id:string;title:string;url:string}[];gaps:string[];
};

const uniq=<T,>(xs:readonly T[])=>[...new Set(xs)];
/** `expect`: treatment id the selected option should produce; if absent the gap is declared, never filled with invented data. */
type Variant={label:string;plan:PlanSnapshot;expect?:string};

/* ---------- family adapters (selectors only: never patient data) ---------- */
function frequentSnapshot(key:string,c:FrequentContext):PlanSnapshot{
  const p=verifiedFrequentPlan(key,c);
  return {lines:p.lines,actions:p.actions,blocks:p.blocks,missing:p.missing,initial:p.definition.initial,monitoring:[],
    destination:p.definition.followUp,warnings:p.warnings,sourceIds:p.sources};
}
function frequentVariants(key:string):Variant[]{
  const out:Variant[]=[];
  const optionsOf=(c:FrequentContext,field:'branch'|'option')=>frequentFields(key,c).find(f=>f.key===field)?.options??[];
  const branches=optionsOf(emptyFrequentContext,'branch');
  for(const [branch,branchLabel] of branches.length?branches:[['','']] as const){
    const c1={...emptyFrequentContext,branch};
    const options=optionsOf(c1,'option');
    for(const [option,optionLabel] of options.length?options:[['','']] as const)
      out.push({label:[branchLabel,optionLabel].filter(Boolean).join(' · ')||'Rama general',plan:frequentSnapshot(key,{...c1,option}),...(option?{expect:option}:{})});
  }
  return out;
}
function acuteVariants(condition:AcuteCondition):Variant[]{
  const run=(patch:Partial<AcuteContext>,label:string):Variant=>{const p=verifiedAcutePlan(condition,{...emptyAcuteContext,...patch});
    return {label,plan:{lines:p.lines,actions:p.actions,blocks:p.blocks,missing:p.missing,initial:p.initial,monitoring:p.monitoring,destination:p.destination,
      warnings:p.warnings,sourceIds:uniq([...p.lines.flatMap(l=>l.sources as string[]),...p.actions.map(a=>a.source)])}};};
  if(condition==='sepsis-shock')return (['sepsis','shock'] as const).flatMap(ph=>sepsisFoci.map(([focus,focusLabel])=>run({phenotype:ph,focus},`${ph==='shock'?'Shock séptico':'Sepsis sin shock'} · ${focusLabel}`)));
  return ([['congestion','Congestión sin shock'],['hypertensive','Hipertensión grave/isquemia'],['shock','Shock / hipoperfusión']] as const).map(([phenotype,label])=>run({phenotype},label));
}
const peOptions=[['apixaban','Apixabán'],['rivaroxaban','Rivaroxabán'],['enoxaparin','Enoxaparina'],['fondaparinux','Fondaparinux'],['ufh','HNF IV']] as const;
function fourVariants(condition:FourCondition):Variant[]{
  const run=(patch:Partial<FourContext>,label:string):Variant=>{const p=verifiedFourPlan(condition,{...emptyFourContext,...patch});
    const expect=patch.option?(patch.option==='alteplase'&&condition==='embolia-pulmonar'?'pe-alteplase':condition==='ictus-isquemico'?'stroke-'+patch.option:patch.option)
      :patch.secondary?(patch.secondary==='none'?'atropine':patch.secondary==='adrenaline'?'brady-adrenaline':patch.secondary):undefined;
    return {label,...(expect?{expect}:{}),plan:{lines:p.lines,actions:p.actions,blocks:p.blocks,missing:p.missing,initial:p.initial,monitoring:p.monitoring,destination:p.destination,warnings:p.warnings,sourceIds:p.sourceIds}};};
  if(condition==='embolia-pulmonar')return [
    ...(['low','intermediate','incipient'] as const).flatMap(branch=>peOptions.map(([option,label])=>run({branch,option},`${{low:'Bajo riesgo',intermediate:'Categoría C',incipient:'Categoría D'}[branch]} · ${label}`))),
    run({branch:'shock',option:'alteplase'},'Categoría E · alto riesgo / shock · alteplasa')];
  if(condition==='neumonia-grave')return [run({branch:'severe'},'NAC grave sin shock'),run({branch:'shock'},'NAC grave con shock séptico')];
  if(condition==='bradicardia'){
    const brady={advancedBlock:'no',denervated:'no',asystoleRisk:'no',bradyCause:'unknown'} as const;
    return [...(['erc','aha'] as const).flatMap(framework=>[run({...brady,framework,branch:'stable'},`${framework.toUpperCase()} · sin signos adversos`),
      ...(framework==='erc'?['none','adrenaline','isoprenaline']:['none','adrenaline','dopamine']).map(secondary=>run({...brady,framework,branch:'unstable',secondary},`${framework.toUpperCase()} · con compromiso · puente: ${secondary}`))]),
      run({...brady,framework:'erc',branch:'unstable',bradyCause:'betaCcb',secondary:'none'},'ERC · causa por betabloqueante o antagonista del calcio · glucagón'),
      run({...brady,framework:'aha',branch:'stable',asystoleRisk:'yes'},'AHA · riesgo de asistolia declarado')];
  }
  return [...(['ivt','bp'] as const).flatMap(branch=>(['tenecteplase','alteplase'] as const).map(option=>run({branch,option},`${branch==='ivt'?'IVT estándar':'Control de PA previo a IVT'} · ${option}`))),
    run({branch:'antiplatelet'},'Antiagregación simple sin IVT'),run({branch:'dapt'},'DAPT minor seleccionada'),run({branch:'dapt',daptProfile:'atherosclerotic'},'DAPT con aterosclerosis presunta'),
    run({branch:'post-ivt'},'Vigilancia postIVT'),run({branch:'bp-evt',evtStatus:'planned'},'Control de PA en trombectomía')];
}

export type PlanDescriptor={family:PlanFamily;key:string;title:string;revision:string;scope:string;sources:Sources};
export function planDescriptor(family:PlanFamily,key:string,title?:string):PlanDescriptor{
  if(family==='frequent'){const d=frequentCatalog.find(x=>x.key===key);if(!d)throw new Error('Unknown condition');
    return {family,key,title:d.title,revision:frequentEvidence.revision,scope:d.scope,sources:frequentEvidence.sources};}
  if(family==='acute')return {family,key,title:title??key,revision:acuteEvidence.revision,scope:'Adulto no gestante; candidato con revisión clínica pendiente.',sources:acuteEvidence.sources};
  return {family,key,title:title??key,revision:fourEvidence.revision,scope:'Adulto no gestante; candidato con revisión clínica pendiente.',sources:fourSources};
}
function variants(d:PlanDescriptor):Variant[]{
  return d.family==='frequent'?frequentVariants(d.key):d.family==='acute'?acuteVariants(d.key as AcuteCondition):fourVariants(d.key as FourCondition);
}

const regimenOf=(l:TreatmentLine)=>({dose:l.dose,route:l.route,timing:l.timing,administration:l.administration,condition:l.condition});
const sourceList=(ids:readonly string[],sources:Sources)=>uniq(ids).flatMap(id=>{const s=sources[id];return s?[{id,title:s.title,url:s.url}]:[];});
const BANNER_REFERENCE=['BORRADOR NO VALIDADO · DOCUMENTO DE REFERENCIA','No es una orden médica ejecutable ni un plan individual: no contiene datos de ningún caso.',
  'Las pautas se muestran como referencia de la fuente; su aplicación exige comprobar indicación, contraindicaciones, producto y datos del caso.',PLAN_DOCUMENT_STATUS];

/** REFERENCIA: algorithm + all alternatives reachable through the form selectors, with an empty case. */
export function referenceDocument(d:PlanDescriptor):PlanDocument{
  // ICT-01 a ICT-12 e BRA-01 a BRA-10: guía de consulta del ictus y de la bradicardia, visible sin rellenar el formulario; no es una rama del motor.
  return composeReference(d,variants(d),d.family==='four'&&d.key==='ictus-isquemico'?[{label:'Guía de consulta',plan:strokeReferenceSnapshot}]:d.family==='four'&&d.key==='bradicardia'?[{label:'Guía de consulta',plan:bradyReferenceSnapshot}]:[]);
}

export function composeReference(d:Omit<PlanDescriptor,'family'>&{family:PlanDocument['family']},vs:Variant[],guide:Variant[]=[]):PlanDocument{
  const shown=[...vs,...guide];
  const treatments=new Map<string,DocTreatment>();
  for(const v of shown)for(const l of v.plan.lines){
    const k=l.id+'\u0000'+l.dose+'\u0000'+l.timing;const t=treatments.get(k);
    if(t)t.branches=uniq([...t.branches,v.label]);
    else treatments.set(k,{id:l.id,name:l.name,group:'REFERENCIA',status:'REFERENCIA',branches:[v.label],regimen:regimenOf(l),reasons:[],sources:[...l.sources]});
  }
  const decisions=new Map<string,{title:string;detail:string;branches:string[]}>();
  for(const v of shown)for(const a of v.plan.actions){const k=a.title+'\u0000'+a.detail;const x=decisions.get(k);
    if(x)x.branches=uniq([...x.branches,v.label]);else decisions.set(k,{title:a.title,detail:a.detail,branches:[v.label]});}
  // A step/regimen common to every traversed branch is labelled once instead of listing all branches.
  const every=(branches:string[])=>branches.length===vs.length&&vs.length>1?['Todas las ramas']:branches;
  for(const t of treatments.values())t.branches=every(t.branches);
  for(const x of decisions.values())x.branches=every(x.branches);
  const all=(pick:(p:PlanSnapshot)=>readonly string[])=>uniq(shown.flatMap(v=>pick(v.plan)));
  const ids=all(p=>p.sourceIds).concat([...treatments.values()].flatMap(t=>t.sources));
  const missingOptions=uniq(vs.filter(v=>v.expect&&!v.plan.lines.some(l=>l.id===v.expect||l.id.startsWith(v.expect+'-'))).map(v=>v.label));
  const gaps=[
    ...missingOptions.map(label=>`${label}: la pauta depende de datos del caso y no se genera sin paciente; consultar la fuente primaria.`),
    ...(treatments.size?[]:['Ninguna pauta farmacológica puede mostrarse sin datos del caso en este plan; consultar el algoritmo y la fuente primaria.']),
    'Pautas que dependen de datos del caso (peso, función renal, dosis previas, presión, tiempos) aparecen como «pendiente» o no se generan en este documento: el motor no inventa datos.',
  ];
  return {mode:'REFERENCIA',family:d.family,key:d.key,title:d.title,revision:d.revision,scope:d.scope,
    scopeNotes:d.family==='frequent'?[referenceScopeNote(d.key)?.text].filter((x):x is string=>Boolean(x)):[],banner:BANNER_REFERENCE,
    provenance:[{label:'Datos del caso',value:'Ninguno (documento de referencia sin paciente).'},{label:'Ramas del algoritmo recorridas',value:String(vs.length)},
      {label:'Versión de la evidencia',value:d.revision},{label:'Estado',value:PLAN_DOCUMENT_STATUS}],
    decisions:[...decisions.values()],algorithm:all(p=>p.initial),treatments:[...treatments.values()],
    monitoring:all(p=>p.monitoring),destination:all(p=>p.destination),precautions:all(p=>p.warnings),pending:[],
    sources:sourceList(ids,d.sources),gaps};
}

/** PLAN_INDIVIDUAL: regimen only for APLICABLE treatments; excluded/reference keep status and reasons, never the dose. */
export function individualDocument(d:PlanDescriptor,plan:PlanSnapshot,items:readonly ReviewAction[],provenance:{label:string;value:string}[],caseSex=''):PlanDocument{
  const byId=new Map(items.map(i=>[i.id,i]));
  const treatments=plan.lines.map(l=>{const i=byId.get('treatment:'+l.id);const group=i?applicability(i):'REFERENCIA';
    return {id:l.id,name:l.name,group,status:i?.status??'PENDIENTE DE DATOS',branches:[],regimen:group==='APLICABLE'?regimenOf(l):null,
      reasons:[i?.exclusion,...(i?.reasons??[])].filter((r):r is string=>Boolean(r)),sources:[...l.sources]} satisfies DocTreatment;});
  return {mode:'PLAN_INDIVIDUAL',family:d.family,key:d.key,title:d.title,revision:d.revision,scope:d.scope,
    scopeNotes:d.family==='frequent'?[scopeContextLabel(d.key,caseSex)?.text].filter((x):x is string=>Boolean(x)):[],
    banner:['PLAN INDIVIDUAL · BORRADOR NO VALIDADO','Exportable solo por la ruta revisada (controles clínicos y de privacidad de la versión exacta del caso).',PLAN_DOCUMENT_STATUS],
    provenance,decisions:plan.actions.map(a=>({title:a.title,detail:a.detail,branches:[]})),algorithm:[...plan.initial],treatments,
    monitoring:[...plan.monitoring],destination:[...plan.destination],precautions:[...plan.warnings],pending:uniq(plan.missing),
    sources:sourceList(plan.sourceIds.concat(plan.lines.flatMap(l=>l.sources)),d.sources),gaps:[]};
}

/** Convenience used by tests and coverage: individual projection straight from a snapshot. */
export function projectIndividual(d:PlanDescriptor,plan:PlanSnapshot,provenance:{label:string;value:string}[]=[],caseSex=''){
  const items=reviewProjection({...plan,primarySource:plan.sourceIds[0]??''});
  return individualDocument(d,plan,items,provenance,caseSex);
}

/** Plain text rendering (A4 print/PDF parity checks and plain export). Same section order as the visual document. */
export function planDocumentText(doc:PlanDocument):string{
  const sec=(title:string,lines:readonly string[])=>lines.length?[`## ${title}`,...lines.map(l=>'- '+l)].join('\n'):'';
  return [
    `# ${doc.family==='guide'?'PLAN DE REFERENCIA':'PLAN CLÍNICO COMPLETO'} · ${doc.title}`,...doc.banner,
    sec('Datos y procedencia',doc.provenance.map(p=>`${p.label}: ${p.value}`)),
    sec('Problema y alcance',[...doc.scopeNotes,doc.scope]),
    sec('Algoritmo · decisiones',doc.decisions.map(x=>`${x.title}: ${x.detail}${x.branches.length?` [${x.branches.join(' | ')}]`:''}`)),
    sec('Algoritmo · actuación inicial, pruebas y soporte',doc.algorithm),
    sec('Tratamiento',doc.treatments.map(t=>`${t.group==='APLICABLE'?'':t.group+' · '}${t.name}${t.status!==t.group?' · '+t.status:''}`+
      (t.regimen?` · Dosis: ${t.regimen.dose} · Vía/frecuencia: ${t.regimen.route} · ${t.regimen.timing} · Preparación: ${t.regimen.administration} · Condición: ${t.regimen.condition}`:' · pauta no trasladada')+
      (t.reasons.length?` · Motivos: ${t.reasons.join('; ')}`:'')+(t.branches.length?` · Ramas: ${t.branches.join(' | ')}`:''))),
    sec('Vigilancia y reevaluación',doc.monitoring),sec('Escalada, destino y seguimiento',doc.destination),
    sec('Precauciones y límites',doc.precautions),sec('Pendientes',doc.pending),sec('Limitaciones del documento',doc.gaps),
    sec('Fuentes primarias',doc.sources.map(s=>`${s.title} · ${s.url}`)),`Versión: ${doc.revision}`,
  ].filter(Boolean).join('\n\n');
}
