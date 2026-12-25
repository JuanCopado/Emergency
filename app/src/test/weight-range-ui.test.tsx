import {wireValues} from './numeric-transport-oracle';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AcuteMedications from '../pages/AcuteMedications';
import Calculator from '../pages/Calculator';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const regimens = ['insulin-dka','insulin-mixed','insulin-dextrose','insulin-hhs','status-lorazepam','status-diazepam'];
const response = (value: unknown) => ({ok:true,json:async () => value}) as Response;
const result = {blocked:false,alerts:[],result:{dose:1,dose_unit:'mg'},report:{snapshot:{},sections:[]}};
function makeCatalog(id: string, field: Record<string,unknown> = {key:'weight_kg',label:'Peso verificado (kg)',kind:'number',minimum:1,maximum:180}) {
  return {source_revision:'weight-fixture',regimens:[{id,label:id,group:'fixture',group_label:'Grupo sintético',
    drug:'Fixture',route:'IV',dose_unit:'mg',fields:[field],source:{body:'Fuente sintética',preamble:'Contexto'},limitations:[]}]};
}
async function mountAcute(id: string) {
  renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}], 'es');
  await screen.findByRole('option',{name:'Grupo sintético'});
  fireEvent.change(screen.getByLabelText('Grupo farmacológico'),{target:{value:'fixture'}});
  fireEvent.change(screen.getByLabelText('Indicación y opción'),{target:{value:id}});
}
const calculate = () => fireEvent.click(screen.getByRole('button',{name:'Comprobar y calcular'}));

it.each(regimens)('%s rejects absent/outside literal weight and clears earlier exports', async id => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(makeCatalog(id))).mockResolvedValue(response(result));
  await mountAcute(id);
  const weight=screen.getByLabelText('Peso verificado (kg)');
  for (const value of ['', '0', '5e-324', '0.99999999999999999999', '180.000000000000000001', '181']) {
    fireEvent.change(weight,{target:{value}}); calculate();
    await screen.findByRole('alert');
    expect(screen.queryByRole('region',{name:'Resultado farmacológico'})).not.toBeInTheDocument();
  }
  expect(fetcher).toHaveBeenCalledTimes(1);
  for (const value of ['1', '180']) {
    fireEvent.change(weight,{target:{value}}); calculate();
    await screen.findByRole('checkbox');
    expect(wireValues(JSON.parse(String(fetcher.mock.calls.at(-1)?.[1]?.body))).inputs.weight_kg).toBe(Number(value));
  }
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('button',{name:'Exportar JSON'})).toBeEnabled();
  fireEvent.change(weight,{target:{value:'180.000000000000000001'}});
  expect(screen.queryByRole('button',{name:'Exportar JSON'})).not.toBeInTheDocument();
});

it('keeps fractional counts that round to integers out of the request and confirmed export', async () => {
  const id = 'status-lorazepam';
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(response(makeCatalog(id,
    {key:'prior_bzd_doses', label:'Dosis previas', kind:'number', integer:true}))).mockResolvedValue(response(result));
  await mountAcute(id);
  const count = screen.getByLabelText('Dosis previas');
  fireEvent.change(count, {target:{value:'1'}});
  calculate();
  fireEvent.click(await screen.findByRole('checkbox'));
  expect(screen.getByRole('button',{name:'Exportar JSON'})).toBeEnabled();
  for (const value of ['1e-400', '-1e-400', '0.99999999999999999999', '1.00000000000000000001']) {
    fireEvent.change(count, {target:{value}});
    calculate();
    await screen.findByRole('alert');
    expect(screen.queryByRole('button',{name:'Exportar JSON'})).not.toBeInTheDocument();
  }
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('retains the stricter midazolam weight condition', async () => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(makeCatalog('status-midazolam',
    {key:'weight_kg',label:'Peso verificado (kg)',kind:'number',minimum:1,maximum:180,exclusive_minimum:40}))).mockResolvedValue(response(result));
  await mountAcute('status-midazolam');
  fireEvent.change(screen.getByLabelText('Peso verificado (kg)'),{target:{value:'40'}}); calculate();
  expect(await screen.findByRole('alert')).toHaveTextContent('límites específicos');
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Peso verificado (kg)'),{target:{value:'41'}}); calculate();
  await screen.findByRole('checkbox');
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('does not apply kg limits to anticoagulant units', async () => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(makeCatalog('reversal-ufh',
    {key:'recent_ufh_units',label:'UFH reciente (U)',kind:'number'}))).mockResolvedValue(response(result));
  await mountAcute('reversal-ufh');
  fireEvent.change(screen.getByLabelText('UFH reciente (U)'),{target:{value:'0.5'}}); calculate();
  await screen.findByRole('checkbox');
  expect(wireValues(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).inputs).toEqual({recent_ufh_units:.5});
});

it.each(['0.99999999999999999999','180.000000000000000001'])('Calculator blocks out-of-range URL weight %s before rounding', async weight => {
  renderAt(`/calculator?drug=norepinephrine&weight=${weight}&dose=0.05`,[{path:'/calculator',element:<Calculator/>}]);
  expect(await screen.findByText('Enter a weight between 1 and 180 kg, inclusive.')).toBeVisible();
  expect(screen.queryByTestId('rate-display')).not.toBeInTheDocument();
});

it.each(['1','180'])('Calculator retains an exact permitted weight %s', async weight => {
  renderAt(`/calculator?drug=norepinephrine&weight=${weight}&dose=0.05`,[{path:'/calculator',element:<Calculator/>}]);
  expect(await screen.findByTestId('rate-display')).toBeVisible();
  expect(screen.getByTestId('calc-weight')).toHaveValue(weight);
});

it('H2: an embedded proposal keeps the explicitly selected source representation at the real request boundary',async()=>{
 const chosen={schema:'clinical-decimal/v1' as const,whole:'70',fraction:'125',unit:'kg',origin:{kind:'explicit_choice' as const,raw:'70.125',interpretation:'decimal' as const}};
 const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(makeCatalog('status-lorazepam'))).mockResolvedValue(response(result));
 await renderAt('/acute',[{path:'/acute',element:<AcuteMedications embedded initialRegimen="status-lorazepam" initialValues={{weight_kg:chosen}}/>}],'es');
 await screen.findByLabelText('Peso verificado (kg)');calculate();await screen.findByRole('checkbox');
 const payload=JSON.parse(String(fetcher.mock.calls.at(-1)?.[1]?.body));expect(payload.inputs.weight_kg).toEqual(chosen);
});
