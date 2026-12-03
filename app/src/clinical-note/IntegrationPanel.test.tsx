import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { ClinicalNoteDraftProvider, ClinicalNoteDraftScope, useClinicalNoteDraft } from './draft';
import FreeTextWorkspace from './FreeTextWorkspace';
import IntegrationPanel from './IntegrationPanel';
import { hasLocalIdentifierLabel } from './privacy';
import type { NoteField } from './textStructuring';
import { readPdf } from '../lib/score-pdf';

vi.mock('../lib/score-pdf', () => ({ readPdf: vi.fn(async () => []) }));
beforeEach(() => { vi.mocked(readPdf).mockReset().mockResolvedValue([]); });
const empty: Record<NoteField, string> = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
const PASTE = `Fecha: 12/11/2026
Motivo de consulta: disnea
Alergias: penicilina
Tratamiento habitual: metformina 850 mg c/12h
TA 105/60 FC 112 FR 28
Plan: ingreso`;

function ResetEpisode() {
  const { reset } = useClinicalNoteDraft();
  return <button type="button" onClick={reset}>New synthetic episode</button>;
}

function delayedPdf() {
  let resolve!: (value: Awaited<ReturnType<typeof readPdf>>) => void;
  const promise = new Promise<Awaited<ReturnType<typeof readPdf>>>(done => { resolve = done; });
  vi.mocked(readPdf).mockReturnValueOnce(promise);
  return {
    finish: async (lines = ['Analítica: Hb 12,1 g/dL']) => {
      await act(async () => {
        resolve([{ label: 'Página 1', lines, blockNumber: 1, pageNumber: 1 }]);
        await promise;
      });
    },
  };
}

function setup(onUseAsReport: (text: string) => 'added' | 'exists' = () => 'added', structuredPlanActive = false) {
  const onApply = vi.fn();
  render(
    <ClinicalNoteDraftProvider>
      <ResetEpisode />
      <ClinicalNoteDraftScope>
        <FreeTextWorkspace current={empty} onApply={vi.fn()} onGoExport={vi.fn()} hasIdentifier={hasLocalIdentifierLabel} />
        <IntegrationPanel current={empty} onApply={onApply} structuredPlanActive={structuredPlanActive} onUseAsReport={onUseAsReport} hasIdentifier={hasLocalIdentifierLabel} />
      </ClinicalNoteDraftScope>
    </ClinicalNoteDraftProvider>,
  );
  return { onApply };
}
const paste = (text: string) => fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: text } });
const upload = async (...files: File[]) => {
  fireEvent.change(screen.getByTestId('integration-files'), { target: { files } });
  await waitFor(() => expect(screen.getByTestId('integration-docs').querySelectorAll('li').length).toBeGreaterThanOrEqual(files.length));
};

describe('integration panel', () => {
  it('keeps the Plan pending when a structured therapeutic plan is active, while applying other fields', () => {
    const { onApply } = setup(() => 'added', true);
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    fireEvent.click(screen.getByTestId('integration-apply'));
    expect(onApply).toHaveBeenCalledOnce();
    expect(onApply.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ chief: 'disnea', plan: '' }));
    expect(onApply.mock.calls[0]?.[1]).not.toContain('plan');
    expect(screen.getByTestId('integration-plan-pending')).toHaveTextContent('aún no se ha aplicado');
    expect(screen.getByTestId('integration-status')).toHaveTextContent('aún no se ha aplicado');
    expect((screen.getByTestId('integration-report') as HTMLTextAreaElement).value).toContain('ingreso');
  });

  it('extracts, shows sources and discrepancies, lists absent sections as not documented and never writes "normal"', () => {
    setup();
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    expect(screen.getByTestId('integration-status').textContent).toMatch(/elementos/);
    const note = screen.getByTestId('integration-note');
    expect(within(note).getAllByTestId('integration-item').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByTestId('integration-missing').textContent).toMatch(/Exploración física/);
    expect(note.textContent ?? '').not.toMatch(/normal/i);
    expect(screen.getByTestId('integration-report').textContent ?? (screen.getByTestId('integration-report') as HTMLTextAreaElement).value).not.toMatch(/normal/i);
  });

  it('requires a new extraction before a changed pasted source can be used in any output', () => {
    const onUseAsReport = vi.fn(() => 'added' as const);
    const { onApply } = setup(onUseAsReport);
    paste('Motivo de consulta: texto inicial');
    fireEvent.click(screen.getByTestId('integration-extract'));
    paste('Motivo de consulta: texto corregido');
    const outputs = screen.getByTestId('integration-reports');
    for (const button of ['integration-apply', 'integration-use-report', 'integration-copy']) {
      expect(within(outputs).getByTestId(button)).toBeDisabled();
      fireEvent.click(within(outputs).getByTestId(button));
    }
    expect(within(outputs).getByRole('button', { name: /JSON/ })).toBeDisabled();
    expect(within(outputs).queryByRole('textbox')).toBeNull();
    expect(onApply).not.toHaveBeenCalled();
    expect(onUseAsReport).not.toHaveBeenCalled();
    fireEvent.click(within(outputs).getByRole('button', { name: 'Extraer y estructurar' }));
    expect((screen.getByTestId('integration-report') as HTMLTextAreaElement).value).toContain('texto corregido');
    fireEvent.click(screen.getByTestId('integration-apply'));
    expect(onApply).toHaveBeenCalledWith({ ...empty, chief: 'texto corregido' }, ['chief']);
  });

  it('checks a pending first paste against an imported PDF and respects an explicit removal for that exact paste', async () => {
    setup();
    const original = 'Nombre: UNO SINTETICO\nVarón de 70 años\nMotivo de consulta: episodio uno';
    paste(original);
    const pdf = delayedPdf();
    fireEvent.change(screen.getByTestId('integration-files'), { target: { files: [new File(['%PDF'], 'dos.pdf', { type: 'application/pdf' })] } });
    await pdf.finish(['Nombre: DOS SINTETICO', 'Mujer de 30 años', 'Motivo de consulta: episodio dos']);
    expect(screen.getByTestId('integration-apply')).toBeDisabled();
    fireEvent.click(screen.getByTestId('integration-extract'));
    const quarantined = screen.getAllByTestId('integration-quarantined');
    expect(quarantined).toHaveLength(2);
    const pasted = quarantined.find(row => row.textContent?.includes('Texto de esta pantalla'))!;
    fireEvent.click(within(pasted).getByRole('button', { name: 'Quitar documento' }));
    fireEvent.click(screen.getByTestId('integration-extract'));
    expect(screen.getByTestId('integration-apply')).toBeEnabled();
    expect(screen.getByTestId('free-text-original')).toHaveValue(original);
    expect((screen.getByTestId('integration-report') as HTMLTextAreaElement).value).not.toContain('episodio uno');
    paste('Nombre: TRES SINTETICO\nMotivo de consulta: otro episodio');
    expect(screen.getByTestId('integration-apply')).toBeDisabled();
  });

  it('can restore the last removed fragment with its edited text and original source intact', () => {
    setup();
    paste('Motivo de consulta: texto original');
    fireEvent.click(screen.getByTestId('integration-extract'));
    const item = screen.getByTestId('integration-item');
    fireEvent.change(within(item).getByRole('textbox'), { target: { value: 'texto revisado' } });
    fireEvent.click(within(item).getByRole('button', { name: 'Quitar' }));
    expect(screen.queryByTestId('integration-reports')).toBeNull();
    const removed = screen.getByText('texto revisado').closest('li')!;
    fireEvent.click(within(removed).getByRole('button', { name: 'Restaurar' }));
    const restored = screen.getByTestId('integration-item');
    expect(within(restored).getByRole('textbox')).toHaveValue('texto revisado');
    fireEvent.click(within(restored).getByRole('button', { name: /Ver en el original/ }));
    expect(within(restored).getByTestId('integration-quote')).toHaveTextContent('texto original');
  });

  it('shows the original fragment of an item and keeps the clinician edit when another document is added', async () => {
    setup();
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    const allergy = screen.getAllByTestId('integration-item').find(item => /penicilina/.test((item.querySelector('textarea') as HTMLTextAreaElement).value))!;
    fireEvent.click(within(allergy).getAllByRole('button').find(button => /original/i.test(button.textContent ?? ''))!);
    expect(screen.getByTestId('integration-quote').textContent).toBe('penicilina');
    fireEvent.change(within(allergy).getAllByRole('textbox')[0]!, { target: { value: 'penicilina (anafilaxia, confirmada)' } });
    await upload(new File(['Analítica: Hb 12,1 g/dL, Na 134 mmol/L'], 'lab.txt', { type: 'text/plain' }));
    const values = screen.getAllByTestId('integration-item').map(item => (item.querySelector('textarea') as HTMLTextAreaElement).value);
    expect(values).toContain('penicilina (anafilaxia, confirmada)');
    expect(values.some(value => value.includes('Hb 12,1 g/dL'))).toBe(true);
  });

  it('preserves edits, removed documents and added text while a PDF is being read', async () => {
    setup();
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    await upload(new File(['Exploración: contenido previo'], 'quitar.txt', { type: 'text/plain' }));
    const pdf = delayedPdf();
    fireEvent.change(screen.getByTestId('integration-files'), { target: { files: [new File(['%PDF'], 'nuevo.pdf', { type: 'application/pdf' })] } });
    expect(screen.getByTestId('integration-files')).toBeDisabled();
    expect(screen.getByTestId('integration-import-progress')).toHaveTextContent('Leyendo 1 de 1: nuevo.pdf');
    const allergy = screen.getAllByTestId('integration-item').find(item => /penicilina/.test((item.querySelector('textarea') as HTMLTextAreaElement).value))!;
    fireEvent.change(within(allergy).getAllByRole('textbox')[0]!, { target: { value: 'penicilina (revisada por el médico)' } });
    const oldDoc = screen.getByText('quitar.txt').closest('li')!;
    fireEvent.click(within(oldDoc).getByRole('button', { name: 'Quitar documento' }));
    fireEvent.change(screen.getByTestId('integration-extra-text'), { target: { value: 'Exploración: dato añadido durante la lectura' } });
    fireEvent.click(screen.getByTestId('integration-add-text'));
    fireEvent.change(screen.getByTestId('integration-input-language'), { target: { value: 'es' } });
    await pdf.finish();
    const values = screen.getAllByTestId('integration-item').map(item => (item.querySelector('textarea') as HTMLTextAreaElement).value);
    expect(values).toContain('penicilina (revisada por el médico)');
    expect(values.some(value => value.includes('dato añadido durante la lectura'))).toBe(true);
    expect(values.some(value => value.includes('Hb 12,1 g/dL'))).toBe(true);
    expect(screen.getByTestId('integration-docs')).not.toHaveTextContent('quitar.txt');
    expect(screen.getByTestId('integration-input-language')).toHaveValue('es');
    expect(screen.getByTestId('integration-files')).toBeEnabled();
    expect(screen.getByTestId('integration-import-progress')).toBeEmptyDOMElement();
  });

  it('does not start a second import while the current one is reading', async () => {
    setup();
    const pdf = delayedPdf();
    const input = screen.getByTestId('integration-files');
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'primero.pdf', { type: 'application/pdf' })] } });
    expect(input).toBeDisabled();
    // Also exercise the synchronous guard: programmatic duplicate events must not start another read.
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'segundo.pdf', { type: 'application/pdf' })] } });
    expect(readPdf).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('integration-status')).toHaveTextContent('Hay una importación en curso');
    await pdf.finish();
    expect(screen.getByTestId('integration-docs')).toHaveTextContent('primero.pdf');
    expect(screen.getByTestId('integration-docs')).not.toHaveTextContent('segundo.pdf');
  });

  it('holds all outputs until the entire import batch has passed identity review', async () => {
    const onUseAsReport = vi.fn(() => 'added' as const);
    const { onApply } = setup(onUseAsReport);
    vi.mocked(readPdf).mockResolvedValueOnce([{
      label: 'Página 1', blockNumber: 1, pageNumber: 1,
      lines: ['Nombre: UNO SINTETICO', 'Varón de 70 años', 'Motivo de consulta: disnea'],
    }]);
    const second = delayedPdf();
    fireEvent.change(screen.getByTestId('integration-files'), { target: { files: [
      new File(['%PDF'], 'paciente.pdf', { type: 'application/pdf' }),
      new File(['%PDF'], 'otro-paciente.pdf', { type: 'application/pdf' }),
    ] } });
    await waitFor(() => expect(screen.getByTestId('integration-import-progress')).toHaveTextContent('Leyendo 2 de 2'));
    expect(screen.getByTestId('integration-note')).toBeInTheDocument();
    for (const id of ['integration-apply', 'integration-copy', 'integration-use-report']) {
      const button = screen.getByTestId(id);
      expect(button).toBeDisabled();
      fireEvent.click(button);
    }
    expect(screen.getByRole('button', { name: /JSON/i })).toBeDisabled();
    expect(onApply).not.toHaveBeenCalled();
    expect(onUseAsReport).not.toHaveBeenCalled();
    // Reviewing the first document remains possible while the second one is reading.
    const chief = screen.getAllByTestId('integration-item').find(item => (item.querySelector('textarea') as HTMLTextAreaElement).value.includes('disnea'))!;
    expect(within(chief).getByRole('textbox')).toBeEnabled();
    await second.finish(['Nombre: DOS SINTETICO', 'Mujer de 30 años', 'Exploración: cefalea']);
    expect(screen.getAllByTestId('integration-quarantined')).toHaveLength(2);
    expect(screen.queryByTestId('integration-note')).toBeNull();
    expect(onApply).not.toHaveBeenCalled();
    expect(onUseAsReport).not.toHaveBeenCalled();
  });

  it('announces an unreadable file and restores the selector without discarding existing work', async () => {
    setup();
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    vi.mocked(readPdf).mockRejectedValueOnce(new Error('synthetic read failure'));
    fireEvent.change(screen.getByTestId('integration-files'), { target: { files: [new File(['%PDF'], 'fallo.pdf', { type: 'application/pdf' })] } });
    const notice = await screen.findByText('«fallo.pdf» no se ha podido leer.');
    expect(notice.closest('[role="status"]')).not.toBeNull();
    expect(screen.getByTestId('integration-files')).toBeEnabled();
    expect(screen.getByTestId('integration-note')).toHaveTextContent('Medicación habitual');
    expect(screen.getAllByTestId('integration-item').some(item => (item.querySelector('textarea') as HTMLTextAreaElement).value.includes('metformina'))).toBe(true);
  });

  it('aborts a pending read when starting a new episode and ignores its late result', async () => {
    setup();
    const pdf = delayedPdf();
    fireEvent.change(screen.getByTestId('integration-files'), { target: { files: [new File(['%PDF'], 'episodio-anterior.pdf', { type: 'application/pdf' })] } });
    const signal = vi.mocked(readPdf).mock.calls[0]![1];
    fireEvent.click(screen.getByRole('button', { name: 'New synthetic episode' }));
    expect(signal.aborted).toBe(true);
    await pdf.finish();
    expect(screen.queryByTestId('integration-docs')).toBeNull();
    expect(screen.queryByTestId('integration-note')).toBeNull();
    expect(screen.getByTestId('integration-files')).toBeEnabled();
  });

  it('opens the source beside its item, focuses it and returns to the source button on close or Escape', () => {
    setup();
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    const allergy = screen.getAllByTestId('integration-item').find(item => /penicilina/.test((item.querySelector('textarea') as HTMLTextAreaElement).value))!;
    const trigger = within(allergy).getByRole('button', { name: /Ver en el original/ });
    fireEvent.click(trigger);
    const source = within(allergy).getByRole('region', { name: /Consultar documento original/ });
    const heading = within(source).getByRole('heading');
    expect(heading).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', source.id);
    expect(within(source).getByTestId('integration-quote')).toHaveTextContent('penicilina');
    fireEvent.click(within(source).getByRole('button', { name: 'Ocultar documento original' }));
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('integration-original')).toBeNull();
    fireEvent.click(trigger);
    fireEvent.keyDown(within(screen.getByTestId('integration-original')).getByRole('heading'), { key: 'Escape' });
    expect(trigger).toHaveFocus();
    expect(screen.queryByTestId('integration-original')).toBeNull();
  });

  it('returns focus to the current source button after moving its item to another section', () => {
    setup();
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    const findAllergy = () => screen.getAllByTestId('integration-item').find(item => /penicilina/.test((item.querySelector('textarea') as HTMLTextAreaElement).value))!;
    const oldItem = findAllergy();
    const oldTrigger = within(oldItem).getByRole('button', { name: /Ver en el original/ });
    fireEvent.click(oldTrigger);
    fireEvent.change(within(oldItem).getByRole('combobox'), { target: { value: 'hpi' } });
    expect(oldTrigger.isConnected).toBe(false);
    const movedItem = findAllergy();
    const currentTrigger = within(movedItem).getByRole('button', { name: /Ver en el original/ });
    fireEvent.keyDown(within(movedItem).getByRole('heading', { name: /Consultar documento original/ }), { key: 'Escape' });
    expect(currentTrigger).toHaveFocus();
    expect(screen.queryByTestId('integration-original')).toBeNull();
  });

  it('with conflicting identities nothing is added until the clinician declares the episode patient; copy, export and apply stay disabled', async () => {
    const { onApply } = setup();
    paste('Nombre: UNO SINTETICO\nVarón de 70 años\nMotivo de consulta: disnea');
    fireEvent.click(screen.getByTestId('integration-extract'));
    await upload(new File(['Nombre: DOS SINTETICO\nMujer de 30 años\nExploración: cefalea'], 'otro.txt', { type: 'text/plain' }));
    expect(screen.getByTestId('integration-blocked')).toBeTruthy();
    expect(screen.getAllByTestId('integration-quarantined')).toHaveLength(2);
    // Nothing is shown or offered at all: no note, no report and therefore no copy, export or apply.
    for (const id of ['integration-apply', 'integration-copy', 'integration-use-report', 'integration-note']) expect(screen.queryByTestId(id)).toBeNull();
    // The clinician declares the first document as the episode patient: the other stays out until confirmed.
    fireEvent.click(screen.getAllByTestId('integration-set-reference')[0] as HTMLElement);
    expect(screen.getByTestId('integration-reference')).toBeTruthy();
    expect(screen.getAllByTestId('integration-quarantined')).toHaveLength(1);
    for (const id of ['integration-apply', 'integration-copy', 'integration-use-report']) expect((screen.getByTestId(id) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /JSON/i })).toHaveProperty('disabled', true);
    expect(screen.getByTestId('integration-note').textContent).not.toMatch(/cefalea/);
    fireEvent.click(within(screen.getByTestId('integration-quarantined')).getAllByRole('button')[0] as HTMLElement);
    expect((screen.getByTestId('integration-apply') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByTestId('integration-note').textContent).toMatch(/cefalea/);
    fireEvent.click(screen.getByTestId('integration-apply'));
    expect(onApply).toHaveBeenCalled();
  });

  it('requests a new identity decision after replacing the pasted source that anchored an accepted conflict', async () => {
    setup();
    paste('Nombre: UNO SINTETICO\nVarón de 70 años\nMotivo de consulta: episodio uno');
    fireEvent.click(screen.getByTestId('integration-extract'));
    await upload(new File(['Nombre: DOS SINTETICO\nMujer de 30 años\nMotivo de consulta: episodio dos'], 'dos.txt', { type: 'text/plain' }));
    fireEvent.click((await screen.findAllByTestId('integration-set-reference'))[0]!);
    fireEvent.click(within(screen.getByTestId('integration-quarantined')).getByRole('button', { name: 'Es del mismo paciente' }));
    expect(screen.getByTestId('integration-apply')).toBeEnabled();
    paste('Nombre: TRES SINTETICO\nVarón de 85 años\nMotivo de consulta: episodio tres');
    fireEvent.click(screen.getByTestId('integration-extract'));
    expect(screen.getAllByTestId('integration-quarantined')).toHaveLength(2);
    expect(screen.queryByTestId('integration-reports')).toBeNull();
  });

  it('declares a scanned PDF as not read instead of inventing its content', async () => {
    setup();
    await upload(new File(['%PDF'], 'escaneado.pdf', { type: 'application/pdf' }));
    expect(document.body.textContent).toMatch(/no contiene texto legible/);
    expect(screen.queryByTestId('integration-note')).toBeNull();
    fireEvent.click(screen.getByTestId('integration-go-ocr'));
    expect(screen.getByTestId('integration-input-language')).toHaveFocus();
    expect(screen.getByTestId('integration-status')).toHaveTextContent('Elija primero el idioma');
    fireEvent.change(screen.getByTestId('integration-input-language'), { target: { value: 'es' } });
    fireEvent.click(screen.getByTestId('integration-go-ocr'));
    expect(screen.getByTestId('integration-ocr-target')).toHaveFocus();
    expect(screen.getByTestId('ocr-document')).toBeInTheDocument();
    expect(screen.queryByTestId('integration-note')).toBeNull();
  });

  it('applies to the note fields without overwriting and offers the report as the professional report only when empty', () => {
    const calls: string[] = [];
    const { onApply } = setup(text => { calls.push(text); return calls.length === 1 ? 'added' : 'exists'; });
    paste(PASTE);
    fireEvent.click(screen.getByTestId('integration-extract'));
    fireEvent.click(screen.getByTestId('integration-apply'));
    const [next, changed] = onApply.mock.calls[0] as [Record<NoteField, string>, NoteField[]];
    expect(changed).toEqual(expect.arrayContaining(['chief', 'allergies', 'meds', 'plan']));
    expect(next.meds).toContain('metformina 850 mg c/12h');
    fireEvent.click(screen.getByTestId('integration-use-report'));
    expect(screen.getByTestId('integration-status').textContent).toMatch(/informe profesional/);
    fireEvent.click(screen.getByTestId('integration-use-report'));
    expect(screen.getByTestId('integration-status').textContent).toMatch(/no se sobrescribe/);
  });
});
