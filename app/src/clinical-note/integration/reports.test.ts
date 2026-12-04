import { describe, expect, it } from 'vitest';
import { CASES } from './__fixtures__/corpus';
import { emptyState, integrate, makeDoc, setOverride, sourceContext, upsertDoc } from './engine';
import { buildJson, buildReport, planFieldApplication, reconcileIntegratedCollections, REPORT_KINDS, type ReportLabels } from './reports';
import { rewriteFinalDocumentFields, type FinalDocumentCollections } from '../finalDocument';
import { SECTIONS, type Section } from './terms';

const sections = Object.fromEntries(SECTIONS.map(section => [section, section.toUpperCase()])) as Record<Section, string>;
const labels: ReportLabels = {
  title: { emergency: 'URGENCIAS', evolution: 'EVOLUCION', discharge: 'ALTA', transfer: 'TRASLADO' }, sections,
  groups: { history: 'HISTORICO', episode: 'EPISODIO', prior: 'PREVIOS', unassigned: 'SIN CLASIFICAR' }, notDocumented: 'NO DOCUMENTADO',
};
const stateOf = (id: string) => CASES.find(testCase => testCase.id.startsWith(id))!.docs.reduce(upsertDoc, emptyState());

describe('reports', () => {
  it('A01 routes an explicit change during observation to the current timeline with its literal source', () => {
    const event = 'Dos horas después, durante la observación en urgencias, refiere que la tos ha cedido.';
    const doc = makeDoc({ id: 'A', name: 'A', kind: 'paste', docTime: '10:15', text: `Acude hoy por tos.\n${event}` });
    const state = upsertDoc(emptyState(), doc);
    const note = integrate(state, { quickPasteId: doc.id });
    const item = note.items.find(candidate => candidate.raw === event)!;
    expect(item).toMatchObject({ section: 'evolution', scope: 'current', time: null });
    expect(sourceContext(state, item.sources[0]!)).toMatchObject({ docName: 'A', quote: event });
    const fields = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
    const transfer = planFieldApplication(note, fields, sections);
    expect(transfer.next.hpi).toBe('Acude hoy por tos.');
    expect(Object.values(transfer.collections)).toEqual([
      { bucket: 'timeline', item: { event, source: `integration:${item.key}`, time_label: '' } },
    ]);
    const report = buildReport('evolution', note, labels, state);
    expect(report.text).toContain(event);
    expect(report.missing).not.toContain('evolution');
    expect(JSON.parse(buildJson(state, note)).items).toContainEqual(expect.objectContaining({ original: event, section: 'evolution' }));

    const prior = upsertDoc(emptyState(), { ...doc, scope: 'prior' });
    const priorNote = integrate(prior, { quickPasteId: doc.id });
    expect(Object.values(planFieldApplication(priorNote, fields, sections).collections)).toEqual([]);
    expect(buildReport('evolution', priorNote, labels, prior).missing).toContain('evolution');
  });

  it.each([
    ['paste', 'Dos horas después, durante la observación en urgencias, refiere que el dolor abdominal ha mejorado.'],
    ['text', '30 minutos más tarde, en la reevaluación en urgencias, el dolor abdominal ha mejorado.'],
    ['pdf', 'Dos horas después, durante la observación en urgencias, el dolor abdominal no ha mejorado.'],
    ['text', 'Tras dos horas de observación en urgencias, la disnea ha mejorado.'],
    ['pdf', 'Tras 30 minutos de observación en urgencias, la disnea no ha mejorado.'],
  ] as const)('A01 routes a documented change from %s with its source and no inferred time', (kind, event) => {
    const doc = makeDoc({ id: 'B', name: 'B', kind, docTime: '10:15', text: `Acude hoy por dolor abdominal.\n${event}` });
    const state = { ...upsertDoc(emptyState(), doc), confirmedDocIds: [doc.id] };
    const note = integrate(state, kind === 'paste' ? { quickPasteId: doc.id } : {});
    const item = note.items.find(candidate => candidate.raw === event)!;
    expect(item).toMatchObject({ section: 'evolution', scope: 'current', time: null });
    expect(sourceContext(state, item.sources[0]!)).toMatchObject({ docName: 'B', quote: event });
    expect(buildReport('evolution', note, labels, state).text).toContain(event);
    const prior = { ...state, docs: [{ ...doc, scope: 'prior' as const }] };
    expect(integrate(prior).items.some(candidate => candidate.section === 'evolution')).toBe(false);
  });

  it.each([
    'Dos horas después, durante la observación en urgencias, valorar si el dolor abdominal ha mejorado.',
    'Dos horas después, durante la observación en urgencias de la visita previa, el dolor abdominal ha mejorado.',
    'Dos horas después, durante la observación en urgencias, el médico pregunta si ha mejorado.',
    'Dos horas después, durante la observación en urgencias, el padre ha cedido.',
    'Dos horas después, durante la observación en urgencias, el conflicto familiar ha mejorado.',
    'Dos horas después, durante la observación en urgencias, el dolor del padre ha mejorado.',
    'Tras dos horas de observación en urgencias, la disnea quizá ha mejorado.',
    'Aquellas horas después, durante la observación en urgencias, el dolor abdominal ha mejorado.',
  ])('A01 leaves prospective or ambiguous statements out of evolution: %s', text => {
    const doc = makeDoc({ id: 'B', name: 'B', kind: 'pdf', text });
    const state = { ...upsertDoc(emptyState(), doc), confirmedDocIds: [doc.id] };
    expect(integrate(state).items.some(item => item.section === 'evolution')).toBe(false);
  });

  it('A01 preserves the explicitly selected plan heading in a current report', () => {
    const event = 'Dos horas después, durante la observación en urgencias, el dolor abdominal ha mejorado.';
    const doc = makeDoc({ id: 'B', name: 'B', kind: 'pdf', text: `Plan:\n${event}` });
    const note = integrate(upsertDoc(emptyState(), doc));
    expect(note.items.find(item => item.raw === event)).toMatchObject({ section: 'plan' });
  });

  it.each([
    'Refiere tos desde hace dos horas, antes de acudir.',
    'Dos horas después del inicio de la tos, refiere disnea antes de acudir.',
  ])('A01 keeps pre-arrival symptoms out of the timeline: %s', text => {
    const doc = makeDoc({ id: 'A', name: 'A', kind: 'paste', text });
    const note = integrate(upsertDoc(emptyState(), doc), { quickPasteId: doc.id });
    expect(note.items).toMatchObject([{ section: 'hpi', raw: text }]);
  });

  it('keeps the written episode timestamp reviewable and distinct from the sample time', () => {
    // Original synthetic documentary report, including its CRLF and final newline.
    const text = [
      'INFORME SINTETICO WORK LOOP - NO USO ASISTENCIAL',
      'Fecha del episodio: 03/12/2026 10:15',
      'Motivo de consulta: evaluacion de importacion documental.',
      'Historia: niega dolor torácico. No se registran datos personales.',
      'Antecedentes personales: antecedente sintetico, fecha 01/12/2026.',
      'Alergias: no constan en el informe previo; pendientes de confirmar.',
      'Medicación habitual: no documentada; no afirmar ausencia.',
      'Exploración física: datos no aportados.',
      'Constantes vitales: frecuencia cardiaca 80 lpm; temperatura 36.5 C.',
      'Analítica: sodio 140 mmol/L, muestra del 03/12/2026 09:50.',
      'Valoración médica: incertidumbre sintetica; sin diagnostico confirmado.',
      'Tratamientos administrados: no documentados.',
      'Evolución: pendiente de reevaluacion.',
      'Plan: revisar el texto original; sin recomendaciones terapeuticas.',
      '',
    ].join('\r\n');
    const header = 'Fecha del episodio: 03/12/2026 10:15';
    const doc = makeDoc({ id: 'synthetic', name: 'Informe sintético', kind: 'text', text });
    const state = upsertDoc(emptyState(), doc);
    const note = integrate(state);
    const item = note.items.find(candidate => candidate.raw === header)!;
    const start = text.indexOf(header);
    expect(item).toMatchObject({
      section: 'unassigned', guessed: false, text: header, date: '2026-12-03', time: '10:15',
      facts: [], med: null, allergy: null, sources: [{ docId: doc.id, start, end: start + header.length }],
    });
    expect(sourceContext(state, item.sources[0]!)).toMatchObject({ docName: doc.name, quote: header });
    const lab = note.items.find(candidate => candidate.section === 'labs' && candidate.raw.includes('140 mmol/L'));
    expect(lab).toMatchObject({ time: '09:50', facts: [expect.objectContaining({ value: '140', time: '09:50' })] });
    const history = note.items.find(candidate => candidate.raw.startsWith('Historia: niega'))!;
    const reviewedState = setOverride(state, history.key, { section: 'hpi' });
    const reviewed = integrate(reviewedState);
    const trace = JSON.parse(buildJson(reviewedState, reviewed));
    expect(trace.items.filter((entry: { original: string }) => entry.original === header)).toMatchObject([{
      text: header, section: 'unassigned', sources: [{ document: doc.id, start, end: start + header.length }],
    }]);
    expect(trace.documents[0].text).toBeUndefined();
    const report = buildReport('emergency', reviewed, labels, reviewedState);
    expect(report.text.match(/10:15/g)).toHaveLength(1);
    expect(report.text).toContain(`- ${header}`);
    expect(report.text).toContain('sodio 140 mmol/L, muestra del 03/12/2026 09:50.');
    const fields = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
    const applied = planFieldApplication(reviewed, fields, sections);
    expect(applied.next.hpi).toContain(history.raw);
    expect(applied.noTarget).toContain(item.key);
    expect(Object.values(applied.next).join('\n')).not.toContain(header);
  });

  it.each([
    ['Data do episódio：03/12/2026 10:15 h', '10:15'],
    ['Date of the episode: 2026-12-03 - 10:15', '10:15'],
    ['Fecha del episodio: 03/12/2026 h 10:15.', '10:15'],
    ['Fecha del episodio: 03/12/2026', null],
  ])('keeps the literal header %s with only its written time', (header, time) => {
    const text = `${header}\nAnalítica: sodio 140 mmol/L, extracción 03/12/2026 09:50.`;
    const doc = makeDoc({ id: 'source', name: 'source', kind: 'text', text });
    expect(doc.docTime).toBe('09:50');
    const note = integrate(upsertDoc(emptyState(), doc));
    expect(note.items.find(item => item.raw === header)).toMatchObject({ section: 'unassigned', time });
  });

  it('preserves a time written with an attached hour suffix without borrowing the document time', () => {
    const header = 'Fecha del episodio: 03/12/2026 10:15h';
    const doc = makeDoc({ id: 'source', name: 'source', kind: 'text', text: `${header}\nFecha de extracción: 03/12/2026 09:50` });
    const state = upsertDoc(emptyState(), doc);
    const note = integrate(state);
    expect(note.items.find(item => item.raw === header)).toMatchObject({ section: 'unassigned', time: null });
    const report = buildReport('emergency', note, labels, state);
    expect(doc.docTime).toBe('09:50');
    expect(report.text).toContain(`- ${header}`);
    expect(report.text).not.toContain('09:50');
  });

  it('keeps other document dates as context and excludes identifying or unexpected numeric text', () => {
    const text = [
      'Fecha de nacimiento: 01/01/1990', 'Fecha: 03/12/2026 10:15',
      'Fecha del episodio: 03/12/2026 10:15 123456', 'Fecha de extracción: 03/12/2026 09:50',
      'Analítica: sodio 140 mmol/L.',
    ].join('\n');
    const state = upsertDoc(emptyState(), makeDoc({ id: 'lab', name: 'lab', kind: 'text', text }));
    const note = integrate(state);
    expect(note.items.map(item => item.raw)).toEqual(['sodio 140 mmol/L.']);
    expect(note.items[0]?.time).toBe('09:50');
    expect(buildReport('emergency', note, labels, state).text).not.toMatch(/10:15|1990|123456/);
  });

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

  it('reconciles only its own current collection rows and protects other contributions and later edits', () => {
    const fields = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
    const current = makeDoc({ id: 'new', name: 'synthetic.txt', kind: 'text', text: 'Analítica: Hb 13 g/dL\nEvolución: control sintético' });
    const previous = makeDoc({ id: 'old', name: 'previous.txt', kind: 'text', scope: 'prior', text: 'Analítica: Hb 9 g/dL\nEvolución: texto del episodio previo' });
    const state = [current, previous].reduce(upsertDoc, emptyState());
    const integrated = integrate(state);
    const desired = planFieldApplication(integrated, fields, sections).collections;
    const baseline: FinalDocumentCollections = {
      reports: { laboratory: [], blood_gas: [], ecg: [], imaging: [], microbiology: [], other: [] },
      timeline: [{ time_label: '', event: 'evento independiente', source: 'external-source' }],
    };
    const first = reconcileIntegratedCollections(baseline, {}, desired);
    expect(first.next.reports.laboratory.map(row => row.official_report)).toEqual(['Hb 13 g/dL']);
    expect(first.next.timeline.map(row => row.event)).toEqual(['evento independiente', 'control sintético']);
    const repeat = reconcileIntegratedCollections(first.next, first.snapshot, desired);
    expect(repeat.changed).toBe(false);
    expect(repeat.alreadyPresent).toHaveLength(2);

    const withFinal = rewriteFinalDocumentFields(first.next, { tests: 'prueba independiente', evolution: 'evolución independiente' }, ['tests', 'evolution']);
    const labKey = integrated.items.find(item => item.docId === 'new' && item.section === 'labs')!.key;
    const corrected = planFieldApplication(integrate(setOverride(state, labKey, { text: 'Hb 12,8 g/dL' })), fields, sections).collections;
    const updated = reconcileIntegratedCollections(withFinal, first.snapshot, corrected);
    expect(updated.updated).toBe(1);
    expect(updated.next.reports.laboratory.map(row => row.official_report)).toEqual(['Hb 12,8 g/dL']);
    expect(updated.next.reports.other).toEqual(withFinal.reports.other);

    const nowPrior = integrate({ ...state, docs: state.docs.map(doc => ({ ...doc, scope: 'prior' })) });
    const priorOnly = planFieldApplication(nowPrior, fields, sections);
    expect(priorOnly.collections).toEqual({});
    const cleared = reconcileIntegratedCollections(updated.next, updated.snapshot, priorOnly.collections);
    expect(cleared.removed).toBe(2);
    expect(cleared.next.reports.laboratory).toEqual([]);
    expect(cleared.next.reports.other).toEqual(withFinal.reports.other);
    expect(cleared.next.timeline.map(row => row.event)).toEqual(['evento independiente', 'evolución independiente']);

    const independent = structuredClone(first.next);
    independent.reports.laboratory[0]!.limitations.push('posterior revisión independiente');
    const protectedEdit = reconcileIntegratedCollections(independent, first.snapshot, corrected);
    expect(protectedEdit.changed).toBe(false);
    expect(protectedEdit.protectedKeys).toEqual([labKey]);
    expect(protectedEdit.next.reports.laboratory[0]).toEqual(independent.reports.laboratory[0]);

    // A mixed fragment containing a superseded result remains whole in the integrated report.
    const reissued = { ...integrated, replaced: [{ itemKey: labKey, factKey: 'hb', byDocId: 'corrected' }] };
    expect(planFieldApplication(reissued, fields, sections).noTarget).toContain(labKey);
    expect(planFieldApplication(reissued, fields, sections).collections[labKey]).toBeUndefined();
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
