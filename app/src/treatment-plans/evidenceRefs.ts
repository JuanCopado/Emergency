/**
 * F2 (decisión del propietario 10/12/2026): las fuentes de una propuesta viajan como identificadores {catalog, id} de los
 * catálogos canónicos existentes; título, URL y sección los resuelve y escribe el servidor tras el escaneo de privacidad.
 * El texto libre ya no concatena título · URL.
 */
import frequent from './frequentEvidence.json';
import acute from './acuteEvidence.json';
import four from './fourPlanEvidence.json';
import {guideKeys} from '../clinical-guides/guidePlanKeys';
import links from '../clinical-guides/evidenceLinks.json';

// Wire IDs must start with a letter even when the evidenceLinks hash starts with a digit.
const guideIds = new Map<string,string>();
for (const key of guideKeys) {
  guideIds.set(key,key);
  for (const [id] of links[key as keyof typeof links] ?? []) {
    if (id && /^[a-f0-9]{14}$/.test(id)) guideIds.set(id,'link-'+id);
  }
}

const CATALOGS = { frequent: frequent.sources, acute: acute.sources, fourPlan: four.sources } as Record<string, Record<string, unknown>>;
export type EvidenceCatalog = 'frequent' | 'acute' | 'fourPlan' | 'guide';
export type EvidenceRef = { catalog: EvidenceCatalog; id: string };

/** First catalog, in the plan's own lookup order, that holds the identifier; null when none does (never guessed). */
export function evidenceRef(id: string, order: readonly EvidenceCatalog[]): EvidenceRef | null {
  for (const catalog of order) {
    if (catalog === 'guide') {
      const key = guideIds.get(id);
      if (key) return {catalog,id:key};
    } else if (Object.hasOwn(CATALOGS[catalog] ?? {},id)) return {catalog,id};
  }
  return null;
}

export function actionEvidenceRefs(actions: readonly { sources: readonly string[] }[], order: readonly EvidenceCatalog[]): EvidenceRef[] {
  const seen = new Set<string>();
  const out: EvidenceRef[] = [];
  for (const id of actions.flatMap(action => action.sources)) {
    const ref = evidenceRef(id, order);
    if (!ref || seen.has(`${ref.catalog}/${ref.id}`)) continue;
    seen.add(`${ref.catalog}/${ref.id}`);
    out.push(ref);
  }
  return out;
}

/** Marker written in the reviewed text in place of the citation. */
export function evidenceMarker(id: string, order: readonly EvidenceCatalog[]): string {
  const ref = evidenceRef(id, order);
  return ref ? `Fuente canónica: ${ref.catalog}/${ref.id} (cita completa en «Referencias canónicas» de la exportación)` : `Fuente sin referencia canónica verificable: ${id}`;
}
