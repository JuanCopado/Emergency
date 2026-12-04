import { describe, expect, it } from 'vitest';
import { addItemAddendum, emptyState, integrate, makeDoc, setItemReviewed, setOverride, upsertDoc } from './engine';
import { buildJson, buildReport, planFieldApplication, type ReportLabels } from './reports';
import { NOTE_FIELDS, type NoteField } from '../textStructuring';
import { SECTIONS, type Section } from './terms';

const first = 'Sodio 134 mmol/L a las 10:15.';
const second = 'Sodio 139 mmol/L a las 10:15.';
const ordinary = 'Acude hoy por tos.';
const labels: ReportLabels = {
  title: { emergency: 'URGENCIAS', evolution: 'EVOLUCIÓN', discharge: 'ALTA', transfer: 'TRASLADO' },
  sections: Object.fromEntries(SECTIONS.map(section => [section, section])) as Record<Section, string>,
  groups: { history: 'ANTECEDENTES', episode: 'EPISODIO', prior: 'PREVIOS', unassigned: 'SIN CLASIFICAR' },
  notDocumented: 'NO DOCUMENTADO', pending: 'PENDIENTE', discrepancy: 'Discrepancia pendiente de conciliación',
  addendum: 'Adenda', source: 'Fuente',
};
const fields = Object.fromEntries(NOTE_FIELDS.map(field => [field, ''])) as Record<NoteField, string>;
const live = (state: ReturnType<typeof emptyState>) => integrate(state, { liveDocument: true, quickPasteId: 'original' });
function current() {
  const state = { ...emptyState(), episodeDate: '2026-03-16' };
  return [
    makeDoc({ id: 'original', name: 'Texto de prueba', kind: 'paste', text: `${ordinary}\n${first}` }),
    makeDoc({ id: 'lab', name: 'FUENTE_NO_IMPRESA.pdf', kind: 'pdf', text: second }),
  ].reduce(upsertDoc, state);
}

describe('Documento vivo', () => {
  it('marks unreviewed content as pending and applies nothing until a person reviews an item', () => {
    let state = current();
    let note = live(state);
    const preview = buildReport('emergency', note, labels, state).text;
    for (const literal of [ordinary, first, second, 'PENDIENTE', 'Discrepancia pendiente de conciliación']) expect(preview).toContain(literal);
    expect(preview).not.toContain('FUENTE_NO_IMPRESA.pdf');
    expect(planFieldApplication(note, fields, labels.sections, { reviewedOnly: true })).toMatchObject({ next: fields, collections: {} });
    expect(planFieldApplication(note, fields, labels.sections)).toMatchObject({ next: fields, collections: {} });
    expect(buildReport('emergency', note, labels, state, { reviewedOnly: true }).text).not.toContain(ordinary);

    const item = note.items.find(candidate => candidate.raw === ordinary)!;
    state = setItemReviewed(state, note, item.key);
    note = live(state);
    const applied = planFieldApplication(note, fields, labels.sections, { reviewedOnly: true });
    expect(applied.next.hpi).toContain(ordinary);
    expect(applied.collections).toEqual({});
    expect(buildReport('emergency', note, labels, state, { reviewedOnly: true }).text).toContain(ordinary);
  });

  it('applies a reviewed conflict atomically with both values, units, written time, source references and exact quotes', () => {
    let state = current();
    let note = live(state);
    const conflict = note.liveReview!.conflicts[0]!;
    expect(conflict).toMatchObject({ name: 'Na', time: '10:15', section: 'labs' });
    expect(conflict.points).toEqual(expect.arrayContaining([
      expect.objectContaining({ value: '134', unit: 'mmol/L', time: '10:15', literal: first, sourceNumbers: [1] }),
      expect.objectContaining({ value: '139', unit: 'mmol/L', time: '10:15', literal: second, sourceNumbers: [2] }),
    ]));
    state = setItemReviewed(state, note, conflict.itemKeys[0]!);
    note = live(state);
    expect(conflict.itemKeys.map(key => note.liveReview!.items[key]!.reviewed)).toEqual([true, true]);
    const { collections } = planFieldApplication(note, fields, labels.sections, {
      reviewedOnly: true, conflictLabel: labels.discrepancy, sourceLabel: labels.source,
    });
    const [row] = Object.values(collections);
    expect(Object.keys(collections)).toHaveLength(1);
    expect(row).toMatchObject({ bucket: 'laboratory' });
    const written = row?.bucket === 'laboratory' ? row.item.official_report : null;
    for (const literal of [labels.discrepancy, 'Fuente 1', 'Fuente 2', '10:15', first, second]) expect(written).toContain(literal);
    expect(written).not.toContain('FUENTE_NO_IMPRESA.pdf');
    const final = buildReport('emergency', note, labels, state, { reviewedOnly: true }).text;
    expect(final).toContain(first);
    expect(final).toContain(second);
    expect(final).toContain(labels.discrepancy);
    expect(final).not.toContain('PENDIENTE');
  });

  it('keeps contradictory original results despite attempted overrides and appends immutable addenda', () => {
    let state = current();
    let note = live(state);
    const conflict = note.liveReview!.conflicts[0]!;
    const key = conflict.itemKeys[0]!;
    expect(setOverride(state, key, { deleted: true, text: 'Dato preparado.', section: 'hpi' }, note)).toBe(state);
    state = setOverride(state, key, { deleted: true, text: 'Dato preparado.', section: 'hpi' });
    note = live(state);
    expect(note.items.find(item => item.key === key)).toMatchObject({ raw: first, text: first });
    expect(note.removedItems).toEqual([]);
    state = setItemReviewed(state, note, key);
    state = addItemAddendum(state, live(state), key, 'Revisar el documento original.');
    state = addItemAddendum(state, live(state), key, 'No hay conciliación documentada.');
    note = live(state);
    expect(note.liveReview!.items[key]!.addenda.map(entry => entry.text)).toEqual(['Revisar el documento original.', 'No hay conciliación documentada.']);
    expect(conflict.itemKeys.every(member => !note.liveReview!.items[member]!.reviewed)).toBe(true);
    const json = JSON.parse(buildJson(state, note));
    expect(json.items.find((item: {key: string}) => item.key === key)).toMatchObject({ original: first, text: first, sources: [{ document: 'original', start: expect.any(Number), end: expect.any(Number) }] });
    expect(json.live_review.addenda).toHaveLength(2);
    expect(json.documents.find((doc: {id: string}) => doc.id === 'lab').text).toBeUndefined();
  });

  it('invalidates an entire group when another source adds evidence, even for an identical result', () => {
    let state = current();
    let note = live(state);
    const conflict = note.liveReview!.conflicts[0]!;
    state = setItemReviewed(state, note, conflict.itemKeys[0]!);
    const ordinaryItem = note.items.find(candidate => candidate.raw === ordinary)!;
    state = setItemReviewed(state, live(state), ordinaryItem.key);
    state = upsertDoc(state, makeDoc({ id: 'new-lab', name: 'Otra fuente', kind: 'pdf', text: second }));
    note = live(state);
    expect(note.liveReview!.conflicts[0]!.points.find(point => point.value === '139')?.sourceNumbers).toEqual([2, 3]);
    expect(conflict.itemKeys.every(key => !note.liveReview!.items[key]!.reviewed)).toBe(true);
    expect(note.liveReview!.items[ordinaryItem.key]!.reviewed).toBe(true);
    expect(planFieldApplication(note, fields, labels.sections, { reviewedOnly: true }).collections).toEqual({});
  });

  it('keeps a different time and a prior document outside the current conflict', () => {
    let state = current();
    state = upsertDoc(state, makeDoc({ id: 'later', name: 'Posterior', kind: 'pdf', text: 'Sodio 142 mmol/L a las 11:15.' }));
    state = upsertDoc(state, makeDoc({ id: 'prior', name: 'Previo', kind: 'pdf', scope: 'prior', text: 'Sodio 150 mmol/L a las 10:15.' }));
    const note = live(state);
    expect(note.liveReview!.conflicts).toHaveLength(1);
    expect(note.liveReview!.conflicts[0]!.points.map(point => point.value)).toEqual(['134', '139']);
  });

  it('protects conflicting medication and allergy literals using the canonical flags and keeps their normal destinations', () => {
    let state = [
      makeDoc({ id: 'm1', name: 'A', kind: 'pdf', text: 'Tratamiento habitual: metformina 850 mg c/12h\nAlergias: penicilina' }),
      makeDoc({ id: 'm2', name: 'B', kind: 'pdf', text: 'Tratamiento habitual: metformina 1000 mg c/12h\nAlergias: sin alergias medicamentosas conocidas' }),
    ].reduce(upsertDoc, emptyState());
    let note = live(state);
    const groups = note.liveReview!.conflicts.filter(conflict => conflict.kind === 'clinical');
    expect(groups.map(group => group.section).sort()).toEqual(['allergies', 'meds']);
    const literals = groups.flatMap(group => group.points.map(point => point.literal));
    for (const group of groups) {
      const key = group.itemKeys[0]!;
      expect(setOverride(state, key, { deleted: true, section: 'hpi', text: 'Alterado' }, note)).toBe(state);
      state = setOverride(state, key, { deleted: true, section: 'hpi', text: 'Alterado' });
      note = live(state);
      expect(note.items.find(item => item.key === key)?.text).toBe(group.points[0]?.literal);
      state = setItemReviewed(state, note, key);
    }
    note = live(state);
    expect(note.removedItems).toEqual([]);
    const { next, collections } = planFieldApplication(note, fields, labels.sections, { reviewedOnly: true });
    expect(next.allergies).toContain('penicilina');
    expect(next.allergies).toContain('sin alergias medicamentosas conocidas');
    expect(next.meds).toContain('metformina 850 mg c/12h');
    expect(next.meds).toContain('metformina 1000 mg c/12h');
    expect(next.hpi).toBe('');
    expect(collections).toEqual({});
    const report = buildReport('emergency', note, labels, state, { reviewedOnly: true }).text;
    for (const literal of literals) expect(report).toContain(literal);
    expect(report).toContain(labels.discrepancy);
    expect(report).toContain('Fuente 1');
    expect(report).toContain('Fuente 2');
  });
});
