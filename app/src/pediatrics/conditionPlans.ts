import data from './conditionPlans.json';
import { pediatricCatalog } from './catalog';

export type CareSlot = { key: string; label: string; ids: readonly string[]; optional: boolean; stage?: string | null };
export type CarePathway = { key: string; label: string; slots: CareSlot[]; care: string[]; pain: boolean; sources: string[]; sequentialPairs: string[][] };
export const carePathways = data.plans as CarePathway[];
export const carePathway = (key: string) => carePathways.find(plan => plan.key === key);
export const coSelectionRestriction = (key: string, ids: string[]) => key === 'middle' &&
  ids.includes('phenazone-lidocaine-aom-pain') && ids.some(id => ['amoxicillin-aom','clarithromycin-aom-penicillin-allergy'].includes(id))
  ? 'Las gotas analgésicas de esta pauta no se asocian a un antibiótico oral inmediato.' : '';
export const sequentialPair = (key: string | undefined, first: string, second: string) =>
  !!key && !!carePathway(key)?.sequentialPairs.some(pair => pair.includes(first) && pair.includes(second) && first !== second);
export function pathwaySelectionError(key: string, ids: string[]): string {
  const plan = carePathway(key);
  if (!plan || new Set(ids).size !== ids.length) return 'El plan no contiene una selección íntegra.';
  const analgesics = ['paracetamol-pain-fever-home', 'ibuprofen-pain-fever-home'];
  const allowed = [...plan.slots.flatMap(slot => [...slot.ids]), ...(plan.pain ? analgesics : [])];
  if (ids.some(id => !allowed.includes(id))) return 'Una pauta seleccionada no pertenece a esta patología.';
  const restriction = coSelectionRestriction(key, ids);
  if (restriction) return restriction;
  for (const slot of plan.slots) {
    const count = ids.filter(id => slot.ids.includes(id)).length;
    if (count > 1) return 'Elige una sola alternativa dentro de cada bloque del plan.';
    if (!slot.optional && count !== 1) return `Completa el bloque: ${slot.label}`;
  }
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = pediatricCatalog.regimens.find(regimen => regimen.id === ids[i]);
    const b = pediatricCatalog.regimens.find(regimen => regimen.id === ids[j]);
    const da = pediatricCatalog.drugs.find(drug => drug.id === a?.drug_id);
    const db = pediatricCatalog.drugs.find(drug => drug.id === b?.drug_id);
    if (da?.components.some(component => db?.components.includes(component)) && !sequentialPair(key, ids[i]!, ids[j]!))
      return 'El plan duplica un principio activo fuera de las fases secuenciales explícitas.';
  }
  return '';
}
