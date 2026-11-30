import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import * as api from '../clinical-note/api';
import DischargeTemplates, { PLACEHOLDER } from '../clinical-note/DischargeTemplates';
import ClinicalNote from '../pages/ClinicalNote';
import { renderAt } from './render';

const templates: api.DischargeTemplate[] = [
  { template_id: 'tpl-a', label: 'Plantilla A', module_ids: [], suggested: false, excluded_line_ids: ['x'], lines: [{ line_id: 'a1', field: 'instructions', text: 'SYNTHETIC_LINE_A1', evidence_path: 'p' }] },
  { template_id: 'tpl-b', label: 'Plantilla B', module_ids: ['anaphylaxis'], suggested: true, excluded_line_ids: [], lines: [
    { line_id: 'b1', field: 'instructions', text: 'SYNTHETIC_LINE_B1 [confirmar dosis]', evidence_path: 'p' },
    { line_id: 'b2', field: 'follow_up', text: 'SYNTHETIC_LINE_B2', evidence_path: 'p' }] },
];
beforeEach(async () => { await i18n.changeLanguage('es'); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => cleanup());

describe('discharge templates component', () => {
  it('shows the suggested template first, hides nothing silently and inserts only the picked lines', async () => {
    vi.spyOn(api, 'getDischargeTemplates').mockResolvedValue({ templates });
    const onInsert = vi.fn();
    render(<DischargeTemplates moduleId="anaphylaxis" onInsert={onInsert} />);
    fireEvent.click(screen.getByTestId('discharge-templates-load'));
    const first = await screen.findByTestId('discharge-template-tpl-b');
    const all = screen.getAllByTestId(/^discharge-template-tpl-/);
    expect(all[0]).toBe(first);
    expect(first.textContent).toContain('sugerida');
    expect(screen.getByTestId('discharge-template-excluded').textContent).toContain('1 línea(s)');
    fireEvent.click(screen.getByTestId('discharge-line-b2'));
    fireEvent.click(screen.getByTestId('discharge-templates-insert'));
    expect(onInsert).toHaveBeenCalledWith([{ field: 'follow_up', text: 'SYNTHETIC_LINE_B2' }]);
    expect((screen.getByTestId('discharge-templates-insert') as HTMLButtonElement).disabled).toBe(true);
    expect(api.getDischargeTemplates).toHaveBeenCalledWith('es', 'anaphylaxis');
  });

  it('flags, without blocking, lines taken from a template that does not match the validated plan', async () => {
    vi.spyOn(api, 'getDischargeTemplates').mockResolvedValue({ templates });
    render(<DischargeTemplates moduleId="anaphylaxis" onInsert={vi.fn()} />);
    fireEvent.click(screen.getByTestId('discharge-templates-load'));
    await screen.findByTestId('discharge-template-tpl-b');
    fireEvent.click(screen.getByTestId('discharge-line-b2'));
    expect(screen.queryByTestId('discharge-template-mismatch')).toBeNull();
    const other = templates.find(template => !template.suggested);
    expect(other).toBeTruthy();
    fireEvent.click(screen.getByTestId(`discharge-line-${other!.lines[0]!.line_id}`));
    expect(screen.getByTestId('discharge-template-mismatch')).toBeTruthy();
    expect((screen.getByTestId('discharge-templates-insert') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says so and offers nothing when the templates cannot be loaded', async () => {
    vi.spyOn(api, 'getDischargeTemplates').mockImplementation(async () => { throw new Error('offline'); });
    render(<DischargeTemplates moduleId={null} onInsert={vi.fn()} />);
    fireEvent.click(screen.getByTestId('discharge-templates-load'));
    expect(await screen.findByTestId('discharge-templates-failed')).toBeTruthy();
    expect(screen.queryByTestId('discharge-templates-insert')).toBeNull();
  });

  it('recognises bracketed placeholders only', () => {
    expect(PLACEHOLDER.test('Dosis: [las confirma el médico]')).toBe(true);
    expect(PLACEHOLDER.test('sin marcadores')).toBe(false);
    expect(PLACEHOLDER.test('vacío []')).toBe(false);
  });
});

describe('discharge templates in the note', () => {
  it('appends the picked lines without overwriting, never repeats a line and blocks the patient document while placeholders remain', async () => {
    vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [] });
    vi.spyOn(api, 'getDischargeTemplates').mockResolvedValue({ templates });
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(screen.getByLabelText('Instrucciones para el paciente'), { target: { value: 'SYNTHETIC_OWN_TEXT' } });
    fireEvent.click(screen.getByTestId('discharge-templates-load'));
    await screen.findByTestId('discharge-template-tpl-b');
    for (let round = 0; round < 2; round += 1) {
      fireEvent.click(screen.getByTestId('discharge-line-b1'));
      fireEvent.click(screen.getByTestId('discharge-templates-insert'));
    }
    const instructions = screen.getByLabelText('Instrucciones para el paciente') as HTMLTextAreaElement;
    expect(instructions.value).toBe('SYNTHETIC_OWN_TEXT\nSYNTHETIC_LINE_B1 [confirmar dosis]');
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('patient-placeholders')).toBeTruthy();
    expect((screen.getByTestId('export-patient-docx') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(screen.getByLabelText('Instrucciones para el paciente'), { target: { value: 'SYNTHETIC_COMPLETED' } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    await waitFor(() => expect(screen.queryByTestId('patient-placeholders')).toBeNull());
    expect(within(screen.getByTestId('discharge-documents')).getByTestId('export-patient-pdf')).toBeTruthy();
  });
});
