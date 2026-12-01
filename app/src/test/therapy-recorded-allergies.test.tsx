import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { renderAt } from './render';

const routes = [{ path: '/clinical-note', element: <ClinicalNote /> }];
const tab = (name: string) => fireEvent.click(screen.getByTestId(`note-tab-${name}`));

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('TREATMENT shows the allergies recorded in History next to the review checkbox', () => {
  it('says none is recorded when History is empty, and lists what was recorded otherwise', async () => {
    await renderAt('/clinical-note', routes, 'es');
    tab('plan');
    expect(screen.getByTestId('therapy-recorded-allergies')).toHaveTextContent(/Ninguna alergia registrada en Historia/);
    tab('history');
    fireEvent.change(screen.getByLabelText(/Alergias/, { selector: 'textarea' }), { target: { value: 'SYNTH_ALLERGEN_A\nSYNTH_ALLERGEN_B [?]' } });
    tab('plan');
    expect(screen.getByTestId('therapy-recorded-allergies')).toHaveTextContent('Alergias registradas en Historia: SYNTH_ALLERGEN_A; SYNTH_ALLERGEN_B [?]');
  });
});
