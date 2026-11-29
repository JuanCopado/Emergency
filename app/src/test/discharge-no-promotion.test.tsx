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
});
