import { useEffect, useRef, useState, type FormEvent } from 'react';

type Field = {name: string; kind: 'boolean' | 'choice' | 'number'; required: boolean; default?: number | null; required_for_entry?: string; required_for_entries?: string[]; options?: string[]};
type Operation = {name: string; fields: Field[]};
type Engine = {id: string; label: string; operations: Operation[]};
const base = (import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/, '');
const names: Record<string, string> = {
  postnatal_days: 'Edad posnatal (días cumplidos)', corrected_weeks: 'Edad gestacional corregida (semanas completas)',
  corrected_extra_days: 'Días adicionales a las semanas corregidas (0–6)', receiving_iv_calcium: '¿Recibe actualmente una perfusión IV de calcio?',
  age_months: 'Edad en meses cumplidos', weight_kg: 'Peso (kg)', entry_id: 'Pauta del registro', drug: 'Fármaco', tbsa_percent: 'Superficie quemada (%)',
  hours_since_burn: 'Tiempo desde la quemadura (h)', age_years: 'Edad (años)', volume_for_dose: 'Volumen para una dosis (mL)',
  hfno_flow_l_min: 'Flujo de alto flujo (L/min)', burn_plan: 'Plan de fluidos para quemaduras',
  calculate: 'Cálculo por pauta', pump_table: 'Tabla de perfusión', corrected_sodium: 'Sodio corregido (mmol/L)',
  ventilation_rate_reference: 'Frecuencia ventilatoria de referencia (resp/min)', measured_na: 'Sodio medido (mmol/L)',
  concentration_per_ml: 'Concentración (unidades de la dosis/mL)', total_dose: 'Dosis total (misma unidad que la concentración)',
  had_shock: '¿Hubo shock?', shocked: '¿Hubo shock?', dose_per_kg: 'Dosis por kg (unidad del fármaco/kg)',
};
const label = (key: string) => names[key] ?? key.replaceAll('_', ' ');

async function post(path: string, body: unknown, signal?: AbortSignal) {
  const response = await fetch(base + '/api/pediatric-calculators/' + path, {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Error al consultar la calculadora');
  return data;
}

type AntibioticResult = {dose?: number; dose_range?: number[]; dose_unit: string; dose_band?: 'fixed' | 'weight'};

function AntibioticDose({result}: {result: AntibioticResult}) {
  const amount = result.dose_range?.join('–') ?? result.dose;
  return <p><strong>Dosis por administración</strong> <output>{amount} {result.dose_unit}</output>
    {result.dose_band && <span> · {result.dose_band === 'fixed' ? 'Pauta fija por banda' : 'Pauta calculada por peso'}</span>}
  </p>;
}

function CalculatorForm({engine, operation}: {engine: Engine; operation: Operation}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const fields = operation.fields.filter(f => f.required_for_entries?.includes(values.entry_id ?? '') ?? (!f.required_for_entry || f.required_for_entry === values.entry_id));
  const [result, setResult] = useState<unknown>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);
  function clear() {
    request.current?.abort();
    setResult(undefined); setError(''); setBusy(false);
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); clear();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const inputs: Record<string, number | boolean | string> = {};
      for (const field of fields) {
        const raw = values[field.name] ?? String(field.default ?? '');
        if (!raw) continue;
        if (field.kind === 'number' && !Number.isFinite(Number(raw))) throw new Error(label(field.name) + ': número no válido');
        inputs[field.name] = field.kind === 'number' ? Number(raw) : field.kind === 'boolean' ? raw === 'true' : raw;
      }
      const response = await post('calculate', {calculator: engine.id, operation: operation.name, inputs}, controller.signal);
      if (!controller.signal.aborted) setResult(response.result);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return <form className="space-y-4" onSubmit={submit}>
    {engine.id === 'bolus' && operation.name === 'calculate_with_selected_concentration' &&
      <p>Para las pautas en mL/kg o en inhalaciones, selecciona «Cálculo por pauta». Verás el volumen total en mL o el número de inhalaciones, respectivamente.</p>}
    {fields.map(f => {
      const props = {'aria-label': label(f.name), name: f.name, required: Boolean(f.required_for_entry) || f.required || f.default != null, className: 'input', value: values[f.name] ?? String(f.default ?? ''),
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
          clear();
          const next = {...values, [f.name]: event.target.value};
          if (f.name === 'entry_id') {
            for (const dependent of operation.fields) {
              if (dependent.required_for_entry) delete next[dependent.name];
            }
          }
          setValues(next);
        }};
      return <label className="block" key={f.name}>{label(f.name)}
        {f.kind === 'number' ? <input {...props} type="number" step={['age_months','postnatal_days','corrected_weeks','corrected_extra_days'].includes(f.name) ? 1 : 'any'} placeholder={f.default != null ? String(f.default) : undefined} /> :
          <select {...props}><option value="">Selecciona</option>{f.kind === 'boolean' ?
            <><option value="true">Sí</option><option value="false">No</option></> :
            f.options?.map(x => <option key={x} value={x}>{x}</option>)}</select>}
      </label>;
    })}
    <button className="btn-primary" disabled={busy}>Calcular</button>
    {error && <p role="alert">{error}</p>}
    {result !== undefined && <section aria-label="Resultado" className="card p-4">
      <h2>Resultado · {label(operation.name)}</h2>
      {engine.id === 'antibiotic' && <AntibioticDose result={result as AntibioticResult} />}
      <pre className="whitespace-pre-wrap break-words">{JSON.stringify(result, null, 2)}</pre>
    </section>}
  </form>;
}

export default function PediatricCalculators() {
  const [engines, setEngines] = useState<Engine[]>([]);
  const [selected, setSelected] = useState('');
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    post('catalog', {}, controller.signal).then(setEngines).catch(e => {if (!controller.signal.aborted) setError(String(e));});
    return () => controller.abort();
  }, []);
  const engine = engines.find(e => e.id === selected);
  const operation = engine?.operations.find(op => op.name === action);
  return <div className="space-y-4"><h1 className="text-2xl font-bold">Calculadoras pediátricas</h1>
    <p>Revisión clínica pediátrica pendiente.</p>
    {error && <p role="alert">{error}</p>}
    <label className="block">Calculadora<select aria-label="Calculadora" className="input" value={selected} onChange={e => {setSelected(e.target.value); setAction('');}}>
      <option value="">Selecciona una calculadora</option>{engines.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
    </select></label>
    {engine && <label className="block">Operación<select aria-label="Operación" className="input" value={action} onChange={e => setAction(e.target.value)}>
      <option value="">Selecciona una operación</option>{engine.operations.map(op => <option key={op.name} value={op.name}>{label(op.name)}</option>)}
    </select></label>}
    {engine && operation && <CalculatorForm key={engine.id + '/' + operation.name} engine={engine} operation={operation} />}
  </div>;
}
