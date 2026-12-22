import {act, cleanup, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import AcuteMedications from '../pages/AcuteMedications';
import {LANGUAGES} from '../i18n';
import {renderAt} from './render';

// F2: a note inside the label must never be printed beside the value ("10 0 si ninguna" reads as 100).
const catalog = {source_revision: 'f2', regimens: [{id: 'f2', label: 'SYNTHETIC F2', group: 'f2', group_label: 'SYNTHETIC GROUP',
  drug: 'SYNTHETIC', route: 'IM', dose_unit: 'mg', source: {body: 'x', preamble: 'x'}, limitations: [], fields: [
    {key: 'elapsed_min', label: 'Minutos desde la dosis IM previa (0 si ninguna)', kind: 'number', unit: 'min', minimum: 0},
    {key: 'prior_bzd_doses', label: 'Dosis previas de benzodiacepina documentadas (0 o 1)', kind: 'number', unit: '', minimum: 0, maximum: 1, integer: true},
    {key: 'age_months', label: 'Edad cronológica verificada (meses; menos de 6)', kind: 'number', unit: 'meses', minimum: 0, exclusive_maximum: 6},
  ]}]};
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function mount(code: string) {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ok: true, json: async () => ({blocked: true, alerts: []})} as Response)
    .mockResolvedValueOnce({ok: true, json: async () => catalog} as Response);
  const {container} = await renderAt('/acute-medications', [{path: '/acute-medications', element: <AcuteMedications initialRegimen="f2"/>}], code);
  await screen.findByRole('option', {name: 'SYNTHETIC GROUP'});
  const input = (key: string) => container.querySelector<HTMLInputElement>(`input[data-field="${key}"]`)!;
  await waitFor(() => expect(input('elapsed_min')).toBeTruthy());
  // The contract effect resets the values once after the fields appear.
  await act(async () => {});
  const echo = (key: string) => input(key).closest('label')!.querySelector('[aria-live="polite"][aria-atomic="true"]')!.textContent!.trim();
  return {fetcher, input, echo};
}

it.each(LANGUAGES)('$code: prints only the contract unit beside each value', async ({code}) => {
  const {input, echo} = await mount(code);
  fireEvent.change(input('elapsed_min'), {target: {value: '10'}});
  fireEvent.change(input('prior_bzd_doses'), {target: {value: '1'}});
  fireEvent.change(input('age_months'), {target: {value: '5'}});
  expect(echo('elapsed_min')).toBe('10 min');
  expect(echo('prior_bzd_doses')).toBe('1');
  expect(echo('age_months')).toBe('5 meses');
});

it('sends the contract unit, not the label note', async () => {
  const {fetcher, input} = await mount('es');
  fireEvent.change(input('elapsed_min'), {target: {value: '10'}});
  fireEvent.change(input('prior_bzd_doses'), {target: {value: '1'}});
  fireEvent.change(input('age_months'), {target: {value: '5'}});
  fireEvent.click(screen.getByRole('button', {name: 'Comprobar y calcular'}));
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  const {inputs} = JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body));
  expect(inputs.elapsed_min).toMatchObject({whole: '10', unit: 'min'});
  expect(inputs.prior_bzd_doses).toMatchObject({whole: '1', unit: ''});
  expect(inputs.age_months).toMatchObject({whole: '5', unit: 'meses'});
});

it('offers both readings of an ambiguous value with the clean unit', async () => {
  const {input} = await mount('es');
  fireEvent.change(input('elapsed_min'), {target: {value: '10.125'}});
  const group = within(input('elapsed_min').closest('label')!);
  expect(group.getByRole('button', {name: '10.125 min'})).toBeEnabled();
  expect(group.getByRole('button', {name: '10125 min'})).toBeEnabled();
});
