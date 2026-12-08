/**
 * UX-PR220-01 (P1, Antigravity retest of 02c9162a) and Gemini FLX-01/02/04/05: ONE free-text entry for the episode feeds
 * read-only, traceable views of the same history in every tab and in plans, without copying, rewriting or confirming
 * anything, and without opening the HC→PLAN 0.2.0-draft contract. Fictitious data only.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import ClinicalNote from '../pages/ClinicalNote';
import { ClinicalNoteDraftProvider } from '../clinical-note/draft';
import ClinicalHistoryWorkspace from '../clinical-note/history/ClinicalHistoryWorkspace';
import { EpisodeHistoryPlanFacts } from '../clinical-note/history/EpisodeHistoryProjection';
import { renderAt } from './render';

const BATCH_1 = [
  'Varón de 64 años. Acude por disnea súbita de tres horas de evolución.',
  'Paciente con HTA y DM2 en tratamiento habitual con metformina 850 mg/12 h.',
  'Alergia a penicilina.',
  'Peso 78 kg.',
  'Analítica: Hb 13,8 g/dL. ECG: ritmo sinusal, sin alteraciones agudas.',
  'ClCr 44 mL/min. FGe 58 mL/min/1,73 m2 en informe previo.',
  'Iniciado O2 en cánula nasal 3 L/min, paracetamol 1 g EV.',
].join('\n');
const BATCH_2 = 'Nega alergia à dipirona.\nCorreção: peso real medido 80 kg (não 78 kg).';

const addBatch = (text: string) => {
  fireEvent.change(screen.getByTestId('hc-input'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('hc-add'));
};
const textOf = (testId: string) => screen.getByTestId(testId).textContent ?? '';

beforeAll(async () => { await i18n.changeLanguage('es'); });
afterEach(cleanup);

describe('UX-PR220-01 · single episode entry', () => {
  it('shows one free-text entry; the classical note tools are collapsed and subordinate', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    expect(screen.getAllByTestId('hc-input')).toHaveLength(1);
    expect(screen.getByTestId('note-classic-entry')).not.toHaveAttribute('open');
    expect(screen.getByTestId('note-advanced-text')).not.toHaveAttribute('open');
    expect(screen.queryByTestId('hc-projection')).toBeNull();
    // Antigravity A-04: the three disclosures are native <details>/<summary>; the browser exposes their expanded state
    // (Chromium AX tree: DisclosureTriangle, expanded true/false), so no aria-expanded attribute is added.
    const summaries = [screen.getByText('Detalles del episodio y avisos'), ...['note-classic-entry', 'note-advanced-text'].map(id => screen.getByTestId(id).querySelector(':scope > summary'))];
    for (const summary of summaries) {
      expect(summary?.tagName).toBe('SUMMARY');
      expect(summary?.parentElement?.tagName).toBe('DETAILS');
      expect(summary).not.toHaveAttribute('aria-expanded');
    }
  });

  it('projects the same history, read-only, into details, history, exam, tests, timeline and export without rewriting the note fields', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    addBatch(BATCH_1);
    addBatch(BATCH_2);

    // Critical data come before the ten sections (visible without scrolling).
    const recon = screen.getByTestId('hc-recon');
    expect(recon.compareDocumentPosition(screen.getByTestId('hc-section-identification')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(textOf('hc-projection-details')).toMatch(/64/);

    fireEvent.click(screen.getByTestId('note-tab-history'));
    const history = textOf('hc-projection-text');
    expect(history).toMatch(/disnea súbita/);
    expect(history).toMatch(/metformina 850 mg\/12 h/);
    expect(history).toMatch(/Alergia a penicilina/);
    // The specific denial stays a denial, never an allergy nor a global «no allergies».
    expect(history).toMatch(/Nega alergia à dipirona/);
    expect(screen.getByTestId('hc-projection-review')).toHaveTextContent('Pendiente de revisión médica');
    expect(screen.getByTestId('hc-projection-recon')).toHaveTextContent('1 dato(s) crítico(s)');
    // Nothing is copied into the classical note fields: the projection is not a second source.
    for (const field of screen.getAllByRole('textbox')) expect((field as HTMLTextAreaElement).value).toBe('');

    fireEvent.click(screen.getByTestId('note-tab-exam'));
    expect(textOf('hc-projection-text')).toMatch(/78 kg[^\n]*sustituido/);
    expect(textOf('hc-projection-text')).toMatch(/80 kg[^\n]*corrección pendiente/);

    fireEvent.click(screen.getByTestId('note-tab-mcdt'));
    const tests = textOf('hc-projection-text');
    expect(tests).toMatch(/Hb/);
    expect(tests).toMatch(/ECG/);
    // FLX-05: ClCr and indexed eGFR remain two different analytes; one is never turned into the other.
    expect(tests).toMatch(/44 mL\/min/);
    expect(tests).toMatch(/58 mL\/min\/1,73/);

    expect(textOf('hc-projection-timeline-text')).toMatch(/paracetamol 1 g EV/);

    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(textOf('hc-projection-export-text')).toMatch(/^1\. DATOS IDENTIFICATIVOS/);
    expect(textOf('hc-projection-export-text')).toMatch(/10\. PLAN/i);
    // Dictamen PR222 caso 06: the export tab says plainly that the history is not in the PDF/Word until it is used as report.
    expect(screen.getByTestId('hc-projection-export-not-exported')).toHaveTextContent('no está en el PDF ni en el Word');
    fireEvent.click(screen.getByTestId('note-tab-text'));
    fireEvent.click(screen.getByTestId('hc-recon-confirm-weight'));
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByTestId('hc-use-report'));
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-projection-export-not-exported')).toBeNull();
  });

  it('a confirmation or a new batch in the single entry is reflected everywhere; a later change invalidates the review', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    addBatch(BATCH_1);
    addBatch(BATCH_2);
    fireEvent.click(screen.getByTestId('hc-recon-confirm-weight'));
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByTestId('note-tab-exam'));
    expect(textOf('hc-projection-text')).toMatch(/80 kg[^\n]*valor vigente confirmado por el médico/);
    expect(screen.getByTestId('hc-projection')).toHaveAttribute('data-review', 'reviewed');
    expect(screen.queryByTestId('hc-projection-recon')).toBeNull();

    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch('Peso medido 82 kg.');
    fireEvent.click(screen.getByTestId('note-tab-exam'));
    expect(screen.getByTestId('hc-projection')).toHaveAttribute('data-review', 'invalidated');
    expect(screen.getByTestId('hc-projection-recon')).toBeInTheDocument();
    expect(textOf('hc-projection-text')).toMatch(/82 kg/);
  });
});

describe('UX-PR220-01 · plans read-only facts (contract 0.2.0-draft closed)', () => {
  const Harness = () => <ClinicalNoteDraftProvider><ClinicalHistoryWorkspace /><EpisodeHistoryPlanFacts /></ClinicalNoteDraftProvider>;

  it('lists the critical values with their state and keeps every calculation blocked, even after confirmation and review', () => {
    render(<Harness />);
    expect(screen.queryByTestId('hc-plan-facts')).toBeNull();
    addBatch(BATCH_1);
    addBatch(BATCH_2);
    const weight = within(screen.getByTestId('hc-plan-critical')).getByText(/^Peso/);
    expect(weight).toHaveTextContent('corrección pendiente de confirmar');
    expect(weight).toHaveTextContent('sustituido: 78');
    expect(weight.closest('li')).toHaveAttribute('data-state', 'correction_pending_review');
    const gate = screen.getByTestId('hc-plan-gate');
    expect(gate).toHaveAttribute('data-calculations-allowed', 'false');
    expect(gate).toHaveTextContent('sin revisión médica vigente');
    expect(gate).toHaveTextContent('datos críticos sin conciliar');
    expect(textOf('hc-plan-facts-text')).toMatch(/Nega alergia à dipirona/);

    fireEvent.click(screen.getByTestId('hc-recon-confirm-weight'));
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    const confirmed = within(screen.getByTestId('hc-plan-critical')).getByText(/^Peso/);
    expect(confirmed.closest('li')).toHaveAttribute('data-state', 'reconciled');
    expect(confirmed).toHaveTextContent('80');
    // Confirmation and review do not open the contract: the gate stays closed by design.
    expect(gate).toHaveAttribute('data-calculations-allowed', 'false');
    expect(gate).toHaveTextContent('contrato en borrador');
    expect(gate).not.toHaveTextContent('sin revisión médica vigente');
  });

  it('Antigravity UX-02 in the browser: after 78 → corrected 80 → weighed 82 and confirming 82, both 78 and 80 are listed as replaced', () => {
    render(<Harness />);
    addBatch('Varón de 70 años con TEP. Peso 78 kg.');
    addBatch('Corrección de peso: peso actual 80 kg.');
    addBatch('Nuevo pesaje confirmado: peso 82 kg.');
    expect(within(screen.getByTestId('hc-plan-critical')).getByText(/^Peso/)).toHaveTextContent('sustituido: 78');
    fireEvent.click(screen.getAllByTestId('hc-recon-confirm-weight').find(button => button.textContent?.includes('82'))!);
    const weight = within(screen.getByTestId('hc-plan-critical')).getByText(/^Peso/);
    expect(weight).toHaveTextContent('Peso: 82 · vigente confirmado · sustituido: 78, 80');
    expect(screen.getAllByTestId('hc-recon-superseded').map(node => node.textContent)).toEqual(['78 kg (sustituido)', '80 kg (sustituido)']);
    expect(screen.getByTestId('hc-plan-gate')).toHaveAttribute('data-calculations-allowed', 'false');
  });
});

describe('FLX-03 · treatment given after an inline laboratory label', () => {
  it('moves a treatment line out of the laboratory section and keeps real laboratory lines in it', async () => {
    const { buildClinicalHistory } = await import('../clinical-note/history/clinicalHistory');
    const { emptyState, makeDoc, upsertDoc } = await import('../clinical-note/integration/engine');
    const text = 'Analítica: Hb 13,8 g/dL.\nLeucocitos 12000 /µL\nIniciado O2 en cánula nasal 3 L/min, paracetamol 1 g EV.';
    const history = buildClinicalHistory(upsertDoc(emptyState(), makeDoc({ id: 'b1', name: '1', kind: 'paste', text })));
    expect(history.sections.evolution.map(entry => entry.text)).toEqual(['Iniciado O2 en cánula nasal 3 L/min, paracetamol 1 g EV.']);
    expect(history.labs.map(row => row.key)).toEqual(expect.arrayContaining(['hb']));
    expect(history.labs.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Work 07/12 · the report taken from the history follows its reviewed version', () => {
  const CASE_06 = 'Mujer de 64 años. Alergia a penicilina. Peso 78 kg. Analítica: creatinina 1,6 mg/dL, ClCr 28 mL/min.';
  const reviewAndUse = () => {
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByTestId('hc-use-report'));
  };
  const confirmCrcl = (value: string) => fireEvent.click(screen.getAllByTestId('hc-recon-confirm-crcl').find(button => button.textContent?.includes(value))!);
  const report = () => (screen.getByLabelText('Informe de alta') as HTMLTextAreaElement);
  const expectAllExportsDisabled = () => {
    for (const id of ['export-professional-docx', 'export-professional-pdf', 'export-professional-report-docx', 'export-professional-report-pdf']) expect(screen.getByTestId(id)).toBeDisabled();
    for (const name of ['Word (.docx)', 'PDF', 'JSON']) for (const button of screen.getAllByRole('button', { name })) expect(button).toBeDisabled();
  };
  const open = async () => { await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es'); };

  it('Work retest C1 (HC-EXPORT-SERVER): the server attests the exact reviewed report; export waits for it and an edit asks again', async () => {
    const attests: Record<string, string>[] = [];
    let release: (() => void) | null = null;
    const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (!String(input).endsWith('/api/clinical-note/history-review/attest')) return json({ modules: [] });
      attests.push(JSON.parse(String(init?.body)));
      if (attests.length > 1) await new Promise<void>(resolve => { release = resolve; });
      return json({ attestation: String(attests.length).repeat(64) });
    });
    const exportIds = ['export-professional-docx', 'export-professional-pdf', 'export-professional-report-docx', 'export-professional-report-pdf'];
    const checkExportBoxes = () => {
      for (const label of ['Identificadores directos eliminados; texto libre, metadatos y privacidad revisados.', 'El médico ha revisado y valida el contenido clínico actual.']) {
        const box = screen.getByLabelText(label) as HTMLInputElement;
        if (!box.checked) fireEvent.click(box);
      }
    };
    await open();
    addBatch(CASE_06);
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-export'));
    checkExportBoxes();
    await waitFor(() => expect(attests).toHaveLength(1));
    await waitFor(() => { for (const id of exportIds) expect(screen.getByTestId(id)).toBeEnabled(); });
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(attests[0]).toMatchObject({ reviewed_text: report().value, report: report().value });
    expect(attests[0]?.version).toEqual(expect.any(String));
    expect(attests[0]?.hash).toEqual(expect.any(String));
    // Text appended after the review is attested again before export; until then export stays blocked.
    fireEvent.change(report(), { target: { value: `${report().value}\nComentario: estable.` } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    checkExportBoxes();
    await waitFor(() => expect(attests).toHaveLength(2));
    expect(attests[1]?.reviewed_text).toBe(attests[0]?.reviewed_text);
    expect(attests[1]?.report?.endsWith('\nComentario: estable.')).toBe(true);
    for (const id of exportIds) expect(screen.getByTestId(id)).toBeDisabled();
    release!();
    await waitFor(() => { for (const id of exportIds) expect(screen.getByTestId(id)).toBeEnabled(); });
    fetchSpy.mockRestore();
  });

  it('a later source makes the inserted report stale: export is blocked until the reviewed history replaces it', async () => {
    await open();
    addBatch(CASE_06);
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(report().value).toMatch(/ClCr[^\n]*28 mL\/min/);
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-stale')).toBeNull();
    expect(screen.queryByTestId('hc-projection-export-not-exported')).toBeNull();

    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch('ClCr 45 mL/min.');
    fireEvent.click(screen.getByTestId('note-tab-export'));
    // The projection already shows the new data; the report still carries 28 as the only value: never silenced.
    expect(screen.getByTestId('hc-report-stale')).toHaveTextContent('versión anterior de la historia');
    expect(screen.getByTestId('hc-projection-export-not-exported')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('note-tab-text'));
    confirmCrcl('45');
    reviewAndUse();
    expect(screen.getByText('Informe actualizado con la historia revisada vigente.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(report().value).toMatch(/45 mL\/min[^\n]*valor vigente confirmado/);
    expect(report().value).toMatch(/28 mL\/min[^\n]*no vigente/);
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-stale')).toBeNull();
    expect(screen.queryByTestId('hc-projection-export-not-exported')).toBeNull();
  });

  it('a comment appended to the inserted report is kept verbatim; no global confirmation certifies the old history as current', async () => {
    await open();
    addBatch(CASE_06);
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: `${report().value}\nComentario del médico.` } });
    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch('ClCr 45 mL/min.');
    confirmCrcl('45');
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('hc-report-stale')).toHaveTextContent('texto añadido');
    // Work 07/12 (2e6fbe9c): a global «I compared it» button does not prove the content agrees; it no longer exists.
    expect(screen.queryByTestId('hc-report-stale-confirm')).toBeNull();
    fireEvent.click(screen.getByTestId('note-tab-text'));
    reviewAndUse();
    expect(screen.getByText(/Historia del informe actualizada; su texto añadido se conserva íntegro al final/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(report().value).toMatch(/28 mL\/min[^\n]*no vigente/);
    expect(report().value).toMatch(/45 mL\/min[^\n]*valor vigente confirmado/);
    expect(report().value.endsWith('\nComentario del médico.')).toBe(true);
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-stale')).toBeNull();
    expect(screen.queryByTestId('hc-projection-export-not-exported')).toBeNull();
    // Work 07/12 (d8bbf696): the kept text was written against the older history, so it awaits its own review.
    expect(screen.getByTestId('hc-report-addendum-pending')).toHaveTextContent('Comentario del médico.');
  });

  it('an edit inside the history text is never overwritten nor confirmed in bulk: export stays blocked until the report is redone', async () => {
    await open();
    addBatch(CASE_06);
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: report().value.replace('28 mL/min', '28 mL/min (dato del médico)') } });
    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch('ClCr 45 mL/min.');
    confirmCrcl('45');
    reviewAndUse();
    expect(screen.getByText('El informe profesional ya tiene texto; no se ha sobrescrito.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('hc-report-stale')).toHaveTextContent('dentro del texto de la historia');
    expect(screen.queryByTestId('hc-report-stale-confirm')).toBeNull();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(report().value).toMatch(/28 mL\/min \(dato del médico\)/);
    // Explicit resolution: the clinician empties the report and uses the reviewed history again.
    fireEvent.change(report(), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('note-tab-text'));
    fireEvent.click(screen.getByTestId('hc-use-report'));
    expect(screen.getByText('Añadido al informe profesional.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-stale')).toBeNull();
  });

  it('Work 07/12 (d8bbf696): an addendum kept across a history change is shown for specific review and blocks export until reviewed', async () => {
    await open();
    addBatch(CASE_06);
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    const addendum = '\nClCr vigente: 28 mL/min.';
    fireEvent.change(report(), { target: { value: `${report().value}${addendum}` } });
    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch('ClCr 45 mL/min.');
    confirmCrcl('45');
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    // The clinician's text is never altered nor deleted.
    expect(report().value.endsWith(addendum)).toBe(true);
    expect(report().value).toMatch(/45 mL\/min[^\n]*valor vigente confirmado/);
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-stale')).toBeNull();
    const pendingAlert = screen.getByTestId('hc-report-addendum-pending');
    expect(pendingAlert).toHaveTextContent('ClCr vigente: 28 mL/min.');
    expect(screen.getByTestId('hc-report-addendum-changes')).toHaveTextContent('45 mL/min');
    expectAllExportsDisabled();
    // Work 07/12 (70721ee4): a bare confirmation does not resolve a contradictory critical value.
    expect(screen.getByTestId('hc-report-addendum-conflict-crcl')).toHaveTextContent('28 mL/min no está vigente (valor vigente confirmado: 45 mL/min)');
    expect(screen.getByTestId('hc-report-addendum-ack')).toBeDisabled();

    // Editing the addendum while pending: the alert shows the current text, never a stale snapshot.
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: `${report().value}\nControl en 24 h.` } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('hc-report-addendum-text')).toHaveTextContent('Control en 24 h.');
    expectAllExportsDisabled();

    // Explicit labelling by the clinician: the original statement is kept verbatim, with its unit, plus the label.
    fireEvent.click(screen.getByTestId('hc-report-addendum-label-crcl'));
    expect(screen.queryByTestId('hc-report-addendum-conflicts')).toBeNull();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    // Work 07/12 (391f94f7): the label goes right after the value it resolves and names it, so it cannot cover another field.
    expect(report().value).toContain('ClCr vigente: 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].');
    expect(report().value).toContain('\nControl en 24 h.');
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expectAllExportsDisabled();
    fireEvent.click(screen.getByTestId('hc-report-addendum-ack'));
    expect(screen.queryByTestId('hc-report-addendum-pending')).toBeNull();

    // A later edit invalidates that review (bound to the exact text) and a new contradictory line is caught again.
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: `${report().value}\nClCr 28 mL/min al alta.` } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('hc-report-addendum-pending')).toBeInTheDocument();
    expect(screen.getByTestId('hc-report-addendum-conflict-crcl')).toHaveTextContent('ClCr 28 mL/min al alta.');
    expectAllExportsDisabled();
    // Manual correction also resolves it; the review is asked for the new exact text.
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: report().value.replace('ClCr 28 mL/min al alta.', 'ClCr 45 mL/min al alta.') } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-addendum-conflicts')).toBeNull();
    fireEvent.click(screen.getByTestId('hc-report-addendum-ack'));
    expect(screen.queryByTestId('hc-report-addendum-pending')).toBeNull();
  });

  it('removing the kept addendum clears its pending review', async () => {
    await open();
    addBatch(CASE_06);
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    const base = report().value;
    fireEvent.change(report(), { target: { value: `${base}\nNota.` } });
    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch('ClCr 45 mL/min.');
    confirmCrcl('45');
    reviewAndUse();
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('hc-report-addendum-pending')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: report().value.slice(0, -'\nNota.'.length) } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByTestId('hc-report-addendum-pending')).toBeNull();
  });

  it('an unrelated report written by hand does not hide that the history is outside the PDF/Word', async () => {
    await open();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(report(), { target: { value: 'Informe manual sin relación con la historia.' } });
    fireEvent.click(screen.getByTestId('note-tab-text'));
    addBatch(CASE_06);
    reviewAndUse();
    expect(screen.getByText('El informe profesional ya tiene texto; no se ha sobrescrito.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('hc-projection-export-not-exported')).toBeInTheDocument();
    expect(screen.queryByTestId('hc-report-stale')).toBeNull();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(report().value).toBe('Informe manual sin relación con la historia.');
  });
});

describe('Antigravity 07/12 (E2E of b573d85e, P1): unreconciled critical data block review, report and export', () => {
  const open = async () => { await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es'); };
  const exportIds = ['export-professional-docx', 'export-professional-pdf', 'export-professional-report-docx', 'export-professional-report-pdf'];
  const standard = () => ['Word (.docx)', 'PDF', 'JSON'].flatMap(name => screen.queryAllByRole('button', { name }));
  const checkExportBoxes = () => {
    for (const label of ['Identificadores directos eliminados; texto libre, metadatos y privacidad revisados.', 'El médico ha revisado y valida el contenido clínico actual.']) {
      const box = screen.getByLabelText(label) as HTMLInputElement;
      if (!box.checked) fireEvent.click(box);
    }
  };
  it('cannot review, take the report or export with two critical fields open; explicit reconciliation restores the flow', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await open();
    addBatch('Mujer de 58 años, disnea súbita y dolor torácico desde hace 2 horas. Alergia a metamizol. Peso 64 kg. ClCr 38 mL/min.');
    addBatch('Peso 70 kg. ClCr 55 mL/min.');
    expect(screen.getByTestId('hc-recon')).toHaveAttribute('data-open', '2');
    const reviewed = screen.getByTestId('hc-reviewed') as HTMLInputElement;
    expect(reviewed).toBeDisabled();
    expect(screen.getByTestId('hc-review-recon-blocked')).toHaveTextContent('2');
    fireEvent.click(reviewed);
    expect(reviewed).not.toBeChecked();
    for (const id of ['hc-use-report', 'hc-export-txt', 'hc-export-json']) expect(screen.getByTestId(id)).toBeDisabled();
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(screen.getByLabelText('Informe de alta'), { target: { value: 'Informe escrito a mano.' } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    checkExportBoxes();
    expect(screen.getByTestId('hc-projection-export-recon')).toBeInTheDocument();
    for (const id of exportIds) expect(screen.getByTestId(id)).toBeDisabled();
    expect(standard().length).toBeGreaterThanOrEqual(3);
    for (const button of standard()) { expect(button).toBeDisabled(); fireEvent.click(button); }
    for (const id of exportIds) fireEvent.click(screen.getByTestId(id));
    expect(fetchSpy.mock.calls.filter(([url]) => /\/api\/clinical-note\/(export|preflight)/.test(String(url)))).toEqual([]);

    // One field confirmed is not enough.
    fireEvent.click(screen.getByTestId('note-tab-text'));
    fireEvent.click(screen.getAllByTestId('hc-recon-confirm-weight').find(button => button.textContent?.includes('70'))!);
    expect(screen.getByTestId('hc-reviewed')).toBeDisabled();
    fireEvent.click(screen.getAllByTestId('hc-recon-confirm-crcl').find(button => button.textContent?.includes('55'))!);
    expect(screen.getByTestId('hc-recon')).toHaveAttribute('data-open', '0');
    expect(screen.getByTestId('hc-reviewed')).toBeEnabled();
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    expect(screen.getByTestId('hc-use-report')).toBeEnabled();
    fireEvent.click(screen.getByTestId('note-tab-export'));
    checkExportBoxes();
    expect(screen.queryByTestId('hc-projection-export-recon')).toBeNull();
    for (const id of exportIds) expect(screen.getByTestId(id)).toBeEnabled();
    fetchSpy.mockRestore();
  });
});

