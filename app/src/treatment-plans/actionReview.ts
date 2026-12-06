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

export type ActionBlock = {targets: readonly string[]; reason: string};
export type ReviewAction = {
  id: string;
  title: string;
  detail: string;
  status: ActionStatus;
  reasons: string[];
  sources: readonly string[];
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
    const reasons=blocks.filter(block=>block.targets.some(id=>id==='*'||!exclusion&&(id===target||id===group||treatment!==undefined&&(id===treatment||id==='treatments')))).map(block=>block.reason);
    if(action.status==='PENDIENTE DE DATOS'&&!reasons.length)reasons.push(action.detail);
    return {...action, status:reasons.length?'PENDIENTE DE DATOS':action.status,
      reasons:[...new Set(reasons)]};
  }
  const decisions=plan.actions.map(({id,title,detail,status,source,treatment})=>
    resolve({id:'decision:'+id,title,detail,status,sources:[source]},id,'decisions',treatment));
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

export function reviewedActionsText(actions: readonly ReviewAction[], sourceMap: Record<string,{title:string;url:string}>) {
  return actions.map(action=>[
    action.title+' · '+action.status,
    action.detail,
    ...action.sources.map(id=>sourceMap[id]).filter(source=>source!==undefined).map(source=>source.title+' · '+source.url),
  ].join('\n')).join('\n\n');
}

/**
 * Treatment decisions whose dosing card is not in the proposal (PLAN-01/02): the omission is shown explicitly in the
 * treatment section with its status and reasons, instead of a silent absence. It adds no dose and no review control.
 */
export function omittedTreatments(actions: readonly PlanAction[], lines: readonly TreatmentLine[], items: readonly ReviewAction[]): ReviewAction[] {
  const shown=new Set(lines.map(line=>line.id));
  const byId=new Map(items.map(item=>[item.id,item]));
  return actions.filter(action=>action.treatment!==undefined&&!shown.has(action.treatment))
    .map(action=>byId.get('decision:'+action.id)).filter((item):item is ReviewAction=>item!==undefined);
}
