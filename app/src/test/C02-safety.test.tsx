import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import AcuteMedications from '../pages/AcuteMedications';
import { LANGUAGES } from '../i18n';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const catalog = {source_revision:'revision-a',regimens:[{id:'fixture',label:'Fixture',group:'fixture',group_label:'Grupo de prueba',drug:'Fixture',route:'IV',dose_unit:'mg',fields:[{key:'weight',label:'Entrada numérica',kind:'number'}],source:{body:'Advertencia canónica íntegra',preamble:'Contexto'},limitations:['Límite de prueba']}]};
const result = {dose:7,dose_unit:'mg',clinical_status:'CLINICALLY_PENDING',monitoring_and_warnings:'Advertencia canónica íntegra',components:{bolus_mg:7,infusion_duration_min:120},correction_ceiling_mmol_l:8};
const outcome = {blocked:false,alerts:[],result,report:{snapshot:result,sections:[['Estado',['CLINICALLY_PENDING']],['Advertencias',['Advertencia canónica íntegra']]]}};
const response = (value:unknown, ok=true) => ({ok,json:async () => value}) as Response;
async function mount() {
  await renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}],'es');
  await screen.findByRole('option',{name:'Grupo de prueba'});
  fireEvent.change(screen.getByLabelText('Grupo farmacológico'),{target:{value:'fixture'}});
  fireEvent.change(screen.getByLabelText('Indicación y opción'),{target:{value:'fixture'}});
}
const enter = (value:string) => fireEvent.change(screen.getByLabelText('Entrada numérica'),{target:{value}});
const calculate = () => fireEvent.click(screen.getByRole('button',{name:'Comprobar y calcular'}));

it('rejects malformed and nonfinite numbers before HTTP calculation',async () => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValue(response(catalog));
  await mount();
  for(const value of ['', 'NaN','Infinity','1e309','70kg']) {
    enter(value); calculate(); await screen.findByRole('alert');
    expect(screen.queryByRole('region',{name:'Resultado farmacológico'})).not.toBeInTheDocument();
  }
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it.each(['edit','group'])('discards a late calculation after %s',async action => {
  let resolve!:(value:Response)=>void;
  const pending=new Promise<Response>(r => {resolve=r;});
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockReturnValueOnce(pending);
  await mount(); enter('70'); calculate();
  if(action==='edit') enter('71'); else fireEvent.change(screen.getByLabelText('Grupo farmacológico'),{target:{value:''}});
  await act(async () => {resolve(response(outcome));});
  expect(screen.queryByRole('region',{name:'Resultado farmacológico'})).not.toBeInTheDocument();
});

it('requires confirmation and clears result, exports and print when inputs change',async () => {
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(outcome));
  await mount(); enter('70'); calculate();
  await screen.findByRole('region',{name:'Resultado farmacológico'});
  expect(screen.getByRole('button',{name:'Exportar JSON'})).toBeDisabled();
  expect(screen.getByText('Componentes y secuencia (no intercambiables)')).toBeVisible();
  expect(screen.getByText('Límite acumulado de corrección de Na (mmol/L; no objetivo)')).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('button',{name:'Exportar JSON'})).toBeEnabled();
  expect(document.querySelector('.acute-print-sheet')).not.toBeNull();
  enter('71');
  expect(document.querySelector('.acute-print-sheet')).toBeNull();
  expect(screen.queryByRole('button',{name:'Exportar JSON'})).not.toBeInTheDocument();
});

it('cannot export a blocked outcome',async () => {
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response({blocked:true,alerts:[{code:'review',message:'Revisión requerida'}]}));
  await mount(); enter('70'); calculate();
  await screen.findByText('Cálculo bloqueado');
  expect(screen.getByRole('alert')).toHaveTextContent('Revisión requerida');
  expect(screen.queryByRole('button',{name:'Exportar JSON'})).not.toBeInTheDocument();
});

it('discards an export response after editing inputs',async () => {
  let resolve!:(value:Response)=>void;
  const pending=new Promise<Response>(r => {resolve=r;});
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(outcome)).mockReturnValueOnce(pending);
  const anchor=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  await mount(); enter('70'); calculate(); await screen.findByRole('checkbox');
  fireEvent.click(screen.getByRole('checkbox')); fireEvent.click(screen.getByRole('button',{name:'Exportar JSON'}));
  enter('71');
  await act(async()=>{resolve(response({filename:'out.json',mime_type:'application/json',content_base64:'e30='}));});
  expect(anchor).not.toHaveBeenCalled();
  expect(screen.queryByRole('region',{name:'Resultado farmacológico'})).not.toBeInTheDocument();
});

// C02 — keyboard and accessible names (no new fixtures; reuses catalog/outcome above).
const tabTo = async (user: ReturnType<typeof userEvent.setup>, element: HTMLElement) => {
  for (let i = 0; i < 60 && document.activeElement !== element; i++) await user.tab();
  expect(element).toHaveFocus();
};

it('exposes accessible names for group, indication, source, form, field and confirmation',async () => {
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(outcome));
  await mount();
  expect(screen.getByRole('combobox',{name:'Grupo farmacológico'})).toBeInTheDocument();
  expect(screen.getByRole('combobox',{name:'Indicación y opción'})).toBeInTheDocument();
  expect(screen.getByRole('region',{name:'Fuente y precauciones'})).toBeInTheDocument();
  expect(screen.getByRole('form',{name:'Datos farmacológicos'})).toBeInTheDocument();
  expect(screen.getByRole('textbox',{name:'Entrada numérica'})).toBeInTheDocument();
  enter('70'); calculate();
  expect(await screen.findByRole('checkbox',{name:/Confirmo haber revisado el resultado completo/})).not.toBeChecked();
});

it('reaches selection, calculation, confirmation and export with the keyboard only',async () => {
  const user = userEvent.setup();
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(outcome))
    .mockResolvedValueOnce(response({filename:'out.json',mime_type:'application/json',content_base64:'e30='}));
  const anchor=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  // jsdom has no object URLs; stub them only for this download and restore afterwards.
  const urlApi = URL as unknown as Record<string, unknown>;
  const original = {create: urlApi.createObjectURL, revoke: urlApi.revokeObjectURL};
  urlApi.createObjectURL = vi.fn(() => 'blob:test'); urlApi.revokeObjectURL = vi.fn();
  try {
  await renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}],'es');
  await screen.findByRole('option',{name:'Grupo de prueba'});
  const group = screen.getByRole('combobox',{name:'Grupo farmacológico'});
  await tabTo(user, group); await user.selectOptions(group,'fixture');
  const indication = screen.getByRole('combobox',{name:'Indicación y opción'});
  await tabTo(user, indication); await user.selectOptions(indication,'fixture');
  await tabTo(user, screen.getByRole('textbox',{name:'Entrada numérica'}));
  await user.keyboard('70{Enter}');
  const checkbox = await screen.findByRole('checkbox');
  await tabTo(user, checkbox); await user.keyboard(' ');
  expect(checkbox).toBeChecked();
  const exportJson = screen.getByRole('button',{name:'Exportar JSON'});
  await tabTo(user, exportJson); await user.keyboard('{Enter}');
  await waitFor(() => expect(anchor).toHaveBeenCalledTimes(1));
  expect(fetcher).toHaveBeenCalledTimes(3);
  } finally { urlApi.createObjectURL = original.create; urlApi.revokeObjectURL = original.revoke; }
});

it('shows a visible STOP label with the blocked state and no confirmation',async () => {
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response({blocked:true,alerts:[{code:'review',message:'Revisión requerida'}]}));
  await mount(); enter('70'); calculate();
  expect(await screen.findByRole('heading',{name:'Cálculo bloqueado'})).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent(/^STOP: Revisión requerida$/);
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

it.each(LANGUAGES.map(l=>l.code))('%s repeats focus and rejects both contradictory STOP responses', async lang => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog));
  await renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}],lang);
  await screen.findByRole('option',{name:'Grupo de prueba'});
  fireEvent.change(screen.getByTestId('acute-group'),{target:{value:'fixture'}});
  fireEvent.change(screen.getByTestId('acute-regimen'),{target:{value:'fixture'}});
  const form = screen.getByTestId('acute-form');
  const field = screen.getByLabelText('Entrada numérica');
  for (let i=0;i<2;i++) {
    field.blur();
    fireEvent.submit(form);
    expect(field).toHaveFocus();
  }
  expect(fetcher).toHaveBeenCalledTimes(1);
  for (const blocked of [true,false]) {
    const message = 'STOP: SYNTHETIC '+String(blocked);
    fetcher.mockResolvedValueOnce(response({...outcome,blocked,alerts:[{code:'review',severity:'STOP',message}]}));
    enter(blocked?'70':'71');
    fireEvent.submit(form);
    expect(await screen.findByText(message)).toBeVisible();
    expect(screen.getByText('review')).toBeVisible();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByTestId('acute-warnings')).toBeNull();
    expect(screen.queryByTestId('acute-export')).toBeNull();
  }
});

it.each([{blocked:true}, {blocked:false,alerts:[{message:'STOP: SYNTHETIC',code:'review'}]},
  {blocked:false,alerts:[null]}])('rejects malformed alert contracts %#',async payload=>{
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog))
    .mockResolvedValueOnce(response({...payload,result}));
  await mount();enter('70');calculate();
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByTestId('acute-export')).toBeNull();
});
