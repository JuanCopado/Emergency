import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { renderAt } from './render';

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [] });
  vi.spyOn(api, 'preflightClinicalNote').mockResolvedValue({ blocked: false, findings: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('discharge tab', () => {
  it.each([['es', /no se convierte en tratamiento domiciliario/], ['en', /does not become home treatment/], ['pt', /não se converte em tratamento domiciliário/], ['zh', /不会转为居家治疗/]] as const)(
    'states in %s that episode treatment and infusions are not promoted to discharge', async (lang, pattern) => {
      await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], lang);
      fireEvent.click(screen.getByTestId('note-tab-discharge'));
      expect(screen.getByTestId('discharge-no-promotion').textContent).toMatch(pattern);
    });

  it('does not fill the discharge treatment from the episode', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'es');
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect((screen.getByLabelText('Tratamiento al alta') as HTMLTextAreaElement).value).toBe('');
  });

  it('offers the professional report and the patient instructions as separate exports, patient only with written instructions', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'es');
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(screen.getByLabelText('Instrucciones para el paciente'), { target: { value: 'SYNTHETIC_INSTRUCTIONS' } });
    fireEvent.click(screen.getByTestId('note-tab-export'));
    const group = screen.getByTestId('discharge-documents');
    expect(group.textContent).toContain('Informe profesional');
    expect(screen.queryByTestId('patient-document-hint')).toBeNull();
    for (const id of ['export-professional-docx', 'export-professional-pdf', 'export-patient-docx', 'export-patient-pdf']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
  });

  it('explains in the export tab why the patient document is unavailable without instructions', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'en');
    fireEvent.click(screen.getByTestId('note-tab-export'));
    expect(screen.getByTestId('patient-document-hint').textContent).toMatch(/Write the instructions in Discharge/);
    expect((screen.getByTestId('export-patient-docx') as HTMLButtonElement).disabled).toBe(true);
  });
});
