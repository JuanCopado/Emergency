export type ActionStatus = 'INDICADO' | 'NO INDICADO' | 'CONDICIONAL' | 'CONTRAINDICADO' | 'PENDIENTE DE DATOS';

export type PlanAction = {
  id: string;
  title: string;
  status: ActionStatus;
  detail: string;
  source: string;
  extraSource?: string;
  treatment?: string;
};
