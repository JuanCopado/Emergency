import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AcuteMedications from '../pages/AcuteMedications';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const catalog = {source_revision:'revision-a',regimens:[{id:'fixture',label:'Fixture',group:'fixture',group_label:'Grupo de prueba',drug:'Fixture',route:'IV',dose_unit:'mg',fields:[{key:'weight',label:'Entrada numérica',kind:'number'}],source:{body:'Advertencia canónica íntegra',preamble:'Contexto'},limitations:['Límite de prueba']}]};
const result = {dose:7,dose_unit:'mg',clinical_status:'CLINICALLY_PENDING',monitoring_and_warnings:'Advertencia canónica íntegra',components:{bolus_mg:7,infusion_duration_min:120},correction_ceiling_mmol_l:8};
const outcome = {blocked:false,alerts:[],result,report:{snapshot:result,sections:[['Estado',['CLINICALLY_PENDING']],['Advertencias',['Advertencia canónica íntegra']]]}};
const response = (value:unknown, ok=true) => ({ok,json:async () => value}) as Response;
async function mount() {
  renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}], 'es');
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

it('presents a decision workflow with actions and no fictitious dose or pump fields',async () => {
  const decision = {...result, result_kind:'decision_support', dose:null, dose_unit:null,
    decision_support:'Identificar el anticoagulante antes de seleccionar la reversión.',
    next_actions:['Obtener historia de medicación.','Solicitar pruebas según el agente identificado.']};
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response({...outcome,result:decision}));
  await mount(); enter('70'); calculate();
  await screen.findByRole('heading',{name:'Orientación clínica y siguientes pasos'});
  expect(screen.getByText('Identificar el anticoagulante antes de seleccionar la reversión.')).toBeVisible();
  expect(screen.getByText(/Obtener historia de medicación\./)).toBeVisible();
  expect(document.querySelector('[data-result="dose"]')).toBeNull();
  expect(document.querySelector('[data-result="pump_ml_h"]')).toBeNull();
  expect(screen.getByRole('button',{name:'Exportar JSON'})).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('button',{name:'Exportar JSON'})).toBeEnabled();
});

it('omits inactive preparation data after changing to a dose-only mode',async () => {
  const conditional = {...catalog, regimens:[{...catalog.regimens[0],fields:[
    {key:'scope',label:'Alcance del cálculo',kind:'choice',options:['dose_only','prepared']},
    {key:'volume',label:'Volumen final',kind:'number',required_if:{key:'scope',equals:'prepared'}},
  ]}]};
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(conditional)).mockResolvedValue(response(outcome));
  await mount();
  expect(screen.queryByLabelText('Volumen final')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Alcance del cálculo'),{target:{value:'prepared'}});
  fireEvent.change(screen.getByLabelText('Volumen final'),{target:{value:'100'}});
  fireEvent.change(screen.getByLabelText('Alcance del cálculo'),{target:{value:'dose_only'}});
  expect(screen.queryByLabelText('Volumen final')).not.toBeInTheDocument();
  calculate(); await screen.findByRole('region',{name:'Resultado farmacológico'});
  expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)).inputs).toEqual({scope:'dose_only'});
});

it('shows a localized unavailable state with working alternatives when the catalogue cannot load', async () => {
  vi.spyOn(globalThis,'fetch').mockRejectedValue(new Error('Local API session is not configured.'));
  renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}], 'es');
  const state = await screen.findByTestId('acute-unavailable');
  expect(state).toHaveTextContent('Medicación urgente no disponible ahora');
  expect(screen.getByRole('link',{name:'Calculadora de perfusiones'})).toHaveAttribute('href','/calculator');
  expect(screen.getByRole('link',{name:'Fichas de fármacos'})).toHaveAttribute('href','/drugs');
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(screen.getByRole('alert')).toHaveTextContent('Local API session is not configured.');
});

it.each(['es','pt'])('starts with the clinical problem and clears the previous phase in %s',async lang=>{
 const options=['initial','mixed'].map(id=>({...catalog.regimens[0],id,label:id,group:'insulin',fields:[
   {key:'weight_kg',kind:'number',label:'kg'},
   {key:'potassium_mmol_l',kind:'number',label:'K+'},
   {key:'allergy_contraindication_present',kind:'boolean',label:'Alergia'}
 ]}));
 const api=vi.spyOn(globalThis,'fetch').mockResolvedValue(response({...catalog,regimens:options}));
 const {container}=await renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications/>}],lang);
 await screen.findByTestId('acute-path');
 expect(screen.queryByTestId('acute-form')).toBeNull();
 fireEvent.click(container.querySelector('[data-group="insulin"]')!);
 expect(container.querySelectorAll('[data-regimen]')).toHaveLength(2);
 fireEvent.click(container.querySelector('[data-regimen="initial"]')!);
 fireEvent.click(screen.getByText(/caso individual/i));
 expect(container.querySelectorAll('[data-field]')).toHaveLength(3);
 fireEvent.change(screen.getByLabelText('kg'),{target:{value:'70'}});
 fireEvent.click(screen.getByRole('button',{name:/primer dato|primeiro dado/i}));
 expect(document.activeElement).toBe(screen.getByLabelText('K+'));
 fireEvent.click(screen.getByRole('button',{name:/Cambiar pauta|Mudar esquema/i}));
 fireEvent.click(container.querySelector('[data-regimen="mixed"]')!);
 expect(screen.getByLabelText('kg')).toHaveValue('');
 expect(screen.getByLabelText('Alergia')).toHaveValue('');
 expect(api).toHaveBeenCalledTimes(1);
});

it('P1 idioma: la fuente canónica inglesa se marca TRADUCCIÓN CLÍNICA PENDIENTE y el original solo se abre a petición',async () => {
  vi.spyOn(globalThis,'fetch').mockResolvedValue(response(catalog));
  await mount();
  const region=screen.getByRole('region',{name:'Fuente y precauciones'});
  const pending=region.querySelector('[data-translation-status="pending"]')!;
  expect(pending.textContent).toContain('TRADUCCIÓN CLÍNICA PENDIENTE');
  const original=pending.querySelector('details[data-original-source]')!;
  expect(original.getAttribute('lang')).toBe('en');
  expect(original.hasAttribute('open')).toBe(false);
  expect(original.querySelector('summary')?.textContent).toBe('Consultar el original en inglés (voluntario)');
});


it('P1 idioma: informe, avisos, exportación e impresión se etiquetan como formato de la fuente',async () => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(outcome));
  await mount(); enter('70'); calculate();
  const region=await screen.findByRole('region',{name:'Resultado farmacológico'});
  const labels=()=>[...document.querySelectorAll('[data-translation-status="source-original"]')];
  expect(region.querySelector('[data-translation-status="source-original"] + [data-testid="acute-warnings"]')).not.toBeNull();
  // Preview and print render the backend sections unchanged (the backend persists the notice): no UI-only label that the downloaded files would lack.
  expect(screen.getByTestId('acute-export-content').querySelector('[data-translation-status]')).toBeNull();
  expect(labels()[0]?.textContent).toContain('TRADUCCIÓN CLÍNICA PENDIENTE');
  expect(labels()[0]?.textContent).toContain('No es una traducción');
  fireEvent.click(screen.getByRole('checkbox'));
  expect(document.querySelector('.acute-print-sheet [data-print-body]')?.textContent).toBe(screen.getByTestId('acute-export-content').textContent);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('P1 idioma: la exportación pide el original canónico sin idioma; los bytes son los del backend con su aviso persistido',async () => {
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(outcome))
    .mockResolvedValueOnce(response({filename:'out.json',mime_type:'application/json',content_base64:'e30='}));
  vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  await mount(); enter('70'); calculate(); await screen.findByRole('checkbox');
  fireEvent.click(screen.getByRole('checkbox')); fireEvent.click(screen.getByRole('button',{name:'Exportar JSON'}));
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(3));
  const body=JSON.parse(String((fetcher.mock.calls[2]?.[1] as RequestInit).body));
  expect(Object.keys(body).sort()).toEqual(['calculation','confirmed','expected_result','format']);
});

it('C22 v4: la impresión repite en cada página el encabezado de borrador del backend, el mismo de PDF/DOCX',async () => {
  const header='BORRADOR NO VALIDADO · Farmacología aguda · CLINICALLY_PENDING · no es una orden médica';
  const withHeader={...outcome,report:{...outcome.report,running_header:header}};
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response(withHeader));
  await mount(); enter('70'); calculate();
  await screen.findByRole('region',{name:'Resultado farmacológico'});
  fireEvent.click(screen.getByRole('checkbox'));
  const notice=document.querySelector('.acute-print-sheet thead [data-print-running-notice]');
  expect(notice?.textContent).toBe(header);
  expect(screen.getByTestId('acute-export-content').textContent).not.toContain(header);
});
