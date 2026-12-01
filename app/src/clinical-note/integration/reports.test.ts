import { describe, expect, it } from 'vitest';
import { CASES } from './__fixtures__/corpus';
import { emptyState, integrate, makeDoc, setOverride, upsertDoc } from './engine';
import { buildJson, buildReport, planFieldApplication, REPORT_KINDS, type ReportLabels } from './reports';
import { SECTIONS, type Section } from './terms';

const sections = Object.fromEntries(SECTIONS.map(section => [section, section.toUpperCase()])) as Record<Section, string>;
const labels: ReportLabels = {
  title: { emergency: 'URGENCIAS', evolution: 'EVOLUCION', discharge: 'ALTA', transfer: 'TRASLADO' }, sections,
  groups: { history: 'HISTORICO', episode: 'EPISODIO', prior: 'PREVIOS', unassigned: 'SIN CLASIFICAR' }, notDocumented: 'NO DOCUMENTADO',
};
const stateOf = (id: string) => CASES.find(testCase => testCase.id.startsWith(id))!.docs.reduce(upsertDoc, emptyState());

describe('reports', () => {
  it('every line of every report is an item text: nothing is generated', () => {
    for (const testCase of CASES) {
      const state = testCase.docs.reduce(upsertDoc, emptyState());
      const note = integrate(state);
      const texts = new Set(note.items.map(item => item.text.trim().replace(/\n+/g, ' ')));
      for (const kind of REPORT_KINDS) {
        const lines = buildReport(kind, note, labels, state).text.split('\n').filter(line => line.startsWith('- ')).map(line => line.slice(2));
        for (const line of lines) expect(texts.has(line), `${testCase.id}/${kind}: ${line}`).toBe(true);
      }
    }
  });

  it('separates history, current episode and earlier reports, and lists absent sections as not documented', () => {
    const state = stateOf('C');
    const report = buildReport('emergency', integrate(state), labels, state);
    expect(report.text).toContain('EPISODIO');
    expect(report.text).toContain('PREVIOS');
    expect(report.text).toMatch(/laboratorio previo · 2026-11-05/);
    expect(report.text).toContain('NO DOCUMENTADO:');
    expect(report.missing).toContain('exam');
    expect(report.text).not.toMatch(/normal/i);
  });

  it('uses the clinician corrections and omits deleted items', () => {
    let state = stateOf('J');
    const note = integrate(state);
    const plan = note.items.find(item => item.section === 'plan')!;
    const exam = note.items.find(item => item.section === 'exam')!;
    state = setOverride(setOverride(state, plan.key, { text: 'serial troponins, reevaluación a las 3 h' }), exam.key, { deleted: true });
    const report = buildReport('transfer', integrate(state), labels, state).text;
    expect(report).toContain('serial troponins, reevaluación a las 3 h');
    expect(report).not.toContain('lungs clear');
  });

  it('builds four different reports from the same note', () => {
    const state = stateOf('A');
    const note = integrate(state);
    const texts = REPORT_KINDS.map(kind => buildReport(kind, note, labels, state).text);
    expect(new Set(texts).size).toBe(4);
    expect(buildReport('evolution', note, labels, state).text).not.toContain('FAMILIAR');
  });

  it('exports traceable JSON without the source text unless asked', () => {
    const state = stateOf('A');
    const note = integrate(state);
    const plain = JSON.parse(buildJson(state, note));
    expect(plain.clinical_status).toBe('CLINICALLY_PENDING');
    expect(plain.documents[0].text).toBeUndefined();
    expect(plain.items.every((item: { sources: unknown[] }) => item.sources.length > 0)).toBe(true);
    expect(JSON.parse(buildJson(state, note, { includeSourceText: true })).documents[0].text).toBe(state.docs[0]!.text);
  });

  it('applies to the note fields without overwriting, duplicating or using earlier reports', () => {
    const state = ['C', 'D'].map(stateOf).reduce((acc, next) => ({ ...acc, docs: [...acc.docs, ...next.docs.map(doc => ({ ...doc, id: `${doc.id}x` }))] }), emptyState());
    const note = integrate(state);
    const empty = { chief: '', hpi: '', pmh: '', meds: 'ya escrito por el médico', allergies: '', exam: '', problems: '', plan: '' };
    const first = planFieldApplication(note, empty, sections);
    expect(first.next.meds.startsWith('ya escrito por el médico')).toBe(true);
    expect(first.next.meds).toContain('metformina 850 mg c/12h');
    expect(first.next.meds).not.toContain('Se administró');
    const second = planFieldApplication(note, first.next, sections);
    expect(second.next).toEqual(first.next);
    expect(first.next.exam + first.next.hpi).not.toContain('Hb 13,0');
  });
});

describe('document with a scan', () => {
  it('stays out of every report', () => {
    const state = upsertDoc(emptyState(), makeDoc({ id: 's', name: 'scan', kind: 'pdf', text: '', scanned: true }));
    expect(buildReport('emergency', integrate(state), labels, state).text).not.toContain('- ');
  });
});
