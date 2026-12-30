/// <reference types="node" />
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import i18n, { LANGUAGES, intlLocale } from '../i18n';
import { acuteText } from '../i18n/acuteText';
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

describe('Real JBDS insulin preparation across registered languages', () => {
let liveInsulin: { catalog: unknown; cases: {
  id: string; inputs: Record<string, string | number | boolean>;
  outcome: unknown;
}[] };
beforeAll(() => {
  // Exercise real backend contracts/results across the HTTP rendering boundary.
  // Synthetic pre-edit fixtures plus the owner-requested boundary weights.
  const script = [
    'import json,sys', 'from pathlib import Path',
    'sys.path.insert(0,"clinical/scripts")',
    'from acute_medication_api import catalog,calculate_request',
    'c=catalog();c["regimens"]=[r for r in c["regimens"] if r["model"]=="insulin"]',
    'b=json.loads(Path("clinical/tests/fixtures/insulin_preparation_5112817a.json").read_text())',
    'cases=[next(x for x in b["cases"] if x["regimen_id"]==r["id"]) for r in c["regimens"]]',
    'cases=cases+[{**x,"inputs":{**x["inputs"],"weight_kg":w}} for x in cases for w in (1,49.5,50,55,59,59.5,60,100,140,140.5,150,150.5,180)]',
    'print(json.dumps({"catalog":c,"cases":[{"id":x["regimen_id"],"inputs":x["inputs"],"outcome":calculate_request({"regimen_id":x["regimen_id"],"inputs":x["inputs"],"source_revision":c["source_revision"]})} for x in cases]}))',
  ].join('\n');
  liveInsulin = JSON.parse(execFileSync('python', ['-c', script], {
    cwd: resolve(process.cwd(), '..'), encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, maxBuffer: 32 * 1024 * 1024,
  }));
});

it.each(LANGUAGES.flatMap(language =>
  ['insulin-dka','insulin-mixed','insulin-dextrose','insulin-hhs'].map(id => [language.code,id]),
))('shows real JBDS preparation and unchanged pump result in %s / %s', async (lang, id) => {
  const synthetic = liveInsulin.cases.find(c => c.id === id)!;
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(liveInsulin.catalog))
    .mockResolvedValueOnce(response(synthetic.outcome));
  await renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications initialRegimen={id}/>}],lang);
  await waitFor(() => expect(document.querySelector('[data-selected-regimen]')).toHaveAttribute('data-selected-regimen',id));
  // The catalog renders the selected row before its initial-value effect has
  // settled. Drain that async React turn before synthesizing input events;
  // keep every clinical preparation/pump oracle below unchanged.
  await act(async()=>{});
  for (const [key, value] of Object.entries(synthetic.inputs)) {
    const control = document.querySelector(`[data-field="${key}"]`);
    expect(control,key).not.toBeNull();
    fireEvent.change(control!,{target:{value:typeof value==='boolean'?(value?'yes':'no'):String(value)}});
  }
  await act(async()=>{fireEvent.submit(screen.getByTestId('acute-form'));});
  await waitFor(() => expect(document.querySelector('[data-result="preparation"]')).toHaveTextContent('JBDS 02 (marzo 2023, p.27)'));
  expect(document.querySelector('[data-result="preparation"]')).toHaveTextContent('50 unidades');
  expect(document.querySelector('[data-result="preparation"]')).toHaveTextContent('JBDS 06 (febrero 2022, p.38)');
  const expectedPump = new Intl.NumberFormat(intlLocale(lang),{useGrouping:false,numberingSystem:'latn'}).format(id==='insulin-dka'||id==='insulin-mixed'?0.1:0.05);
  expect(document.querySelector('[data-result="pump_ml_h"]')).toHaveTextContent(expectedPump);
  const preparation = document.querySelector('[data-result="preparation"]')?.textContent ?? '';
  expect(preparation.replace(/\s+/g,'')).not.toMatch(/100-?(?:units?|unidades|UI).{0,100}?100-?mL/i);
  expect(document.body.textContent?.replace(/\s+/g,'')).not.toContain('100unitsinafinalvolumeof100mL');
  const backend = synthetic.outcome as { result: { monitoring_and_warnings: string } };
  for (const sentence of [
    'For DKA or mixed DKA/HHS, use soluble/regular insulin IV at 0.1 units/kg/h after the potassium safety gate.',
    'Prime tubing according to local protocol.',
    'Do not routinely give an insulin bolus when the infusion can start promptly.',
  ]) expect(backend.result.monitoring_and_warnings).toContain(sentence);
  if (lang!=='en') expect(document.querySelector('[data-translation-status="pending"]')).not.toBeNull();
});

it.each(LANGUAGES.flatMap(language =>
  ['insulin-dka','insulin-mixed','insulin-hhs','insulin-dextrose'].flatMap(id =>
    [1,49.5,50,55,59,59.5,60,100,140,140.5,150,150.5,180].map(weight => [language.code,id,weight] as const)),
))('renders conditional dose advice, original and unchanged pump in %s / %s / %s kg', async (lang, id, weight) => {
  const synthetic = liveInsulin.cases.find(c => c.id === id && c.inputs.weight_kg === weight)!;
  const backend = synthetic.outcome as { blocked: boolean; result: { dose: number; pump_ml_h: number; warnings?: string[] } };
  vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(response(liveInsulin.catalog))
    .mockResolvedValueOnce(response(synthetic.outcome));
  await renderAt('/acute-medications',[{path:'/acute-medications',element:<AcuteMedications initialRegimen={id}/>}],lang);
  await waitFor(() => expect(document.querySelector('[data-selected-regimen]')).toHaveAttribute('data-selected-regimen',id));
  for (const [key,value] of Object.entries(synthetic.inputs)) {
    fireEvent.change(document.querySelector(`[data-field="${key}"]`)!,{target:{value:typeof value==='boolean'?(value?'yes':'no'):String(value)}});
  }
  fireEvent.submit(screen.getByTestId('acute-form'));
  await waitFor(() => expect(document.querySelector('[data-result="pump_ml_h"]')).not.toBeNull());
  const applicable = (id==='insulin-dka'||id==='insulin-mixed') && weight>150;
  const hhsApplicable = id==='insulin-hhs' && (weight<60||weight>140);
  const bandApplicable = id==='insulin-hhs' && weight>=50 && weight<60;
  const warningCount = applicable?2:hhsApplicable?1:0;
  expect(backend.blocked).toBe(false);
  expect(screen.queryAllByTestId('acute-dose-advice')).toHaveLength(warningCount);
  for (const warning of backend.result.warnings??[]) {
    expect(warning).toContain(hhsApplicable?'JBDS 06':'JBDS 02');
    expect(warning).not.toContain(hhsApplicable?'JBDS 02':'JBDS 06');
    expect(warning.includes('row "50-59*"')).toBe(bandApplicable);
    if(bandApplicable) {
      expect(warning).toContain('whose printed lower threshold is <50 kg');
      expect(warning).toContain('internal source discrepancy');
      expect(warning).toContain('owner decision (2026-12-21); no automatic dose cap or block');
    }
  }
  expect(document.querySelector('[data-result="dose"]')).toHaveTextContent(new Intl.NumberFormat(intlLocale(lang),{useGrouping:false,numberingSystem:'latn'}).format(backend.result.dose));
  expect(document.querySelector('[data-result="pump_ml_h"]')).toHaveTextContent(new Intl.NumberFormat(intlLocale(lang),{useGrouping:false,numberingSystem:'latn'}).format(backend.result.pump_ml_h));
  for (const [index,warning] of (backend.result.warnings??[]).entries()) {
    const shown=screen.getAllByTestId('acute-dose-advice')[index];
    expect(shown).toHaveTextContent(warning);
    expect(shown).toHaveTextContent(acuteText(warning,lang));
    expect(warning).toContain('original in English');
    if(lang==='es') expect(shown).toHaveTextContent('Condición de la fuente');
    if(lang==='pt') expect(shown).toHaveTextContent('Condição da fonte');
  }
  fireEvent.click(screen.getByRole('checkbox'));
  expect(document.querySelector('.acute-print-sheet')).not.toBeNull();
  for(const warning of backend.result.warnings??[]) expect(document.querySelector('.acute-print-sheet')).toHaveTextContent(warning);
  const alternate=lang==='es'?'pt':'es';
  for(const language of [alternate,lang]) {
    await act(async()=>{await i18n.changeLanguage(language);});
    expect(screen.queryAllByTestId('acute-dose-advice')).toHaveLength(warningCount);
    for(const [index,warning] of (backend.result.warnings??[]).entries()) {
      expect(screen.getAllByTestId('acute-dose-advice')[index]).toHaveTextContent(acuteText(warning,language));
      expect(document.querySelector('.acute-print-sheet')).toHaveTextContent(warning);
    }
    expect(document.querySelector('[data-result="pump_ml_h"]')).toHaveTextContent(new Intl.NumberFormat(intlLocale(language),{useGrouping:false,numberingSystem:'latn'}).format(backend.result.pump_ml_h));
  }
  fireEvent.change(document.querySelector('[data-field="weight_kg"]')!,{target:{value:weight===150?'151':'150'}});
  expect(screen.queryAllByTestId('acute-dose-advice')).toHaveLength(0);
  expect(document.querySelector('.acute-print-sheet')).toBeNull();
});
});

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
