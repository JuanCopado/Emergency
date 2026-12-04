import type { Flag, FlagCode, IntegratedNote, IntegrationState, Item, Scope } from './engine';
import { ANALYTES } from './terms';

export type LiveAddendum = { id: string; itemKey: string; text: string };
export type LiveConflictPoint = {
  itemKey: string; value: string; unit: string | null; literal: string;
  date: string | null; time: string | null; scope: Scope;
  sourceNumbers: number[];
  sources: { number: number; literal: string }[];
};
export type LiveConflict = {
  id: string; itemKeys: string[]; name: string; kind: 'result' | 'clinical'; section: 'labs' | 'blood_gas' | 'allergies' | 'meds';
  date: string | null; time: string | null; points: LiveConflictPoint[];
};
export type LiveReview = {
  conflicts: LiveConflict[];
  items: Record<string, {
    reviewed: boolean; locked: boolean; addenda: LiveAddendum[]; fingerprint: string; group: string[];
  }>;
};

function sourceLiterals(state: IntegrationState) {
  const documents = new Map(state.docs.map((doc, index) => [doc.id, { doc, number: index + 1 }]));
  return (item: Item) => item.sources.flatMap(source => {
    const document = documents.get(source.docId);
    return document ? [{ number: document.number, literal: document.doc.text.slice(source.start, source.end) }] : [];
  });
}

/** Find discordances on original results, before any draft overrides can hide or reclassify them. */
export function liveConflicts(state: IntegrationState, items: Item[]): LiveConflict[] {
  const sourcesFor = sourceLiterals(state);
  const groups = new Map<string, LiveConflict>();
  for (const item of items) {
    if (item.scope !== 'current') continue;
    for (const fact of item.facts) {
      if (fact.kind === 'vital') continue;
      const date = fact.date ?? state.episodeDate;
      const id = JSON.stringify([fact.kind, fact.key, fact.sample, date, fact.time, fact.relative]);
      const group: LiveConflict = groups.get(id) ?? {
        id, itemKeys: [], name: fact.name, kind: 'result', section: fact.kind === 'gas' ? 'blood_gas' : 'labs', date, time: fact.time, points: [],
      };
      const sources = sourcesFor(item);
      const unit = fact.unit ? ANALYTES.find(analyte => analyte.key === fact.key)?.display[fact.unit] ?? fact.unit : null;
      group.points.push({
        itemKey: item.key, value: fact.value, unit, literal: item.raw, date: fact.date, time: fact.time, scope: item.scope,
        sourceNumbers: [...new Set(sources.map(source => source.number))], sources,
      });
      if (!group.itemKeys.includes(item.key)) group.itemKeys.push(item.key);
      groups.set(id, group);
    }
  }
  return [...groups.values()].filter(group => new Set(group.points.map(point => JSON.stringify([point.value, point.unit]))).size > 1);
}

const CLINICAL_CONFLICTS: ReadonlySet<FlagCode> = new Set([
  'med_dose_discrepancy', 'med_habitual_and_suspended', 'med_status_conflict',
  'allergy_contradiction', 'allergy_vs_med', 'correction_conflict',
]);

/** Reuse the engine's clinical flags without turning warnings into new clinical assertions. */
export function liveClinicalConflicts(state: IntegrationState, items: Item[], flags: Iterable<Flag>): LiveConflict[] {
  const byKey = new Map(items.map(item => [item.key, item]));
  const sourcesFor = sourceLiterals(state);
  const conflicts: LiveConflict[] = [];
  const seen = new Set<string>();
  for (const flag of flags) {
    if (!CLINICAL_CONFLICTS.has(flag.code)) continue;
    const itemKeys = [...new Set(flag.itemKeys)].filter(key => byKey.has(key));
    if (itemKeys.length < 2) continue;
    const members = itemKeys.map(key => byKey.get(key)!);
    if (!members.some(item => item.med !== null || item.allergy !== null || item.corrects !== null)) continue;
    // Different reconciliation flags can identify the same set of literals; display that group once.
    const id = JSON.stringify(['clinical', [...itemKeys].sort()]);
    if (seen.has(id)) continue;
    seen.add(id);
    conflicts.push({
      id, itemKeys, kind: 'clinical', name: flag.params.drug ?? flag.params.allergen ?? flag.params.subject ?? '',
      section: members.some(item => item.allergy !== null) ? 'allergies' : 'meds', date: null, time: null,
      points: members.map(item => {
        const sources = sourcesFor(item);
        return { itemKey: item.key, value: '', unit: null, literal: item.raw, date: item.date, time: item.time, scope: item.scope,
          sourceNumbers: [...new Set(sources.map(source => source.number))], sources };
      }),
    });
  }
  return conflicts;
}

export function buildLiveReview(state: IntegrationState, items: Item[], conflicts: LiveConflict[]): LiveReview {
  const documents = new Map(state.docs.map(doc => [doc.id, doc]));
  const addenda = new Map<string, LiveAddendum[]>();
  for (const entry of state.liveAddenda ?? []) {
    const own = addenda.get(entry.itemKey) ?? [];
    own.push(entry);
    addenda.set(entry.itemKey, own);
  }
  const signatures = new Map(items.map(item => [item.key, JSON.stringify([
    item.key, item.raw, item.text, item.section, item.scope, item.date, item.time,
    item.facts, item.superseded, item.corrects, state.episodeDate,
    item.sources.map(source => {
      const doc = documents.get(source.docId);
      return doc ? [doc.id, doc.kind, doc.scope, doc.docDate, doc.docTime, doc.text.slice(source.start, source.end)] : [source.docId];
    }),
    addenda.get(item.key)?.map(entry => [entry.id, entry.text]) ?? [],
  ])]));
  const byItem = new Map<string, LiveConflict[]>();
  for (const conflict of conflicts) for (const key of conflict.itemKeys) {
    const own = byItem.get(key) ?? [];
    own.push(conflict);
    byItem.set(key, own);
  }
  const entries: LiveReview['items'] = {};
  for (const item of items) {
    if (entries[item.key]) continue;
    const members = new Set([item.key]);
    const groupIds = new Set<string>();
    for (const key of members) for (const conflict of byItem.get(key) ?? []) {
      groupIds.add(conflict.id);
      for (const member of conflict.itemKeys) members.add(member);
    }
    const group = [...members].sort();
    const fingerprint = JSON.stringify([[...groupIds].sort(), group.map(key => signatures.get(key))]);
    const reviewed = group.every(key => state.liveReviewed?.[key] === fingerprint);
    for (const key of group) entries[key] = { fingerprint, group, reviewed, locked: groupIds.size > 0, addenda: addenda.get(key) ?? [] };
  }
  return { items: entries, conflicts };
}

/** Review or reopen every connected member together; a partial group is never approved. */
export function setItemReviewed(state: IntegrationState, note: IntegratedNote, key: string, reviewed = true): IntegrationState {
  const item = note.liveReview?.items[key];
  if (!item) return state;
  const liveReviewed = { ...state.liveReviewed };
  for (const member of item.group) {
    if (reviewed) liveReviewed[member] = item.fingerprint;
    else delete liveReviewed[member];
  }
  return { ...state, liveReviewed };
}

/** An addendum records a new statement; it never replaces or removes a source result. */
export function addItemAddendum(state: IntegrationState, note: IntegratedNote, key: string, text: string): IntegrationState {
  if (!note.liveReview?.items[key]?.locked || !text.trim()) return state;
  const liveAddenda = state.liveAddenda ?? [];
  return {
    ...setItemReviewed(state, note, key, false),
    liveAddenda: [...liveAddenda, { id: String(liveAddenda.length + 1), itemKey: key, text: text.trim() }],
  };
}
