import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../i18n';
import { ClinicalNoteDraftProvider } from './draft';
import FreeTextWorkspace from './FreeTextWorkspace';
import IntegrationPanel from './IntegrationPanel';
import { hasLocalIdentifierLabel } from './privacy';
import type { NoteField } from './textStructuring';

vi.mock('../lib/score-pdf', () => ({ readPdf: vi.fn(async () => []) }));
const empty: Record<NoteField, string> = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
const PASTE = `Fecha: 12/11/2026
Motivo de consulta: disnea
Alergias: penicilina
Tratamiento habitual: metformina 850 mg c/12h
TA 105/60 FC 112 FR 28
Plan: ingreso`;

function setup(onUseAsReport: (text: string) => 'added' | 'exists' = () => 'added') {
  const onApply = vi.fn();
  render(
    <ClinicalNoteDraftProvider>
      <FreeTextWorkspace current={empty} onApply={vi.fn()} onGoExport={vi.fn()} hasIdentifier={hasLocalIdentifierLabel} />
      <IntegrationPanel current={empty} onApply={onApply} onUseAsReport={onUseAsReport} hasIdentifier={hasLocalIdentifierLabel} />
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

  it('declares a scanned PDF as not read instead of inventing its content', async () => {
    setup();
    await upload(new File(['%PDF'], 'escaneado.pdf', { type: 'application/pdf' }));
    expect(document.body.textContent).toMatch(/no contiene texto legible/);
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
