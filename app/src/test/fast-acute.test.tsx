import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { rememberFastText } from '../lib/caseMemory';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import Fast from '../pages/Fast';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const field = { key: 'weight_kg', label: 'Peso (kg)', kind: 'number' };
const confirm = { key: 'indication_confirmed', label: 'Indicación confirmada', kind: 'boolean' };
const catalog = { source_revision: 'rev-a', regimens: [
  { id: 'insulin-dka', label: 'DKA — fase inicial', group: 'insulin', group_label: 'Insulina', drug: 'Insulina soluble/regular', route: 'IV', dose_unit: 'units/kg/h', fields: [field, confirm], source: { body: '', preamble: '' }, limitations: [] },
  { id: 'insulin-hhs', label: 'HHS sin cetosis', group: 'insulin', group_label: 'Insulina', drug: 'Insulina soluble/regular', route: 'IV', dose_unit: 'units/kg/h', fields: [field], source: { body: '', preamble: '' }, limitations: [] },
] };
const ok = (value: unknown) => ({ ok: true, json: async () => value }) as Response;

async function open(q: string) {
  await i18n.changeLanguage('es');
  rememberFastText(q);
  render(<MemoryRouter initialEntries={['/fast']}><Routes><Route path="/fast" element={<Fast />} /><Route path="*" element={<div />} /></Routes></MemoryRouter>);
}

describe('FAST accepted acute contracts and families', () => {
  it('opens the accepted contract inline, preselected, without navigating', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok(catalog));
    const user = userEvent.setup();
    await open('cetoacidosis diabética');
    const section = await screen.findByTestId('fast-acute');
    expect(within(section).getByText('Cetoacidosis diabética (CAD) · fase inicial')).toBeTruthy();
    expect(within(section).getByText('Estado hiperglucémico hiperosmolar (EHH) sin cetosis')).toBeTruthy();
    await user.click(screen.getByTestId('fast-acute-insulin-dka'));
    const inline = await screen.findByTestId('fast-acute-inline');
    expect(await within(inline).findByTestId('acute-form')).toHaveAttribute('data-selected-regimen','insulin-dka');
    expect(within(inline).getByLabelText('Indicación confirmada')).toHaveValue('');
    expect(within(inline).getByRole('heading',{level:3})).toHaveTextContent(/fase inicial/i);
    expect(within(inline).queryByRole('heading', { level: 1 })).toBeNull();
    await user.click(screen.getByTestId('fast-acute-insulin-dka'));
    expect(screen.queryByTestId('fast-acute-inline')).toBeNull();
  });

  it('lists no acute contract when the catalogue cannot be loaded and invents nothing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 503, json: async () => ({ error: 'down' }) } as Response);
    await open('cetoacidosis diabética');
    await screen.findByTestId('fast-result');
    expect(screen.queryByTestId('fast-acute')).toBeNull();
  });

  it('shows reference-only and blocked draft families with their explicit reason', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok(catalog));
    await open('hiperpotasemia y EAP');
    const reference = await screen.findByTestId('fast-family-FAM-03-ELECTROLYTES');
    expect(reference.getAttribute('data-status')).toBe('reference_only');
    expect(reference.textContent).toMatch(/No se calcula ni se inventa/);
    const blocked = screen.getByTestId('fast-family-FAM-09-EAP-ACUTE-PULMONARY-EDEMA');
    expect(blocked.getAttribute('data-status')).toBe('blocked_draft');
    expect(blocked.textContent).toContain('FAST_FAMILY_DRAFT_NOT_ADMITTED');
    expect(screen.queryByTestId('fast-acute-inline')).toBeNull();
  });

  it('pre-fills the confirmed weight in the contract numeric input and leaves every confirmation unchecked', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok(catalog));
    const user = userEvent.setup();
    await open('cetoacidosis 70 kg');
    expect(screen.queryByTestId('fast-acute-prefill-note')).toBeNull();
    await user.click(screen.getByTestId('fast-weight-confirm-70'));
    await user.click(await screen.findByTestId('fast-acute-insulin-dka'));
    const inline = await screen.findByTestId('fast-acute-inline');
    await waitFor(() => expect((within(inline).getByLabelText('Peso (kg)') as HTMLInputElement).value).toBe('70'));
    expect((within(inline).getByLabelText('Indicación confirmada') as HTMLSelectElement).value).toBe('');
    expect(screen.getByTestId('fast-acute-prefill-note')).toBeTruthy();
  });
});
