import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../clinical-note/api';
import ClinicalNote from '../pages/ClinicalNote';
import { renderAt } from './render';

vi.mock('../clinical-note/OcrReviewPanel', () => ({ default: () => null }));

const sourceA = 'Fecha de toma de muestra: 2026-12-03 10:15\nAnalítica: sodio 134 mmol/L';
const sourceB = 'Fecha de toma de muestra: 2026-12-03 10:15\nAnalítica: sodio 139 mmol/L';
const scenario = '/clinical-note?tab=text';

async function openNote() {
  await renderAt(scenario, [{ path: '/clinical-note', element: <ClinicalNote /> }], 'pt');
}

function tab(name: string) {
  fireEvent.click(screen.getByTestId(`note-tab-${name}`));
}

function reviewSources() {
  for (const button of screen.getAllByTestId('live-review-item')) {
    if (button.getAttribute('aria-pressed') === 'false') fireEvent.click(button);
  }
}

function approveExport() {
  tab('export');
  const privacy = screen.getByRole<HTMLInputElement>('checkbox', { name: /Identificadores diretos removidos/ });
  if (!privacy.checked) fireEvent.click(privacy);
  const clinicalReview = screen.getByRole<HTMLInputElement>('checkbox', { name: /Médico reviu e valida/ });
  if (!clinicalReview.checked) fireEvent.click(clinicalReview);
}

function enterSourceA() {
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: sourceA } });
  fireEvent.click(screen.getByTestId('integration-extract'));
  reviewSources();
}

async function importSourceB() {
  await userEvent.setup().upload(screen.getByTestId('integration-files'), new File([sourceB], 'fonte-b.txt', { type: 'text/plain' }));
  await waitFor(() => expect(screen.getAllByTestId('integration-item').some(item => item.textContent?.includes('139'))).toBe(true));
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(api, 'preflightClinicalNote').mockResolvedValue({ blocked: false, findings: [] });
  vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
});

describe('Integration receipts for professional documents', () => {
  it('blocks stale professional and complete exports when B arrives while keeping the separate patient option', async () => {
    const exportNote = vi.spyOn(api, 'exportClinicalNote').mockResolvedValue({filename: 'synthetic.pdf', blob: new Blob(['PDF'])});
    await openNote();
    enterSourceA();
    fireEvent.click(screen.getByTestId('integration-apply'));
    fireEvent.click(screen.getByTestId('integration-use-report'));
    tab('discharge');
    fireEvent.change(screen.getByLabelText(/Instrucciones para el paciente|Instruções para o (?:doente|paciente)/), { target: { value: 'Instruções escritas pelo profissional.' } });

    approveExport();
    expect(screen.getByTestId('export-professional-report-pdf')).toBeEnabled();
    tab('text');
    await importSourceB();
    expect(screen.getByTestId('integration-use-report')).toBeDisabled();

    approveExport();
    const alert = screen.getByTestId('integrated-transfer-outdated');
    expect(screen.getByTestId('export-professional-report-pdf')).toBeDisabled();
    expect(screen.getByTestId('export-professional-docx')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
    expect(screen.getByTestId('export-patient-pdf')).toBeEnabled();
    expect(exportNote).not.toHaveBeenCalled();

    fireEvent.click(within(alert).getByRole('button', { name: 'Documento vivo' }));
    reviewSources();
    fireEvent.click(screen.getByTestId('integration-use-report'));
    approveExport();
    expect(screen.getByTestId('export-professional-report-pdf')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();

    tab('text');
    fireEvent.click(screen.getByTestId('integration-apply'));
    approveExport();
    expect(screen.queryByTestId('integrated-transfer-outdated')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    await waitFor(() => expect(exportNote).toHaveBeenCalledOnce());
    const [note] = exportNote.mock.calls[0]!;
    expect(note.discharge?.report).toContain('134');
    expect(note.discharge?.report).toContain('139');
    expect(note.complementary_tests.laboratory).toHaveLength(1);
    expect(note.complementary_tests.laboratory[0]?.official_report).toMatch(/134[\s\S]*139/);

    tab('text');
    fireEvent.click(screen.getAllByTestId('live-review-item')[0]!);
    approveExport();
    expect(screen.getByTestId('export-professional-report-pdf')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
  });

  it('preserves a professional edit until the clinician explicitly saves the reconciliation', async () => {
    await openNote();
    enterSourceA();
    fireEvent.click(screen.getByTestId('integration-use-report'));
    tab('discharge');
    const report = screen.getByLabelText<HTMLTextAreaElement>('Relatório de alta');
    const previous = `${report.value}\nAnotação manual sintética preservada.`;
    fireEvent.change(report, { target: { value: previous } });

    tab('text');
    await importSourceB();
    reviewSources();
    fireEvent.click(screen.getByTestId('integration-use-report'));
    expect(screen.getByTestId('integrated-report-reconciliation')).toBeInTheDocument();
    tab('discharge');
    expect(screen.getByLabelText('Relatório de alta')).toHaveValue(previous);
    tab('text');

    fireEvent.click(screen.getByRole('button', { name: 'Guardar relatório reconciliado' }));
    tab('discharge');
    const reconciled = screen.getByLabelText<HTMLTextAreaElement>('Relatório de alta').value;
    expect(reconciled).toContain('134');
    expect(reconciled).toContain('139');
    expect(reconciled).toContain('Anotação manual sintética preservada.');
    approveExport();
    expect(screen.getByTestId('export-professional-report-pdf')).toBeEnabled();
  });

  it('protects a manually written professional report that never came from integration', async () => {
    await openNote();
    tab('discharge');
    const original = 'Relatório manual de teste.';
    fireEvent.change(screen.getByLabelText('Relatório de alta'), { target: { value: original } });
    tab('text');
    enterSourceA();
    fireEvent.click(screen.getByTestId('integration-use-report'));
    expect(screen.queryByTestId('integrated-report-reconciliation')).not.toBeInTheDocument();
    tab('discharge');
    expect(screen.getByLabelText('Relatório de alta')).toHaveValue(original);
    approveExport();
    expect(screen.getByTestId('export-professional-report-pdf')).toBeEnabled();
  });

  it('cancels a professional export waiting for preflight if the paste changes', async () => {
    const exportNote = vi.spyOn(api, 'exportClinicalNote').mockResolvedValue({filename: 'synthetic.pdf', blob: new Blob(['PDF'])});
    let finishPreflight!: (value: Awaited<ReturnType<typeof api.preflightClinicalNote>>) => void;
    vi.mocked(api.preflightClinicalNote).mockReturnValueOnce(new Promise(resolve => { finishPreflight = resolve; }));
    await openNote();
    enterSourceA();
    fireEvent.click(screen.getByTestId('integration-use-report'));
    approveExport();
    fireEvent.click(screen.getByTestId('export-professional-report-pdf'));
    expect(api.preflightClinicalNote).toHaveBeenCalledOnce();

    tab('text');
    fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: sourceB } });
    await act(async () => finishPreflight({blocked: false, findings: []}));
    expect(exportNote).not.toHaveBeenCalled();
  });
});
