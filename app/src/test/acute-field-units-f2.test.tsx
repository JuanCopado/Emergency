import {act, cleanup, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import AcuteMedications from '../pages/AcuteMedications';
import i18n, {LANGUAGES} from '../i18n';
import unitCopy from '../i18n/numericUnits.json';
import {renderAt} from './render';

// F2: a note inside the label must never be printed beside the value ("10 0 si ninguna" reads as 100).
const catalog = {source_revision: 'f2', regimens: [{id: 'f2', label: 'SYNTHETIC F2', group: 'f2', group_label: 'SYNTHETIC GROUP',
  drug: 'SYNTHETIC', route: 'IM', dose_unit: 'mg', source: {body: 'x', preamble: 'x'}, limitations: [], fields: [
    {key: 'elapsed_min', label: 'Minutos desde la dosis IM previa (0 si ninguna)', kind: 'number', unit: 'min', minimum: 0},
    {key: 'prior_bzd_doses', label: 'Dosis previas de benzodiacepina documentadas (0 o 1)', kind: 'number', unit: '', minimum: 0, maximum: 1, integer: true},
    {key: 'age_months', label: 'Edad cronológica verificada (meses; menos de 6)', kind: 'number', unit: 'meses', minimum: 0, exclusive_maximum: 6},
    {key: 'age_years', label: 'SYNTHETIC years', kind: 'number', unit: 'años'},
    {key: 'last_dose_hours', label: 'SYNTHETIC hours', kind: 'number', unit: 'horas'},
    {key: 'last_im_dose_micrograms', label: 'SYNTHETIC micrograms', kind: 'number', unit: 'microgramos'},
    {key: 'concentration', label: 'SYNTHETIC concentration', kind: 'number', unit: 'microgramos/mL'},
    ...['kg','mg','mL','h'].map(unit=>({key:`symbol_${unit}`,label:`SYNTHETIC ${unit}`,kind:'number',unit})),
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
  for(const field of catalog.regimens[0]!.fields.slice(3))fireEvent.change(input(field.key),{target:{value:'5'}});
  const echo = (key: string) => input(key).closest('label')!.querySelector('[aria-live="polite"][aria-atomic="true"]')!.textContent!.trim();
  return {fetcher, input, echo};
}

const monthNames:Record<string,string>={es:'meses',en:'months',pt:'meses',zh:'个月',fr:'mois',de:'Monate',it:'mesi',ru:'месяцев',ja:'か月',ko:'개월',hi:'महीने',tr:'ay',id:'bulan',ar:'أشهر'};

it.each(LANGUAGES)('$code: localises word units and preserves symbolic units', async ({code}) => {
  const {input, echo} = await mount(code);
  fireEvent.change(input('elapsed_min'), {target: {value: '10'}});
  fireEvent.change(input('prior_bzd_doses'), {target: {value: '1'}});
  fireEvent.change(input('age_months'), {target: {value: '5'}});
  expect(echo('elapsed_min')).toBe('10 min');
  expect(echo('prior_bzd_doses')).toBe('1');
  expect(echo('age_months')).toBe(`5 ${monthNames[code]}`);
  const words=unitCopy.languages[code as keyof typeof unitCopy.languages];
  for(const [key,word] of [['age_years','años'],['last_dose_hours','horas'],['last_im_dose_micrograms','microgramos']] as const){
    fireEvent.change(input(key),{target:{value:'5'}});
    expect(echo(key)).toBe(`5 ${words[word]}`);
  }
  fireEvent.change(input('concentration'),{target:{value:'5'}});
  expect(echo('concentration')).toBe(`5 ${words.microgramos}/mL`);
  for(const unit of ['kg','mg','mL','h']){
    fireEvent.change(input(`symbol_${unit}`),{target:{value:'5'}});
    expect(echo(`symbol_${unit}`)).toBe(`5 ${unit}`);
  }
  const note=input('age_months').closest('label')!.querySelector('[data-unit-translation-status]');
  expect(note).toHaveAttribute('data-unit-translation-status','machine_draft_unreviewed');
  expect(note).toHaveTextContent(words.notice);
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

it.each(LANGUAGES)('$code: sends canonical units after changing interface language', async ({code}) => {
  const {fetcher,input,echo}=await mount(code);
  fireEvent.change(input('elapsed_min'),{target:{value:'10'}});
  fireEvent.change(input('prior_bzd_doses'),{target:{value:'1'}});
  fireEvent.change(input('age_months'),{target:{value:'5'}});
  const next=LANGUAGES[(LANGUAGES.findIndex(entry=>entry.code===code)+1)%LANGUAGES.length]!.code;
  await act(async()=>{await i18n.changeLanguage(next);});
  expect(echo('age_months')).toBe(`5 ${monthNames[next]}`);
  for(const key of ['age_years','last_dose_hours','last_im_dose_micrograms','concentration'])fireEvent.change(input(key),{target:{value:'5'}});
  fireEvent.submit(input('age_months').closest('form')!);
  await vi.waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2));
  const {inputs}=JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body));
  expect(inputs.age_months).toMatchObject({whole:'5',unit:'meses'});
  expect(inputs.age_years).toMatchObject({whole:'5',unit:'años'});
  expect(inputs.last_dose_hours).toMatchObject({whole:'5',unit:'horas'});
  expect(inputs.last_im_dose_micrograms).toMatchObject({whole:'5',unit:'microgramos'});
  expect(inputs.concentration).toMatchObject({whole:'5',unit:'microgramos/mL'});
});

it.each(LANGUAGES)('$code: localises both ambiguous choices without changing their unit', async ({code}) => {
  const {fetcher,input}=await mount(code);
  fireEvent.change(input('elapsed_min'),{target:{value:'10'}});
  fireEvent.change(input('prior_bzd_doses'),{target:{value:'1'}});
  fireEvent.change(input('age_months'),{target:{value:'5'}});
  fireEvent.change(input('last_dose_hours'),{target:{value:'1.125'}});
  const unit=unitCopy.languages[code as keyof typeof unitCopy.languages].horas;
  const group=within(input('last_dose_hours').closest('label')!);
  expect(group.getByRole('button',{name:`1125 ${unit}`})).toBeEnabled();
  fireEvent.click(group.getByRole('button',{name:`1.125 ${unit}`}));
  expect(group.getByText(`1.125 → 1.125 ${unit}`)).toBeInTheDocument();
  fireEvent.submit(input('last_dose_hours').closest('form')!);
  await vi.waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2));
  const {inputs}=JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body));
  expect(inputs.last_dose_hours).toMatchObject({whole:'1',fraction:'125',unit:'horas',origin:{kind:'explicit_choice'}});
});
