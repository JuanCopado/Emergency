import {evidenceMarker,type EvidenceCatalog} from './evidenceRefs';
import type {ActionStatus, PlanAction} from './planAction';

export type TreatmentLine = {
  id: string;
  name: string;
  dose: string;
  route: string;
  timing: string;
  administration: string;
  condition: string;
  sources: readonly string[];
};

/** `exclusion` marks a case-specific contraindication/non-indication: the target stays consultable as reference, never as applicable treatment. */
export type ActionBlock = {targets: readonly string[]; reason: string; exclusion?: 'CONTRAINDICADO'|'NO INDICADO'};
/** APLICABLE: may be proposed for this case · REFERENCIA: regimen consultable, not applicable until pending data resolve · EXCLUIDO: contraindicated/not indicated here. */
export type Applicability = 'APLICABLE'|'REFERENCIA'|'EXCLUIDO';
export type ReviewAction = {
  id: string;
  title: string;
  detail: string;
  status: ActionStatus;
  /** Pending blockers only (data still missing). */
  reasons: string[];
  sources: readonly string[];
  /** Case-specific reason why this option is contraindicated/not indicated. Kept separate from pending reasons. */
  exclusion?: string;
};

/** Plan blockers still govern the complete receipt. Action blockers govern only their declared targets. */
export function actionChecks() {
  const missing: string[]=[];
  const blocks: ActionBlock[]=[];
  return {
    missing,
    blocks,
    hold(targets: string | readonly string[], reason: string) {
      missing.push(reason);
      blocks.push({targets: typeof targets==='string'?[targets]:targets,reason});
    },
    /**
     * Case-specific exclusion. With `blocksPlan` (default) it also blocks closing the plan, e.g. when the excluded option is the
     * one the clinician selected. Use `blocksPlan=false` for an automatically shown reference option the plan does not need.
     */
    exclude(targets: string | readonly string[], reason: string, status: 'CONTRAINDICADO'|'NO INDICADO'='CONTRAINDICADO', blocksPlan=true) {
      if(blocksPlan)missing.push(reason);
      blocks.push({targets: typeof targets==='string'?[targets]:targets,reason,exclusion:status});
    },
  };
}

type ReviewProjection = {
  actions: readonly PlanAction[];
  lines: readonly TreatmentLine[];
  blocks: readonly ActionBlock[];
  initial: readonly string[];
  monitoring: readonly string[];
  destination: readonly string[];
  warnings: readonly string[];
  primarySource: string;
};

export function reviewProjection(plan: ReviewProjection, episodeBlocks: readonly ActionBlock[] = []): ReviewAction[] {
  const blocks=[...plan.blocks,...episodeBlocks];
  function resolve(action: Omit<ReviewAction,'reasons'>, target: string, group: string, treatment?: string): ReviewAction {
    const exclusion=action.status==='CONTRAINDICADO'||action.status==='NO INDICADO';
    const named=(id:string)=>id===target||treatment!==undefined&&id===treatment;
    const pending=blocks.filter(block=>!block.exclusion&&block.targets.some(id=>id==='*'||!exclusion&&(named(id)||id===group||treatment!==undefined&&id==='treatments')));
    // An exclusion only applies to the named option (never to a whole group or '*').
    const excluded=exclusion?undefined:blocks.find(block=>block.exclusion&&block.targets.some(named));
    const reasons=pending.map(block=>block.reason);
    if(action.status==='PENDIENTE DE DATOS'&&!reasons.length)reasons.push(action.detail);
    if(excluded)return {...action,status:excluded.exclusion!,reasons:[...new Set(reasons)],exclusion:excluded.reason};
    return {...action, status:reasons.length?'PENDIENTE DE DATOS':action.status, reasons:[...new Set(reasons)]};
  }
  const decisions=plan.actions.map(({id,title,detail,status,source,extraSource,treatment})=>
    resolve({id:'decision:'+id,title,detail,status,sources:extraSource?[source,extraSource]:[source]},id,'decisions',treatment));
  const lines=plan.lines.map(line=>resolve({
    id:'treatment:'+line.id,title:line.name,
    detail:[line.dose,line.route,line.timing,line.administration,line.condition].join('\n'),
    status:'CONDICIONAL',sources:line.sources,
  },line.id,'treatments'));
  function phase(items: readonly string[], group: string, title: string) {
    return items.map((detail,index)=>resolve({id:group+':'+index,title,detail,
      status:'CONDICIONAL',sources:[plan.primarySource]},group,group));
  }
  return [...decisions,...phase(plan.initial,'initial','Actuación inicial'),...lines,
    ...phase(plan.monitoring,'monitoring','Vigilancia y reevaluación'),...phase(plan.destination,'destination','Destino y seguimiento'),
    ...phase(plan.warnings,'precaution','Precaución y límites')];
}

export function allowActionReview(action: ReviewAction) {
  return action.status!=='PENDIENTE DE DATOS'&&action.reasons.length===0;
}

export function applicability(action: ReviewAction): Applicability {
  if(action.status==='CONTRAINDICADO'||action.status==='NO INDICADO')return 'EXCLUIDO';
  return action.status!=='PENDIENTE DE DATOS'&&action.reasons.length===0?'APLICABLE':'REFERENCIA';
}

/** Document text: a treatment that is not applicable never carries its regimen into clinical documents. */
/** With `catalogs` (F2), each source is written as a canonical identifier marker instead of «title · URL». */
export function reviewedActionsText(actions: readonly ReviewAction[], sourceMap: Record<string,{title:string;url:string}>, catalogs?: readonly EvidenceCatalog[]) {
  return actions.map(action=>[
    action.title+' · '+action.status,
    action.id.startsWith('treatment:')&&applicability(action)!=='APLICABLE'
      ?(applicability(action)==='EXCLUIDO'?'EXCLUIDO PARA ESTE CASO · pauta no trasladada':'REFERENCIA · no aplicable al caso · pauta no trasladada')
        +([action.exclusion,...action.reasons].filter(Boolean).length?': '+[action.exclusion,...action.reasons].filter(Boolean).join('; '):'')
      :action.detail,
    ...(catalogs?action.sources.filter(id=>sourceMap[id]!==undefined).map(id=>evidenceMarker(id,catalogs))
      :action.sources.map(id=>sourceMap[id]).filter(source=>source!==undefined).map(source=>source.title+' · '+source.url)),
  ].join('\n')).join('\n\n');
}

/**
 * Treatment decisions whose dosing card is not in the proposal (PLAN-01/02): the omission is shown explicitly in the
 * treatment section with its status and reasons, instead of a silent absence. It adds no dose and no review control.
 */
/** Pending reasons repeated in two or more items: shown once in the plan's pending list instead of on every card. */
export function sharedReasons(items: readonly ReviewAction[]): ReadonlySet<string> {
  const count=new Map<string,number>();
  for(const item of items)for(const reason of new Set(item.reasons))count.set(reason,(count.get(reason)??0)+1);
  return new Set([...count].filter(([,n])=>n>1).map(([reason])=>reason));
}

export function omittedTreatments(actions: readonly PlanAction[], lines: readonly TreatmentLine[], items: readonly ReviewAction[]): ReviewAction[] {
  const shown=new Set(lines.map(line=>line.id));
  const byId=new Map(items.map(item=>[item.id,item]));
  return actions.filter(action=>action.treatment!==undefined&&!shown.has(action.treatment))
    .map(action=>byId.get('decision:'+action.id)).filter((item):item is ReviewAction=>item!==undefined);
}
