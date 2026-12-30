import administrationPT from '../i18n/acuteAdministration.json';
import AcuteDirectory from './AcuteDirectory';
import {acuteText} from '../i18n/acuteText';
import {numericUnitPresentation} from '../i18n/numericUnits';
import CountryReferences from '../components/CountryReferences';
import { localRevisionHeaders } from '../lib/individualTransport';
import { useClinicalUi } from '../i18n/useClinicalUi';
import ClinicalValue from '../components/ClinicalValue';
import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import {clinicalNumber, numericTransport,decimalBoundary,numericText,type NumericEntry,type NumericContract} from '../lib/clinicalNumber';
import {useNumericEntries} from '../lib/useNumericEntries';
import { parsePatientWeight } from '../lib/patientWeight';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useEpisodeWeight } from '../clinical-note/draft';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import unavailableCopy from './acuteUnavailable.locales.json';

type Field = {key:string; label:string; kind:'number'|'boolean'|'choice'; unit?:string; integer?:boolean; expected?:unknown; options?:string[]; option_labels?:Record<string,string>; required_if?:{key:string; equals:string}; minimum?:number; maximum?:number; exclusive_minimum?:number; exclusive_maximum?:number};
type Regimen = {administration?:string; model?:string; dose?:number|null; maximum?:{value:number}|null;id:string; label:string; group:string; group_label:string; drug:string; route:string|null; dose_unit:string|null; fields:Field[]; source:{module?:string;body:string; preamble:string; contract_review?:{body:string}}; limitations:string[]};
type Catalog = {source_revision:string; regimens:Regimen[]};
type Result = Record<string, unknown>;
type Report = {snapshot:Result; sections:[string,string[]][]; running_header?:string};
type Outcome = {blocked:boolean; alerts:{code:string;message:string;severity?:string}[]; result?:Result; report?:Report};
const base = (import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/, '');
async function post<T,>(path:string, body:unknown):Promise<T> {
  const response = await fetch(`${base}/api/acute-medications/${path}`, {method:'POST', headers:{'Content-Type':'application/json',...localRevisionHeaders()}, cache:'no-store', body:JSON.stringify(body)});
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || `Error ${response.status}`);
  return value as T;
}

const calculationFields = {indication:'Indicación', drug:'Fármaco', route:'Vía', dose:'Dosis', dose_unit:'Unidad de dosis', components:'Componentes y secuencia (no intercambiables)', correction_ceiling_mmol_l:'Límite acumulado de corrección de Na (mmol/L; no objetivo)', concentration:'Concentración y función', withdrawal_ml:'Volumen extraído del producto (mL)', administration_volume_ml:'Volumen de administración (mL)', pump_ml_h:'Velocidad de bomba (mL/h)', duration_min:'Duración (min)', amount_per_hour:'Cantidad por hora', amount_per_hour_unit:'Unidad por hora', maximum:'Máximo', preparation:'Preparación / dilución', compatibility:'Compatibilidad', stability:'Estabilidad', administration:'Administración', limitations:'Datos ausentes / límites'};
const decisionFields = {indication:'Situación evaluada', decision_support:'Orientación clínica', next_actions:'Siguientes pasos', limitations:'Alcance y límites'};
const fieldActive = (field:Field, values:Record<string,string>) => !field.required_if || values[field.required_if.key] === field.required_if.equals;

// Contract data from the server. Never parse it out of the visible label.
const numericUnit=(field:Field)=>field.key==='weight_kg'?'kg':field.unit??'';
const numericContract=(field:Field):NumericContract=>({unit:numericUnit(field),integer:field.integer===true||(typeof field.expected==='number'&&Number.isInteger(field.expected)),
  ...(field.minimum!==undefined?{minimum:decimalBoundary(field.minimum)}:{}),...(field.maximum!==undefined?{maximum:decimalBoundary(field.maximum)}:{}),
  ...(field.exclusive_minimum!==undefined?{minimum:decimalBoundary(field.exclusive_minimum),exclusiveMinimum:true}:{}),
  ...(field.exclusive_maximum!==undefined?{maximum:decimalBoundary(field.exclusive_maximum),exclusiveMaximum:true}:{}),
  ...(field.key==='weight_kg'?{minimum:decimalBoundary(Math.max(1,field.minimum??1,field.exclusive_minimum??1)),maximum:decimalBoundary(Math.min(180,field.maximum??180,field.exclusive_maximum??180)),
    exclusiveMinimum:field.exclusive_minimum!==undefined&&field.exclusive_minimum>=Math.max(1,field.minimum??1),
    exclusiveMaximum:field.exclusive_maximum!==undefined&&field.exclusive_maximum<=Math.min(180,field.maximum??180)}:{})});

export default function AcuteMedications({initialRegimen, embedded = false, initialValues}:{initialRegimen?:string; embedded?:boolean; initialValues?:Record<string,NumericEntry>} = {}) {
  const ui = useClinicalUi();
  const display = (value: unknown) => value == null ? ui("No especificado en la fuente; requiere verificación profesional") : <ClinicalValue value={typeof value==='string'?acuteLabel(value):value} />;
  const [catalog, setCatalog] = useState<Catalog>();
  const [group, setGroup] = useState('');
  const [id, setId] = useState(initialRegimen??'');
  const numeric=useNumericEntries(`acute:${id}`);
  const [values, setValues] = useState<Record<string,string>>({});
  const episodeWeight = useEpisodeWeight();
  const [weightFromEpisode, setWeightFromEpisode] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const [calculation, setCalculation] = useState<unknown>();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const [searchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const acuteLabel=(v:string)=>acuteText(v,i18n.resolvedLanguage);
  const unavailable = unavailableCopy[i18n.resolvedLanguage as keyof typeof unavailableCopy] ?? unavailableCopy.en;
  useEffect(() => {
    let alive = true; const counter = revision;
    post<Catalog>('catalog', {}).then(value => {if (alive) setCatalog(value);}).catch(e => {if (alive) setError(String(e));});
    return () => {alive = false; counter.current++;};
  }, []);
  // FAST hand-off (?regimen=): only preselects an accepted contract; confirmations and inputs stay with the physician.
  const requested = initialRegimen ?? searchParams.get('regimen');
  useEffect(() => {
    const match = requested ? catalog?.regimens.find(r => r.id === requested) : undefined;
    if (!match) return;
    setGroup(match.group); setId(match.id);
    // Detected data only fills the numeric inputs this contract defines; every confirmation stays unchecked.
    const keys = new Set(match.fields.filter(f => f.kind === 'number').map(f => f.key));
    setValues(Object.fromEntries(Object.entries(initialValues ?? {}).filter(([key]) => keys.has(key)).map(([key,value])=>[key,numericText(value)])));
  }, [catalog, requested]); // eslint-disable-line react-hooks/exhaustive-deps
  const initialNumericSeed=useRef('');
  const rememberInitial=numeric.remember;
  useEffect(()=>{
    const identity=`${catalog?.source_revision}:${id}`;
    if(!id||id!==requested||!catalog||initialNumericSeed.current===identity)return;
    initialNumericSeed.current=identity;
    const row=catalog.regimens.find(r=>r.id===id);
    for(const field of row?.fields??[])if(field.kind==='number'&&typeof initialValues?.[field.key]==='object')rememberInitial(field.key,initialValues[field.key]!);
  },[catalog,id,requested,initialValues,rememberInitial]);
  const clear = () => {revision.current++; setOutcome(undefined); setConfirmed(false); setCalculation(undefined); setError(''); setBusy(false);};
  const regimen = catalog?.regimens.find(r => r.id === id);
  // Episode continuity: weight already written in the note pre-fills an empty field (read-only, editable, flagged).
  const hasWeightField = !!regimen?.fields.some(f => f.key === 'weight_kg');
  const {remember:rememberNumeric}=numeric;
  useEffect(() => {
    if (embedded || !hasWeightField || episodeWeight === null) return;
    rememberNumeric('weight_kg',episodeWeight);
    setValues(v => v.weight_kg ? v : {...v, weight_kg: numericText(episodeWeight)});
    setWeightFromEpisode(true);
  }, [id, hasWeightField, episodeWeight, embedded,rememberNumeric]);
  async function calculate(event:FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    let invalidField: string | undefined;
    event.preventDefault(); clear();
    if (!catalog || !regimen) return;
    const current = revision.current;
    try {
      const inputs:Record<string,unknown> = {};
      for (const f of regimen.fields) {
        if (!fieldActive(f, values)) continue;
        invalidField = f.key;
        const value = f.kind === 'number' ? values[f.key] : values[f.key]?.trim();
        if (!value) throw new Error(ui("{{label}}: dato obligatorio sin documentar.", {label:f.label}));
        if (f.kind === 'number') {
          const integerGate = f.integer === true || (typeof f.expected === 'number' && Number.isInteger(f.expected));
          const parsed = clinicalNumber(numeric.entry(f.key,value,numericUnit(f)),{...numericContract(f),integer:integerGate});
          if (parsed === null) {
            if(f.key==='weight_kg'&&clinicalNumber(numeric.entry(f.key,value,numericUnit(f)),{unit:'kg'})!==null){
              if(parsePatientWeight(numeric.entry(f.key,value,numericUnit(f)))===null)throw new Error(ui("El peso debe estar entre 1 y 180 kg, ambos incluidos."));
              throw new Error(ui("El peso no cumple los límites específicos de esta pauta."));
            }
            throw new Error(`${acuteLabel(f.label)}: ${t('scores.invalidNumber')}`);
          }
          const number = f.key === 'weight_kg' ? parsePatientWeight(numeric.entry(f.key,value,numericUnit(f))) : parsed;
          if (f.key === 'weight_kg') {
            if (number === null) throw new Error(ui("El peso debe estar entre 1 y 180 kg, ambos incluidos."));
            if ((f.minimum !== undefined && number < f.minimum) || (f.maximum !== undefined && number > f.maximum)
                || (f.exclusive_minimum !== undefined && number <= f.exclusive_minimum)
                || (f.exclusive_maximum !== undefined && number >= f.exclusive_maximum)) {
              throw new Error(ui("El peso no cumple los límites específicos de esta pauta."));
            }
          }
          if (number === null) throw new Error(ui("{{label}}: introduce un número finito con punto decimal.", {label:f.label}));
          inputs[f.key] = numericTransport(numeric.entry(f.key,value,numericUnit(f)),{...numericContract(f),integer:integerGate});
        } else inputs[f.key] = f.kind === 'boolean' ? value === 'yes' : value;
      }
      invalidField = undefined;
      const body = {regimen_id:id, source_revision:catalog.source_revision, inputs};
      setBusy(true);
      const data = await post<Outcome>('calculate', body);
      if (revision.current === current) {
        if (!Array.isArray(data?.alerts) || data.alerts.some(a => !a || typeof a.code !== 'string' || typeof a.message !== 'string')) {
          throw new Error(ui("Cálculo bloqueado"));
        }
        const blocked = data.blocked !== false || data.alerts.some(a =>
          !a.severity?.trim() || a.severity.trim().toUpperCase() === 'STOP' || /^STOP\b/i.test(a.message.trimStart()));

        setOutcome(blocked ? {blocked:true,alerts:data.alerts} : data);
        setCalculation(blocked ? undefined : body);
      }
    } catch (e) {
      if (revision.current === current) {
        setError(e instanceof Error ? e.message : String(e));
        if (invalidField) Array.from(form.querySelectorAll<HTMLElement>('[data-field]')).find(x=>x.dataset.field===invalidField)?.focus();
      }
    }
    finally {if (revision.current === current) setBusy(false);}
  }
  async function download(format:'json'|'pdf'|'docx') {
    if (!confirmed || !outcome?.result) return;
    const current = revision.current; setBusy(true); setError('');
    try {
      const data = await post<{content_base64:string;mime_type:string;filename:string}>('export', {format, calculation, expected_result:outcome.result, confirmed:true});
      if (current !== revision.current) return;
      const bytes = Uint8Array.from(atob(data.content_base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type:data.mime_type}));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = data.filename; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {if (current === revision.current) setError(String(e));}
    finally {if (current === revision.current) setBusy(false);}
  }
  const groups = [...new Map(catalog?.regimens.map(r => [r.group,acuteLabel(r.group_label)]) || []).entries()];
  const pt=i18n.resolvedLanguage==='pt';
  const tr=(es:string,portuguese:string)=>pt?portuguese:es;
  const problems:Record<string,string>={
    amiodarone:tr('Arritmias y parada · amiodarona','Arritmias e paragem · amiodarona'),
    insulin:tr('Crisis hiperglucémicas · insulina','Crises hiperglicémicas · insulina'),
    sodium:tr('Hiponatremia · salino al 3 %','Hiponatremia · soro a 3 %'),
    status:tr('Estado epiléptico','Estado de mal epilético'),
    anaphylaxis:tr('Anafilaxia · adrenalina','Anafilaxia · adrenalina'),
    reversal:tr('Hemorragia y reversión de antitrombóticos','Hemorragia e reversão de antitrombóticos')
  };
  const guided=import.meta.env.DEV&&(pt||i18n.resolvedLanguage==='es')&&groups.length>0&&groups.every(([key])=>!!problems[key]);
  const chooseGroup=(key:string)=>{clear();numeric.clear();setGroup(key);setId('');setValues({});setWeightFromEpisode(false)};
  const chooseRegimen=(key:string)=>{clear();numeric.clear();setId(key);setValues({});setWeightFromEpisode(false)};
  const options=catalog?.regimens.filter(r=>r.group===group)??[];
  const visible=regimen?.fields.filter(f=>fieldActive(f,values))??[];
  const pending=visible.filter(f=>!values[f.key]?.trim());
  const sections=guided?[
    {name:tr('Datos del caso','Dados do caso'),fields:visible.filter(f=>f.kind==='number'||['population','route'].includes(f.key))},
    {name:tr('Comprobaciones de seguridad','Verificações de segurança'),fields:visible.filter(f=>f.kind!=='number'&&!['population','route'].includes(f.key))}
  ]:[{name:'',fields:visible}];
  // The backend report is the canonical mixed ES/EN original and persists its own language notice, so preview, print and JSON/PDF/DOCX stay identical; this UI-language label sits beside the warnings only.
  const sourceNote=(i18n.resolvedLanguage??'').startsWith('en')
    ?'SOURCE-FORMAT REPORT · headings in Spanish, clinical content in the English original. Clinical translation pending; exports reproduce this report unchanged.'
    :pt?'TRADUÇÃO CLÍNICA PENDENTE · relatório canónico no formato da fonte: conteúdo clínico no original em inglês. Não é uma tradução; as exportações reproduzem este relatório sem alterações.'
    :'TRADUCCIÓN CLÍNICA PENDIENTE · informe canónico en el formato de la fuente: contenido clínico en su original en inglés. No es una traducción; las exportaciones reproducen este informe sin cambios.';
  const sourceLabel=<p role="note" className="text-sm font-semibold text-warn" data-translation-status="source-original">{sourceNote}</p>;
  const reportContent = outcome?.report?.sections.map(([heading,paragraphs],i) => <section key={i}><h3 className="font-bold mt-4">{heading}</h3>{paragraphs.map((text,j) => {
    const isDoseUnit = text.startsWith('dose_unit:') && paragraphs[j - 1]?.startsWith('dose:');
    if (isDoseUnit) return null;
    const doseUnit = text.startsWith('dose:') && paragraphs[j + 1]?.startsWith('dose_unit:') ? paragraphs[j + 1] : undefined;
    const paragraph = <p className="whitespace-pre-wrap break-words">{text}</p>;
    return doseUnit !== undefined
      ? <div className="acute-print-measure" key={j}>{paragraph}<p className="whitespace-pre-wrap break-words">{doseUnit}</p></div>
      : <p className="whitespace-pre-wrap break-words" key={j}>{text}</p>;
  })}</section>);
  return <div className="space-y-5">
    <header>{!embedded && <h1 className="text-2xl font-bold">{ui("Farmacología aguda")}</h1>}<p>{guided?tr('Simulación pendiente de validación médica. Elige una sola pauta. Las alternativas no se combinan por defecto.','Simulação a aguardar validação médica. Escolha um esquema. As alternativas não se combinam por defeito.'):ui("CLINICALLY_PENDING · Cálculos y apoyo de decisión según la guía aplicable y los datos del caso. Selecciona una indicación y una opción; las alternativas no se administran juntas por defecto.")}</p></header>
    {(!guided||regimen)&&<p id="acute-number-policy" className="text-sm text-muted">{ui("Entrada numérica: usa punto decimal (0.1), sin separadores de miles. La salida sigue el idioma seleccionado.")}</p>}
    {(!guided||regimen)&&<p className="text-sm text-muted">{ui("Contenido clínico y exportaciones canónicas en el idioma de la fuente; traducción clínica integral pendiente.")}</p>}
    {guided?<section className="space-y-3 rounded-xl border border-border p-3" data-testid="acute-path">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{group?'1 · '+problems[group]:tr('1 · ¿Qué estás tratando?','1 · O que está a tratar?')}</h2>
        {group&&<button type="button" className="btn-ghost" onClick={()=>chooseGroup('')}>{tr('Cambiar problema','Mudar problema')}</button>}
      </div>
      {!group&&!embedded&&<AcuteDirectory pt={pt} renderCase={key=><AcuteMedications key={key} initialRegimen={key} embedded/>} rows={(catalog?.regimens??[]).map(r=>({id:r.id,module:r.source.module,title:acuteLabel(r.label)+' · '+acuteLabel(r.drug)}))} select={key=>{const row=catalog?.regimens.find(r=>r.id===key);if(row){chooseGroup(row.group);chooseRegimen(key)}}}/>}
      {!group&&<h3 className="font-bold">{tr('Pautas con cálculo o apoyo a la decisión','Esquemas com cálculo ou apoio à decisão')} · {catalog?.regimens.length}</h3>}
      {!group&&<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{groups.map(([key])=>
        <button key={key} type="button" data-group={key} className="rounded-xl border border-border bg-surface-2 p-3 text-start font-semibold hover:border-primary" onClick={()=>chooseGroup(key)}>{problems[key]} →</button>)}</div>}
      {group&&<>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{regimen?'2 · '+acuteLabel(regimen.label):group==='insulin'?tr('2 · ¿Qué diagnóstico y fase has confirmado?','2 · Que diagnóstico e fase confirmou?'):tr('2 · Elige la indicación y el tratamiento','2 · Escolha a indicação e o tratamento')}</h3>
          {id&&<button type="button" className="btn-ghost" onClick={()=>chooseRegimen('')}>{tr('Cambiar pauta','Mudar esquema')}</button>}
        </div>
        {!regimen&&<div className="grid gap-2 sm:grid-cols-2">{options.map(r=>
          <button key={r.id} type="button" data-regimen={r.id} className="rounded-lg border border-border p-3 text-start hover:border-primary" onClick={()=>chooseRegimen(r.id)}>
            <strong>{acuteLabel(r.label)}</strong><span className="block text-sm">{acuteLabel(r.drug)} · {r.route&&acuteLabel(r.route)}</span>
          </button>)}</div>}
      </>}
      {(!group||group==='insulin')&&<Link className="inline-block text-sm underline" to="/insulin-uci">{tr('Insulina en UCI · simulador independiente','Insulina em cuidados intensivos · simulador separado')}</Link>}
    </section>:<>
    <Link className="btn-ghost" to="/insulin-uci">{ui("Insulinoterapia UCI · laboratorio de simulación")}</Link>
    <label className="block">{ui("Grupo farmacológico")}<select className="input" data-testid="acute-group" aria-label={ui("Grupo farmacológico")} value={group} onChange={e => {clear(); setGroup(e.target.value); setId(''); setValues({});}}><option value="">{ui("Selecciona grupo")}</option>{groups.map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></label>
    {group && <label className="block">{ui("Indicación y opción")}<select className="input" data-testid="acute-regimen" aria-label={ui("Indicación y opción")} value={id} onChange={e => {clear(); setId(e.target.value); setValues({});}}><option value="">{ui("Selecciona indicación y opción")}</option>{catalog?.regimens.filter(r => r.group === group).map(r => <option key={r.id} value={r.id}>{acuteLabel(r.label)} — {acuteLabel(r.drug)}</option>)}</select></label>}
    </>}
    {regimen && <>
      {guided&&regimen.id==='status-diazepam'&&<aside className="card space-y-2 p-4" data-testid="diazepam-reference">
        <strong>{tr('Adultos · estado epiléptico convulsivo · referencia AES','Adultos · estado de mal epilético convulsivo · referência AES')}</strong>
        <p className="text-xl font-bold">Diazepam IV · 0,15–0,2 mg/kg · {tr('máximo 10 mg por dosis','máximo 10 mg por dose')}</p>
        <p>{tr('Ejemplo de simulación con 90 kg → 10 mg por el límite por dosis. Administración IV muy lenta. Contar las benzodiacepinas ya administradas, vigilar la respiración y preparar soporte ventilatorio. No repetir automáticamente ni sumar alternativas.','Exemplo de simulação com 90 kg → 10 mg pelo limite por dose. Administração IV muito lenta. Contabilizar as benzodiazepinas já administradas, vigiar a respiração e preparar suporte ventilatório. Não repetir automaticamente nem somar alternativas.')}</p>
        <a className="underline" href="https://aesnet.org/docs/default-source/pdfs-clinical/42981132_aes_summary_of_antiseizure_medications_available_in_the_united_states_4th_edition_april_2024.pdf#page=25" target="_blank" rel="noreferrer">AES 2024</a> · <a className="underline" href="https://cima.aemps.es/cima/dochtml/ft/39943/FT_39943.html" target="_blank" rel="noreferrer">{tr('Ficha española con pauta diferente. No mezclar protocolos.','Ficha espanhola com esquema diferente. Não combinar protocolos.')}</a>
      </aside>}
      {guided&&regimen.administration&&regimen.id!=='status-diazepam'&&<aside className="card space-y-2 p-3" data-testid="acute-reference">
        <strong>{acuteLabel(regimen.drug)} · {regimen.route&&acuteLabel(regimen.route)}</strong>
        {regimen.model==='weight'&&regimen.dose!=null&&regimen.maximum&&<p className="text-xl font-bold">{String(regimen.dose)} {regimen.dose_unit}/kg · {tr('máximo','máximo')} {regimen.maximum.value} {regimen.dose_unit}</p>}
        {regimen.model==='adrenaline_im'&&regimen.dose!=null&&regimen.id!=='anaphylaxis-over12'&&<p className="text-xl font-bold">{regimen.dose} {tr('microgramos','microgramas')} IM · 1 mg/mL</p>}
        {regimen.group==='insulin'&&<strong className="block">{tr('Antes de iniciar o reanudar, comprobar potasio >3,5 mmol/L.','Antes de iniciar ou retomar, verificar potássio >3,5 mmol/L.')}</strong>}
        {regimen.id.startsWith('amiodarone-arrest')&&<p>{tr('Contar choques del algoritmo. La serie inicial de descargas consecutivas en la excepción monitorizada cuenta como un choque.','Contar choques do algoritmo. A série inicial de choques consecutivos na exceção monitorizada conta como um choque.')}</p>}
        <p>{regimen.id==='anaphylaxis-refractory'?tr('Precisa equipo experto y concentración verificada antes del cálculo.','Requer equipa especializada e concentração verificada antes do cálculo.'):pt?administrationPT[regimen.administration as keyof typeof administrationPT]??'Consultar o esquema completo.':regimen.administration}</p>
      </aside>}
      <CountryReferences key={`country:${regimen.id}`} drug={regimen.drug} />
      <section className="card p-4" aria-label={ui("Fuente y precauciones")}><h2 className="font-bold">{[regimen.drug, regimen.route, regimen.dose_unit].map(v=>v&&acuteLabel(v)).filter(Boolean).join(' · ')}</h2><ul>{regimen.limitations.filter(t=>!guided||regimen.id==="status-fosphenytoin"||!t.startsWith("PE significa")).map(t => <li key={t}>{acuteLabel(t)}</li>)}</ul><details><summary>{ui("Fuente canónica completa y advertencias")}</summary>{(()=>{const original=<><p className="whitespace-pre-wrap">{regimen.source.preamble}</p><p className="whitespace-pre-wrap">{regimen.source.body}</p>{regimen.source.contract_review && <><h3 className="font-bold mt-4">{ui("Revisión de esta pauta y alcance de la aceptación")}</h3><p className="whitespace-pre-wrap">{regimen.source.contract_review.body}</p></>}</>;
        // The canonical source is the English original: outside English it is flagged and opened only on request, never shown as a translation.
        return (i18n.resolvedLanguage??'').startsWith('en')?<div lang="en">{original}</div>:<div data-translation-status="pending"><p role="note" className="font-semibold text-warn">TRADUCCIÓN CLÍNICA PENDIENTE · la fuente canónica de esta pauta solo existe en su original en inglés{regimen.source.module?` (módulo ${regimen.source.module})`:''}. No se muestra como traducción.</p>
          <details lang="en" data-original-source><summary className="cursor-pointer underline">Consultar el original en inglés (voluntario)</summary>{original}</details></div>;})()}</details></section>
      <details key={regimen.id} open={!guided||embedded||undefined}>
      <summary hidden={!guided||embedded} className="cursor-pointer font-semibold p-3">{tr('Comprobar caso individual y calcular','Verificar caso individual e calcular')}</summary>
      <form onSubmit={calculate} className="card p-4 space-y-3" data-testid="acute-form" data-selected-regimen={regimen.id} aria-label={ui("Datos farmacológicos")}>
        {guided&&<div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">{tr('3 · Completa y verifica','3 · Preencher e verificar')}</h2>
          <span className="text-sm" role="status">{visible.length-pending.length} / {visible.length} {tr('campos documentados','campos documentados')}</span>
        </div>}
        {sections.filter(section=>section.fields.length).map(section=><fieldset className="min-w-0" key={section.name}>
          {guided&&<legend className="mb-2 font-semibold">{section.name}</legend>}
          <div className={guided?'grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3':'space-y-3'}>
        {section.fields.map(f => <label className="block min-w-0 text-sm" key={f.key}>{acuteLabel(f.label)}{f.kind === 'number' ? <ClinicalNumericInput className="input" aria-label={acuteLabel(f.label)} data-field={f.key} contract={numericContract(f)} unitPresentation={numericUnitPresentation(numericUnit(f),i18n.resolvedLanguage)} scope={`acute:${id}:${f.key}`} aria-describedby="acute-number-policy" value={numeric.entry(f.key,values[f.key]??'',numericUnit(f))} onChange={(value:NumericEntry) => {clear();numeric.remember(f.key,value); if (f.key === 'weight_kg') setWeightFromEpisode(false); setValues(v => ({...v,[f.key]:numericText(value)}));}} /> : <select className="input" aria-label={acuteLabel(f.label)} data-field={f.key} value={values[f.key] || ''} onChange={e => {clear(); setValues(v => ({...v,[f.key]:e.target.value}));}}><option value="">{ui("Sin documentar")}</option>{(f.kind === 'boolean' ? ['yes','no'] : f.options || []).map(v => <option key={v} value={v}>{v === 'yes' ? ui("Sí") : v === 'no' ? ui("No") : acuteLabel(f.option_labels?.[v] || v)}</option>)}</select>}</label>)}
          </div>
        </fieldset>)}
        {guided&&pending[0]&&<button type="button" className="text-start text-sm underline" onClick={e=>{
          const control=Array.from(e.currentTarget.form?.querySelectorAll<HTMLElement>('[data-field]')??[]).find(x=>x.dataset.field===pending[0]?.key);
          control?.focus();
        }}>{tr('Ir al primer dato pendiente','Ir para o primeiro dado em falta')} · {acuteLabel(pending[0].label)}</button>}
        {weightFromEpisode && values.weight_kg === (episodeWeight===null?null:numericText(episodeWeight)) && <p className="text-sm text-muted" role="note" data-testid="episode-prefill-note">{ui("Peso tomado del episodio actual; compruébelo con este paciente.")}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>{ui("Comprobar y calcular")}</button>
      </form></details>
    </>}
    {error && (!catalog ? <section className="card space-y-3 border-danger p-4" aria-label={unavailable.title} data-testid="acute-unavailable">
      <h2 className="font-bold">{unavailable.title}</h2>
      <p className="text-sm">{unavailable.body}</p>
      <div className="flex flex-wrap gap-2"><Link to="/calculator" className="btn-primary min-h-11">{unavailable.calculator}</Link><Link to="/drugs" className="btn-ghost min-h-11">{unavailable.drugs}</Link></div>
      <p role="alert" className="text-xs text-muted">{unavailable.detail}: {error}</p>
    </section> : <p role="alert" className="text-danger">{error}</p>)}
    {outcome && <section className="card p-4 space-y-3" aria-label={ui("Resultado farmacológico")}>
      <h2 className="text-xl font-bold">{outcome.blocked ? ui("Cálculo bloqueado") : outcome.result?.result_kind === 'decision_support' ? ui("Orientación clínica y siguientes pasos") : ui("Resultado del cálculo")}</h2>
      {outcome.alerts.map((a,i) => <div key={i+":"+a.code}><p role="alert">{outcome.blocked && !a.message.startsWith('STOP') && 'STOP: '}{acuteLabel(a.message)}</p><code>{a.code}</code></div>)}
      {outcome.result && <>
        {outcome.result.review_status === 'OWNER_VALIDATED_2026_11_16' && <p className="font-medium" data-testid="owner-validation">{ui("Validación del propietario registrada · 16/11/2026. Resultado condicionado a los datos y controles de este caso.")}</p>}
        {(() => {
          const entries = Object.entries(outcome.result.result_kind === 'decision_support' ? decisionFields : calculationFields);
          const empty = (v: unknown) => v == null || (Array.isArray(v) && v.length === 0);
          // Fields the source does not give are listed once, never as a wall of repeated rows; the Na ceiling only applies to sodium regimens.
          const missing = entries.filter(([key]) => key !== 'correction_ceiling_mmol_l' && empty(outcome.result?.[key]));
          return <>
            <dl className="grid gap-3 sm:grid-cols-2">{entries.filter(([key]) => !empty(outcome.result?.[key])).map(([key,label]) => <div key={key}><dt className="font-bold">{ui(label)}</dt><dd className="whitespace-pre-wrap" data-result={key}>{display(outcome.result?.[key])}</dd></div>)}</dl>
            {missing.length > 0 && <p className="text-sm" data-testid="acute-missing">{ui("No especificado en la fuente; requiere verificación profesional")}: {missing.map(([, label]) => ui(label)).join(' · ')}</p>}
          </>;
        })()}
        {outcome.result.result_kind !== 'decision_support' && Array.isArray(outcome.result.next_actions) && outcome.result.next_actions.length > 0 && <div><h3 className="font-bold">{ui("Siguientes pasos")}</h3><div className="whitespace-pre-wrap">{display(outcome.result.next_actions)}</div></div>}
        {sourceLabel}
        <div className="whitespace-pre-wrap" data-testid="acute-warnings">{display(outcome.result.monitoring_and_warnings)}</div>
        {Array.isArray(outcome.result.warnings) && outcome.result.warnings.map((warning: string) => <p role="alert" data-testid="acute-dose-advice" key={warning}>{acuteLabel(warning)}</p>)}
        <label className="block"><input type="checkbox" checked={confirmed} onChange={e => {revision.current++; setConfirmed(e.target.checked); setBusy(false);}} />{ui("Confirmo haber revisado el resultado completo, sus límites y advertencias")}</label>
        <div data-testid="acute-export" className="flex flex-wrap gap-2">{(['json','pdf','docx'] as const).map(f => <button key={f} className="btn-ghost" disabled={!confirmed || busy} onClick={() => download(f)}>{ui("Exportar")} {f.toUpperCase()}</button>)}<button className="btn-ghost" disabled={!confirmed} onClick={() => window.print()}>{ui("Imprimir resultado")}</button></div>
        <details><summary>{ui("Contenido íntegro de la exportación")}</summary><div data-testid="acute-export-content">{reportContent}</div></details>
      </>}
    </section>}
    {confirmed && outcome?.report && createPortal(<article className="acute-print-sheet" aria-hidden="true"><table className="acute-print-frame"><thead><tr><td data-print-running-notice>{outcome.report.running_header}</td></tr></thead><tbody><tr><td data-print-body>{reportContent}</td></tr></tbody></table></article>, document.body)}
  </div>;
}
