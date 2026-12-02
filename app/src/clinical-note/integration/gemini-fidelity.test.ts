// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { planFinalReplace, structureText } from '../textStructuring';
import bank from './__fixtures__/gemini-fidelity-20261202.json';
import { emptyState, integrate, makeDoc, sourceContext, suggestScope, upsertDoc, type IntegratedNote } from './engine';
import { ingestFile } from './ingest';

function fixture(id: string) {
  const match = bank.casos_residuales.find(entry => entry.id === id);
  if (!match) throw new Error(`Missing Gemini fixture ${id}`);
  return match;
}

async function importText(id: string) {
  const { entrada_integra_sintetica: inputs } = fixture(id);
  let state = emptyState();
  for (const input of inputs) {
    const file = new File([input.texto_integro], `${input.doc_id}.txt`, { type: 'text/plain' });
    const parsed = await ingestFile(file, new AbortController().signal);
    if (parsed.status !== 'ok') throw new Error(`${input.doc_id}: expected textual input, got ${parsed.status}`);
    const scope = suggestScope(state, parsed.doc);
    state = upsertDoc(state, { ...parsed.doc, id: input.doc_id, scope });
    expect(parsed.doc.text).toBe(input.texto_integro);
  }

  const note = integrate(state);
  expect(note.blocking).toBe(false);
  for (const item of note.items) {
    expect(item.text).toBe(item.raw);
    expect(item.sources.length).toBeGreaterThan(0);
    for (const source of item.sources) {
      expect(sourceContext(state, source)?.quote).toBe(item.raw);
    }
  }
  return { state, note };
}

function itemContaining(note: IntegratedNote, quote: string) {
  return note.items.find(item => item.raw.includes(quote));
}

function parseText(text: string) {
  return integrate(upsertDoc(emptyState(), makeDoc({ id: 'synthetic', name: 'synthetic.txt', kind: 'text', text })));
}

describe('Gemini synthetic clinical note fidelity, 2026-12-02', () => {
  it('FID-01 keeps affirmations, explicit absences and unassessed findings distinct', async () => {
    const { note } = await importText('FID-01');
    expect(itemContaining(note, 'mareo de inicio matutino')).toMatchObject({ section: 'chief', negated: false });
    expect(itemContaining(note, 'niega dolor toracico y disnea, pero refiere palpitaciones breves en reposo.')?.negations)
      .toEqual(expect.arrayContaining(['dolor toracico', 'disnea']));
    expect(itemContaining(note, 'Niega fiebre.')?.negations).toContain('fiebre');
    expect(itemContaining(note, 'sin alergias medicamentosas conocidas.')?.allergy?.polarity).toBe('none');
    expect(note.missing).toEqual(expect.arrayContaining(['exam', 'pmh', 'meds']));
    expect(itemContaining(note, 'Exploracion neurologica focal: no explorada en triaje.')?.negations)
      .not.toContain('exploracion neurologica focal');
    const palpitations = itemContaining(note, 'palpitaciones breves en reposo');
    expect(palpitations?.section).toBe('hpi');
    expect(palpitations?.negations).not.toContainEqual(expect.stringContaining('palpitaciones'));
  });

  it('FID-02 separates remote history, surgery and symptoms today without headings', async () => {
    const { note } = await importText('FID-02');
    expect(note.missing).toContain('allergies');
    expect(itemContaining(note, 'Niega perdida de consciencia.')?.negations).toContain('perdida de consciencia');
    expect.soft(itemContaining(note, 'episodios previos de cefalea en 2021 estudiados y resueltos'))
      .toMatchObject({ section: 'pmh', guessed: true });
    const surgery = itemContaining(note, 'intervencion quirurgica abdominal en 2019 sin secuelas.');
    expect.soft(surgery?.section).toMatch(/^(pmh|pmh_surgical)$/);
    expect(surgery?.negations).toContain('secuelas');
    expect.soft(itemContaining(note, 'cefalea de caracteristicas distintas desde hace unas horas y vision borrosa transitoria.'))
      .toMatchObject({ section: 'hpi', guessed: true, negated: false });
    expect.soft(itemContaining(note, 'No consta hora exacta de inicio de la vision borrosa.'))
      .toMatchObject({ negations: [] });
  });

  it('FID-03 separates home medications, administered treatment and discharge text without inventing doses', async () => {
    const { note } = await importText('FID-03');
    const habitual = itemContaining(note, 'antihipertensivo oral habitual (pauta no consta en este documento)');
    const gastric = itemContaining(note, 'protector gastrico habitual.');
    const treatment = itemContaining(note, 'analgesico sintetico de rescate y sueroterapia de reposicion (sin pauta domiciliaria).');
    const discharge = itemContaining(note, 'no consta modificacion de la medicacion habitual');
    const observations = itemContaining(note, 'se entrega hoja de observaciones generales.');
    expect(note.missing).toContain('allergies');
    expect(note.items.every(item => !item.med?.dose && !item.med?.freq)).toBe(true);
    expect.soft(habitual?.section).toBe('meds');
    expect.soft(gastric?.section).toBe('meds');
    expect.soft(habitual?.med?.status).not.toBe('prescribed');
    expect.soft(treatment?.section).toMatch(/^(treatments_given|evolution)$/);
    expect.soft(discharge).toMatchObject({ section: 'plan', negations: [] });
    expect.soft(observations?.section).toBe('plan');
  });

  it('FID-04 keeps print, collection, historical ECG and untimed evolution separate', async () => {
    const { note } = await importText('FID-04');
    expect(itemContaining(note, 'Fecha de impresion del documento: 02/12/2026 12:00'))
      .toMatchObject({ date: '2026-12-02', time: '12:00' });
    const marker = itemContaining(note, 'marcador sintetico A dentro de referencia local (muestra 2026-11-30 07:45)');
    const ecg = itemContaining(note, 'Electrocardiograma previo de 14/05/2024 sin alteraciones descritas.');
    expect(marker).toMatchObject({ date: '2026-11-30', time: '07:45' });
    expect.soft(ecg?.key).not.toBe(marker?.key);
    expect.soft(ecg).toMatchObject({ date: '2024-05-14', time: null });
    expect.soft(itemContaining(note, 'paciente refiere mejoria subjetiva tras observacion (hora no registrada).'))
      .toMatchObject({ section: 'evolution', time: null });
  });

  it('FID-05 joins repeated tests in order and keeps Evolution and Plan pending when a structured plan is active', () => {
    const text = fixture('FID-05').entrada_integra_sintetica[0]!.texto_integro;
    const sections = structureText(text);
    expect(sections.map(section => section.raw).join('')).toBe(text);
    expect(sections.filter(section => !section.body && section.heading).map(section => section.field)).toEqual(['evolution', 'plan']);

    const current = { tests: 'prueba previa sintética', evolution: 'evolución previa sintética', plan: 'plan estructurado sintético' };
    const plan = planFinalReplace(text, current, undefined, { planLocked: true });
    expect(plan.next).toEqual({
      tests: [
        'Bloque 1 sintetico: radiografia de torax sin consolidaciones visibles.',
        'Bloque 2 sintetico: control analitico basico pendiente de validacion.',
      ].join('\n'),
      evolution: current.evolution,
      plan: current.plan,
    });
    expect(plan.changed).toEqual(['tests']);
    expect(plan.emptyFields).toEqual([]);
    expect(plan.blockedFields).toEqual(['evolution', 'plan']);
    expect(sections.find(section => section.field === 'evolution' && section.include)?.body)
      .toBe('08:15 · Situacion estable en sala de observacion.');
    expect(sections.find(section => section.field === 'plan' && section.include)?.body)
      .toBe('Revisar resultado pendiente y reevaluar situacion clinica antes de decidir destino.');
  });

  it('FID-06 partial: preserves every transcribed row including illegibility, without turning it into a result', async () => {
    // The fixture supplies a text transcription. It cannot exercise extraction from scan pixels.
    const { note } = await importText('FID-06');
    for (const row of fixture('FID-06').fragmentos_literales) {
      const match = note.items.filter(item => item.raw === row);
      expect(match).toHaveLength(1);
      expect(match[0]?.facts).toEqual([]);
    }
    const header = '| Parametro sintetico | Resultado | Unidad | Comentario |';
    expect(note.items.find(item => item.raw === header)?.sources).toHaveLength(2);
    expect(note.flags).toContainEqual(expect.objectContaining({ code: 'doubtful_text', docIds: ['FID06_D1_SCAN'] }));
  });

  it.todo('FID-06 blocked: the original two scanned pages are needed for OCR agreement, row reconstruction and field confirmation');

  it('FID-07 keeps both timestamped sources and flags a possible unresolved discrepancy', async () => {
    const { note } = await importText('FID-07');
    const earlier = itemContaining(note, 'impresion inicial en cabecera sin signos de derrame pleural; paciente asintomatico en reposo.');
    const later = itemContaining(note, 'estudio de imagen toracica muestra pequeno derrame pleural bilateral.');
    expect(earlier).toMatchObject({
      section: 'evolution', time: '09:30', docId: 'FID07_D1', superseded: null,
    });
    expect(later).toMatchObject({
      section: 'other_tests', time: '10:15', docId: 'FID07_D2', superseded: null,
    });
    expect(itemContaining(note, 'No consta comparacion con estudios previos.')).toMatchObject({ docId: 'FID07_D2' });
    expect.soft(note.flags).toContainEqual(expect.objectContaining({
      code: 'negation_contradiction',
      docIds: expect.arrayContaining(['FID07_D1', 'FID07_D2']),
      itemKeys: expect.arrayContaining([earlier?.key, later?.key]),
      acknowledged: false,
    }));
  });

  it('FID-08 keeps mixed-language facts literal and flags the unsupported French passage', async () => {
    const { note } = await importText('FID-08');
    const motive = itemContaining(note, 'dor abdominal ligeira sem febre desde ayer por la tarde.');
    expect(motive).toMatchObject({ section: 'chief', docId: 'FID08_D1_ES_PT' });
    expect(motive?.negations).toContainEqual(expect.stringMatching(/^febre\b/));
    expect(itemContaining(note, 'analitica basica sin alteraciones relevantes')?.negations).toContain('alteraciones relevantes');
    expect(itemContaining(note, 'ecografia no realizada.')).toMatchObject({ negations: [], facts: [] });
    expect.soft(itemContaining(note, 'Prior visit reported mild fatigue')?.section).toMatch(/^(pmh|assessment)$/);
    expect.soft(itemContaining(note, 'no known allergies.')).toMatchObject({
      section: 'allergies', allergy: { polarity: 'none' },
    });
    expect.soft(note.missing).not.toContain('allergies');
    expect(itemContaining(note, "Remarque (FR - langue non prise en charge pour l'importation automatique): suivi externe recommande sans changement documente."))
      .toMatchObject({ section: 'unassigned', docId: 'FID08_D2_EN_FR' });
    expect(note.flags).toContainEqual(expect.objectContaining({
      code: 'unsupported_language', docIds: ['FID08_D2_EN_FR'], params: { language: 'fr', status: 'unsupported' },
    }));
  });

  it('leaves quoted history and a denied administration unclassified', () => {
    const note = parseText([
      'La familia pregunta por un antecedente de cefalea y comenta que acude hoy por otra consulta.',
      'Durante la estancia en urgencias no se administro analgesico.',
    ].join('\n'));
    expect(note.items.map(item => item.section)).toEqual(['unassigned', 'unassigned']);
    expect(note.meds).toEqual([]);
  });

  it('keeps a comparator ECG date separate from the date of the current trace', () => {
    const currentTrace = 'Sin cambios respecto al electrocardiograma previo de 14/05/2024.';
    const note = parseText(`Fecha: 2026-12-02 12:00\nECG: ${currentTrace}`);
    expect(itemContaining(note, currentTrace)).toMatchObject({ section: 'ecg', date: '2026-12-02', time: '12:00' });
  });

  it('keeps a date of printing visible without assigning it to an undated test', () => {
    const note = parseText('Fecha de impresión: 02/12/2026 12:00\nPruebas: marcador sintetico sin fecha.');
    expect(itemContaining(note, 'Fecha de impresión: 02/12/2026 12:00')).toMatchObject({ date: '2026-12-02', time: '12:00' });
    expect(itemContaining(note, 'marcador sintetico sin fecha.')).toMatchObject({ section: 'other_tests', date: null, time: null });
  });

  it('keeps an explicit ECG time when only the symptom onset time is unknown', () => {
    const trace = '02/12/2026 09:10. Hora no registrada del inicio de los síntomas.';
    const note = parseText(`Fecha: 02/12/2026 11:00\nECG: ${trace}`);
    expect(itemContaining(note, trace)).toMatchObject({ section: 'ecg', date: '2026-12-02', time: '09:10' });
  });

  it('keeps an explicitly undocumented test time out of the item, lab fact and series', () => {
    const test = 'Troponina 25 ng/L, hora no registrada.';
    const report = `Extracción 01/12/2026 10:30\nPruebas complementarias:\n${test}`;
    const note = parseText(report);
    const item = itemContaining(note, test);
    expect(item).toMatchObject({ section: 'labs', date: '2026-12-01', time: null });
    expect.soft(item?.facts).toContainEqual(expect.objectContaining({ key: 'tn', value: '25', date: '2026-12-01', time: null }));
    const series = parseText(`${report}\nTroponina 24 ng/L.`).series.find(entry => entry.key === 'tn');
    expect(series?.points).toEqual(expect.arrayContaining([
      expect.objectContaining({ value: '25', date: '2026-12-01', time: null }),
      expect.objectContaining({ value: '24', date: '2026-12-01', time: '10:30' }),
    ]));
  });

  it('keeps an adjacent unknown-time sentence attached to the ECG in supplementary tests', () => {
    const trace = 'ECG regular 70 lpm. Hora no registrada.';
    const text = `Fecha: 02/12/2026 11:00\nPruebas complementarias: ${trace}`;
    const note = parseText(text);
    const item = itemContaining(note, 'ECG regular 70 lpm.');
    expect(item).toMatchObject({ section: 'ecg', raw: trace, time: null, start: text.indexOf(trace), end: text.length });
  });

  it.each(['no se observa derrame pleural.', 'No consta derrame pleural.', 'No se documenta derrame pleural.'])(
    'does not infer an affirmation from «%s» in the second report', async (line) => {
      const { state } = await importText('FID-07');
      const second = state.docs[1]!;
      const revised = {
        ...second,
        text: second.text.replace('estudio de imagen toracica muestra pequeno derrame pleural bilateral.', line),
      };
      const note = integrate(upsertDoc(state, revised));
      expect(note.flags.some(flag => flag.code === 'negation_contradiction')).toBe(false);
    },
  );
});
