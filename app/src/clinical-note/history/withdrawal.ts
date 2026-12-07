import type { IntegrationState, SourceDoc } from '../integration/engine';

/**
 * HC-WITHDRAW-01: a batch's number and temporality come from its position among the batches (batch 1 is the oldest).
 * Restoring a withdrawn batch therefore puts it back in its original place in the order the batches were added,
 * never at the end: appended, an old batch would read as the newest one and its value could be taken as the current
 * one without anyone choosing it. Batches missing from the order (none in practice) keep their relative order after it.
 */
export function restoreInOrder(state: IntegrationState, order: readonly string[], doc: SourceDoc): IntegrationState {
  const byId = new Map<string, SourceDoc>(state.docs.map(entry => [entry.id, entry]));
  byId.set(doc.id, doc);
  const ordered = order.filter(id => byId.has(id));
  const rest = [...byId.keys()].filter(id => !ordered.includes(id));
  return { ...state, docs: [...ordered, ...rest].map(id => byId.get(id)!) };
}

/** Records a new batch at the end of the order in which batches were added. */
export const addToOrder = (order: readonly string[] | undefined, id: string): string[] => (order ?? []).includes(id) ? [...(order ?? [])] : [...(order ?? []), id];
