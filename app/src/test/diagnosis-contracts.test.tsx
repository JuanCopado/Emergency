import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import DiagnosisContracts from '../clinical-note/DiagnosisContracts';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const weight = { key: 'weight_kg', label: 'Peso (kg)', kind: 'number' };
const confirm = { key: 'indication_confirmed', label: 'Indicación confirmada', kind: 'boolean' };
const regimen = (id: string, module: string, group: string) => ({ id, label: `L-${id}`, group, group_label: group, drug: 'D', route: 'IV', dose_unit: 'mg', fields: [weight, confirm], source: { module, body: '', preamble: '' }, limitations: [] });
const catalog = { source_revision: 'r', regimens: [regimen('anaphylaxis-adult', 'anaphylaxis', 'anaphylaxis'), regimen('status-lorazepam', 'status-epilepticus', 'status')] };
const stub = (ok = true) => vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok, status: ok ? 200 : 503, json: async () => (ok ? catalog : { error: 'down' }) } as Response);
const view = async (moduleId: string, prefill: Record<string, string> = {}) => {
  await i18n.changeLanguage('es');
  return render(<MemoryRouter><DiagnosisContracts moduleId={moduleId} prefill={prefill} /></MemoryRouter>);
};

describe('contracts bound to the diagnosis module', () => {
  it('lists only the contracts the canon binds to the module', async () => {
    stub();
    await view('anaphylaxis');
    const section = await screen.findByTestId('diagnosis-contracts');
    expect(within(section).getByText('L-anaphylaxis-adult')).toBeTruthy();
    expect(within(section).queryByText('L-status-lorazepam')).toBeNull();
  });

  it('opens the contract inline with age and weight in the numeric boxes and every confirmation unset', async () => {
    stub();
    const user = userEvent.setup();
    await view('status-epilepticus', { weight_kg: '70' });
    expect(await screen.findByTestId('diagnosis-contracts-prefill')).toBeTruthy();
    await user.click(await screen.findByTestId('diagnosis-contract-status-lorazepam'));
    const open = await screen.findByTestId('diagnosis-contract-open');
    await waitFor(() => expect((within(open).getByLabelText('Peso (kg)') as HTMLInputElement).value).toBe('70'));
    expect((within(open).getByLabelText('Indicación confirmada') as HTMLSelectElement).value).toBe('');
  });

  it('renders nothing for a module without bound contracts or when the catalogue cannot be loaded', async () => {
    stub();
    const { container, unmount } = await view('sepsis-shock');
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="diagnosis-contracts"]')).toBeNull();
    unmount();
    vi.restoreAllMocks(); stub(false);
    const second = await view('anaphylaxis');
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    expect(second.container.querySelector('[data-testid="diagnosis-contracts"]')).toBeNull();
  });
});
