import { describe, expect, it } from 'vitest';
import { emptyState as emptyIntegration, makeDoc, removeDoc, upsertDoc } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { addToOrder, restoreInOrder } from './withdrawal';

const doc = (id: string, text: string) => makeDoc({ id, name: id, kind: 'paste', text });

describe('HC-WITHDRAW-01 restoreInOrder', () => {
  const a = doc('a', 'Peso 78 kg.'); const b = doc('b', 'Peso 80 kg.'); const c = doc('c', 'Peso 82 kg.');
  const order = ['a', 'b', 'c'].reduce<string[]>((list, id) => addToOrder(list, id), []);
  const full = [a, b, c].reduce(upsertDoc, emptyIntegration());

  it('restores several withdrawn batches, in any order, to their original positions and batch numbers', () => {
    let state = removeDoc(removeDoc(full, 'a'), 'c');
    state = restoreInOrder(state, order, c);
    expect(state.docs.map(entry => entry.id)).toEqual(['b', 'c']);
    state = restoreInOrder(state, order, a);
    expect(state.docs.map(entry => entry.id)).toEqual(['a', 'b', 'c']);
    expect(buildClinicalHistory(state, []).batches.map(batch => [batch.docId, batch.batch])).toEqual([['a', 1], ['b', 2], ['c', 3]]);
    // Value and provenance are those of the original batch: identical text, so identical history.
    expect(buildClinicalHistory(state, []).version).toBe(buildClinicalHistory(full, []).version);
  });

  it('never moves an old batch after a newer one, which would make its value read as the latest', () => {
    const state = restoreInOrder(removeDoc(full, 'a'), order, a);
    expect(state.docs.at(-1)?.id).toBe('c');
  });

  it('keeps a batch missing from the order after the ordered ones, and does not duplicate ids', () => {
    expect(restoreInOrder(removeDoc(full, 'b'), ['a', 'c'], b).docs.map(entry => entry.id)).toEqual(['a', 'c', 'b']);
    expect(addToOrder(['a'], 'a')).toEqual(['a']);
    expect(addToOrder(undefined, 'a')).toEqual(['a']);
  });
});
