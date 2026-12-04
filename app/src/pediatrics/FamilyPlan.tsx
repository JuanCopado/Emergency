import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { parsePatientWeight } from '../lib/patientWeight';
import { findRegimen, type Fields, type Regimen, type Value } from './catalog';
import { ageRestriction, analgesia, calculatePlan, checkedHistory, combinationRestriction, concentrationsFor, durationRange, historyFields,
  parsePlanAge, patientNumberFields, planGroups, planLines, planReviewable, rowCalculated,
  sameCalculations, sharedFacts, snapshotPlan, verifiedPresentation,
  type Answers, type HistoryField, type Line, type PlanResult } from './batchPlan';

type Ui = ReturnType<typeof useClinicalUi>;
export type PlanSummaryProps = {
  result: Fields; regimen: Regimen; maximumIfNeeded?: boolean;
  print?: { header: ReactNode; alerts: ReactNode };
};
type Summary = ComponentType<PlanSummaryProps>;
type Details = ComponentType<{ value: Value }>;
type RegimenText = { drug: (regimen: Regimen) => string; diagnosis: (regimen: Regimen) => string; text: (source: string) => string };

const simulation = 'SIMULACIÓN · NO USAR EN PACIENTES';
const planTitle = 'Propuesta de plan para revisión médica';
const interactionNotice = 'Las alertas del registro ayudan a revisar el conjunto. La revisión médica debe comprobar las interacciones con toda la medicación.';
const knownHistoryLabel = { allergies: 'Alergias', active_medications: 'Medicación actual' };
const answerLabel: Answers = {
  known_renal_impairment: '¿Consta insuficiencia renal?',
  known_hepatic_impairment: '¿Consta insuficiencia hepática?',
  immediate_or_severe_beta_lactam_allergy: '¿Hay alergia inmediata o grave a betalactámicos?',
  surgical_red_flags: '¿Hay signos de alarma quirúrgica?',
  active_anaphylaxis: '¿Hay anafilaxia activa?',
  significant_hypoxaemia: '¿Hay hipoxemia significativa?',
  suspected_sepsis: '¿Hay sospecha de sepsis?',
  unable_to_tolerate_oral: '¿Hay intolerancia a la vía oral?',
  requires_admission: '¿Requiere ingreso?',
  clinically_unstable: '¿Hay inestabilidad clínica?',
  dehydrated: '¿Hay deshidratación?',
  significant_renal_impairment: '¿Consta deterioro renal significativo?',
  nsaid_hypersensitivity: '¿Hay hipersensibilidad a AINE?',
  active_or_recurrent_peptic_ulcer_bleeding: '¿Hay úlcera péptica con sangrado activo o recurrente?',
  pregnant: '¿Consta embarazo?',
  home_analgesia_antipyresis_appropriate: '¿Es apropiada la analgesia o el tratamiento de la fiebre en casa?',
  cap_outpatient_criteria_met: '¿Cumple los criterios de manejo ambulatorio de esta neumonía?',
  cellulitis_outpatient_criteria_met: '¿Cumple los criterios de manejo ambulatorio de esta celulitis?',
  croup_discharge_criteria_met: '¿Cumple los criterios de alta por crup?',
  influenza_antiviral_indication_confirmed: '¿Se ha confirmado la indicación antiviral?',
  urine_sample_obtained_before_antibiotic: '¿Se obtuvo la muestra de orina antes del antibiótico?',
  immediate_oral_antibiotic_given: '¿Se administra antibiótico oral inmediato?',
  tm_perforation_or_otorrhoea: '¿Hay perforación timpánica u otorrea?',
  suspected_pyelonephritis: '¿Hay sospecha de pielonefritis?',
};
const oralRoute = 'PO';

function Input({ name, label, value, change, decimal = false }: {
  name: string; label: string; value?: string; change: (name: string, value: string) => void; decimal?: boolean;
}) {
  return <label className="block space-y-1">
    <span>{label}</span>
    <input className="input" data-field={name} value={value ?? ''}
      inputMode={decimal ? 'decimal' : undefined} onChange={event => change(name, event.target.value)} />
  </label>;
}

function Check({ label, checked, change, disabled }: {
  label: string; checked: boolean; change: (value: boolean) => void; disabled?: boolean;
}) {
  return <label className="flex min-h-11 items-start gap-2">
    <input className="mt-1" type="checkbox" checked={checked} disabled={disabled}
      onChange={event => change(event.target.checked)} />
    <span>{label}</span>
  </label>;
}

function History({ field, values, change, ui }: {
  field: HistoryField; values: Answers; change: (name: string, value: string) => void; ui: Ui;
}) {
  const status = values[`${field}_status`] ?? '';
  const listed = status === 'list';
  return <div className="space-y-2">
    <label className="block">{ui(knownHistoryLabel[field])}
      <select className="input" value={status} onChange={event => change(`${field}_status`, event.target.value)}>
        <option value="">{ui('Sin revisar / desconocido')}</option>
        <option value="none">{ui('Ninguna confirmada')}</option>
        <option value="list">{ui('Lista confirmada')}</option>
      </select>
    </label>
    {listed && <>
      <Input name={field} label={ui(field === 'allergies' ? 'Alergias, separadas por comas' : 'Medicamentos actuales, separados por comas')}
        value={values[field]} change={change} />
      {!checkedHistory(values, field) && <p className="text-sm text-muted">
        {ui('Una lista confirmada requiere nombres explícitos. Un texto ambiguo no acredita ausencia.')}
      </p>}
    </>}
  </div>;
}

function Options({ label, ids, age, selected, pick, text, ui, pairedId }: {
  label: string; ids: readonly string[]; age: number | null; selected: string;
  pick: (id: string) => void; text: RegimenText; ui: Ui; pairedId?: string;
}) {
  return <fieldset className="space-y-2">
    <legend className="font-bold">{label}</legend>
    {selected && <button type="button" className="btn-ghost min-h-11" onClick={() => pick('')}>{ui('Quitar selección de este grupo')}</button>}
    {ids.map(id => {
      const regimen = findRegimen(id);
      if (!regimen) return null;
      const unavailable = ageRestriction(regimen, age) || (pairedId ? combinationRestriction([id, pairedId]) : '');
      const descriptionId = `family-plan-${id}-description`;
      return <div key={id} className="rounded-xl border border-border p-3">
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type="radio" name={label} checked={selected === id} disabled={Boolean(unavailable)}
            onChange={() => pick(id)} aria-describedby={descriptionId} />
          <span>{text.drug(regimen)}</span>
        </label>
        <p id={descriptionId} className="text-sm">{text.diagnosis(regimen)}</p>
        {unavailable && <p className="text-sm text-warn">{ui(unavailable)}</p>}
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer underline">{ui('Indicación original, restricciones y fuente')}</summary>
          <p>{regimen.diagnosis}</p>
          {typeof regimen.source === 'string' && <p>{regimen.source}</p>}
          {Array.isArray(regimen.contraindications) && <ul className="list-disc ps-5">
            {regimen.contraindications.map((item, index) => typeof item === 'string' && <li key={index}>{item}</li>)}
          </ul>}
          {Array.isArray(regimen.cautions) && <ul className="list-disc ps-5">
            {regimen.cautions.map((item, index) => typeof item === 'string' && <li key={index}>{item}</li>)}
          </ul>}
          {typeof regimen.source_url === 'string' && <a className="underline" href={regimen.source_url} target="_blank" rel="noreferrer">{ui('Consultar fuente canónica')}</a>}
        </details>
      </div>;
    })}
  </fieldset>;
}

function LineFields({ line: { regimen, values, indicated }, change, text, ui }: {
  line: Line; change: (name: string, value: string) => void; text: RegimenText; ui: Ui;
}) {
  const concentrations = concentrationsFor(regimen);
  const ranges = durationRange(regimen);
  const prescribedConcentration = concentrations.find(item => String(item.concentration) === values.concentration);
  const external = values.product_selection === 'external';
  const canVerify = prescribedConcentration || (external && values.concentration?.trim()) || regimen.liquid_capable !== true;
  const rangeText = (range: unknown[]) => range.join('–');
  return <fieldset className="space-y-2 rounded-xl border border-border p-3">
    <legend className="font-bold">{text.drug(regimen)}</legend>
    <Check label={ui('Confirmo la indicación de esta pauta en la simulación.')} checked={indicated}
      change={value => change('indication', value ? 'yes' : '')} />
    {Array.isArray(regimen.dose_mg_per_kg_range) && <Input name="selected_dose_per_kg" decimal
      label={ui('Dosis elegida dentro del rango (mg/kg)') + ` · ${rangeText(regimen.dose_mg_per_kg_range)}`}
      value={values.selected_dose_per_kg} change={change} />}
    {ranges && <Input name="selected_duration_days" decimal
      label={ui('Duración elegida (días)') + ` · ${rangeText(ranges)}`} value={values.selected_duration_days} change={change} />}
    {regimen.dose_model === 'fixed_volume_band' && <Input name="selected_volume_ml" decimal
      label={ui('Volumen elegido dentro del rango (mL)')} value={values.selected_volume_ml} change={change} />}
    {regimen.liquid_capable === true ? <>
      <label className="block">{ui('Presentación exacta (sin selección inicial)')}
        <select className="input" value={values.product_selection ?? ''} onChange={event => change('product_selection', event.target.value)}>
          <option value="">{ui('Sin verificar · no se calculan mL')}</option>
          {concentrations.map(item => <option value={item.concentration} key={item.concentration}>{item.label} · {item.concentration} mg/mL</option>)}
          <option value="external">{ui('Otra presentación · comprobar ficha exacta')}</option>
        </select>
      </label>
      {external && <Input name="concentration" label={ui('Concentración de la presentación externa (mg/mL)')}
        decimal value={values.concentration} change={change} />}
    </> : typeof regimen.product_strength === 'string' && <p>{regimen.product_strength}</p>}
    <Check label={ui('He cotejado el envase de la presentación exacta.')} disabled={!canVerify}
      checked={values.product_verified === 'yes'} change={value => change('product_verified', value ? 'yes' : '')} />
    {external && <Check label={ui('He comprobado también la ficha técnica exacta de la presentación externa.')}
      checked={values.external_verified === 'yes'} change={value => change('external_verified', value ? 'yes' : '')} />}
  </fieldset>;
}

function SharedChecks({ lines, values, change, text, ui }: {
  lines: Line[]; values: Answers; change: (name: string, value: string) => void; text: RegimenText; ui: Ui;
}) {
  const facts = sharedFacts(lines);
  const numberFields = [...new Set(lines.flatMap(line => patientNumberFields(line.regimen, values)))];
  return <fieldset className="space-y-3">
    <legend className="font-bold">{ui('Criterios y riesgos de las pautas elegidas')}</legend>
    <div className="grid gap-2 sm:grid-cols-2">
      {[...facts].map(([field, rules]) => <label className="block space-y-1" key={field}>
        <span>{ui(answerLabel[field] ?? field.replaceAll('_', ' '))}</span>
        <select className="input" value={values[field] ?? ''} onChange={event => change(field, event.target.value)}>
          <option value="">{ui('Sin documentar')}</option>
          <option value="yes">{ui('Sí')}</option>
          <option value="no">{ui('No')}</option>
        </select>
        <span className="block text-sm text-muted">
          {rules.flatMap(rule => rule.message ? [text.text(rule.message)] : []).join(' ')}
        </span>
      </label>)}
      {numberFields.map(field => <Input key={field} name={field} label={ui(field === 'egfr_mL_min' ? 'Filtrado renal (mL/min)' : field.replaceAll('_', ' '))}
        value={values[field]} change={change} decimal />)}
      {values.known_hepatic_impairment === 'yes' && <label className="block">{ui('Gravedad de insuficiencia hepática')}
        <select className="input" value={values.hepatic_severity ?? ''} onChange={event => change('hepatic_severity', event.target.value)}>
          <option value="">{ui('Sin documentar')}</option>
          <option value="mild">{ui('Leve')}</option>
          <option value="moderate">{ui('Moderada')}</option>
          <option value="severe">{ui('Grave')}</option>
        </select>
      </label>}
    </div>
  </fieldset>;
}

function isPrn(result: Fields) {
  return typeof result.frequency === 'string' && /\bas needed\b/i.test(result.frequency);
}

function resultForDisplay(row: PlanResult): Fields {
  const result = { ...row.response?.result };
  const volume = result.volume_per_dose;
  const presentation = verifiedPresentation(row);
  if (!presentation || !volume || typeof volume !== 'object' || Array.isArray(volume) ||
      volume.concentration_mg_per_ml !== presentation.concentration) {
    delete result.volume_per_dose;
    delete result.estimated_total_course_ml;
  }
  if (row.regimen.route !== oralRoute && !row.productVerified) {
    delete result.volume_per_administration_ml;
    delete result.drops_per_dose;
    delete result.instructions;
  }
  return result;
}

function PlanTable({ rows, Details, translate, ui, printHeader }: {
  rows: PlanResult[]; Details: Details; translate: RegimenText; ui: Ui; printHeader?: ReactNode;
}) {
  return <div className={printHeader ? 'family-sheet__overview' : 'overflow-x-auto'}>
      <table className="w-full border-collapse text-start text-sm">
        <caption className="sr-only">{ui('Cálculos de las pautas elegidas')}</caption>
        <thead>
          {printHeader && <tr><th colSpan={5} className="text-start">{printHeader}</th></tr>}
          <tr className="border-b border-border text-start">{['Fármaco', 'Cantidad por toma', 'Vía y frecuencia', 'Duración (días)', 'Totales de la pauta'].map(title =>
            <th key={title} scope="col" className="p-2 text-start">{ui(title)}</th>)}</tr>
        </thead>
        <tbody>{rows.map(row => {
          const regimen = row.regimen;
          const result = resultForDisplay(row);
          const volume = result.volume_per_dose;
          const exactVolume = volume && typeof volume === 'object' && !Array.isArray(volume) ? volume.exact_ml : undefined;
          const calculated = rowCalculated(row);
          const prn = isPrn(result);
          const presentation = verifiedPresentation(row);
          return <tr key={regimen.id} className="border-b border-border align-top">
            <th scope="row" className="p-2 text-start">{translate.drug(regimen)}
              {calculated && presentation && <p className="font-normal">
                {presentation.label ? <>{presentation.label} · </> : <>{ui('Presentación externa cotejada')} · </>}
                <Details value={presentation.concentration} /> mg/mL
              </p>}
            </th>
            {calculated ? <>
              <td className="p-2">
                {typeof result.dose_mg === 'number' && <p><Details value={result.dose_mg} /> mg</p>}
                {typeof exactVolume === 'number' && <p><Details value={exactVolume} /> mL</p>}
                {typeof result.instructions === 'string' && <p>{result.instructions}</p>}
                {regimen.liquid_capable === true && typeof exactVolume !== 'number' && <p>{ui('mL sin confirmar para esta presentación')}</p>}
                {!result.dose_mg && !exactVolume && !result.instructions && <p>—</p>}
              </td>
              <td className="p-2">{regimen.route === oralRoute ? ui('Oral') : regimen.route === 'otic' ? ui('Ótica') : ui('Tópica')}
                {typeof result.frequency === 'string' && <p>{translate.text(result.frequency)}</p>}
                {typeof result.doses_per_day === 'number' && <p><Details value={result.doses_per_day} /> {ui('tomas/día')}
                  {prn && <> · {ui('máximo teórico')}</>}</p>}
              </td>
              <td className="p-2"><Details value={result.duration_days ?? null} /></td>
              <td className="p-2">
                {prn && (result.total_doses != null || result.estimated_total_course_ml != null) &&
                  <p className="font-semibold">{ui('Máximo teórico si se usa a demanda')}</p>}
                {typeof result.total_doses === 'number' && <p><Details value={result.total_doses} /> {ui('tomas')}</p>}
                {typeof result.estimated_total_course_ml === 'number' && <p><Details value={result.estimated_total_course_ml} /> mL</p>}
                {result.total_doses == null && result.estimated_total_course_ml == null && <p>—</p>}
              </td>
            </> : <td colSpan={4} className="p-2 text-danger">{ui(row.error ? 'Línea sin resultado' : 'Cálculo bloqueado')}</td>}
          </tr>;
        })}</tbody>
      </table>
  </div>;
}

function PlanAlerts({ row, translate }: { row: PlanResult; translate: RegimenText }) {
  return <>{row.response?.safety.alerts.map((alert, index) => <p key={index} className={alert.severity === 'STOP' ? 'text-danger' : 'text-warn'}>
    <strong>{alert.severity}</strong> · {translate.text(alert.message)} {translate.text(alert.action)}
  </p>)}</>;
}

function PlanReview({ rows, group, Summary, Details, translate, ui }: {
  rows: PlanResult[]; group: string; Summary: Summary; Details: Details; translate: RegimenText; ui: Ui;
}) {
  return <>
    <h3 className="text-lg font-bold">{ui(planTitle)} · {group}</h3>
    <p className="text-sm">{ui(interactionNotice)}</p>
    <PlanTable rows={rows} Details={Details} translate={translate} ui={ui} />
    {rows.map(row => <section key={row.regimen.id} className="space-y-2 border-t border-border pt-3" style={{ breakInside: 'avoid' }}>
      <h4 className="font-bold">{translate.drug(row.regimen)}</h4>
      {row.error && <p role="alert" className="text-danger">{ui(row.error)}</p>}
      <PlanAlerts row={row} translate={translate} />
      {rowCalculated(row) && <>
        {!row.readyForReview && <p className="text-warn">{ui('Pendiente de cotejar la presentación, los criterios o las exclusiones de esta línea.')}</p>}
        <details>
          <summary className="cursor-pointer underline">{ui('Cálculo, límites, precauciones y fuente')}</summary>
          <Summary result={resultForDisplay(row)} regimen={row.regimen} maximumIfNeeded={isPrn(row.response?.result ?? {})} />
        </details>
      </>}
    </section>)}
  </>;
}

function PlanPrint({ rows, group, patientContext, Summary, Details, translate, ui }: {
  rows: PlanResult[]; group: string; patientContext: ReactNode; Summary: Summary; Details: Details; translate: RegimenText; ui: Ui;
}) {
  const header = (title: string, indication?: string) => <div className="family-sheet__context">
    <strong>{ui(simulation)}</strong>
    <h3>{title}</h3>
    <p>{patientContext}</p>
    {indication && <p>{indication}</p>}
  </div>;
  return <article className="pediatric-print-sheet family-sheet">
    <PlanTable rows={rows} Details={Details} translate={translate} ui={ui} printHeader={header(`${ui(planTitle)} · ${group}`)} />
    <p className="family-sheet__notice">{ui(interactionNotice)}</p>
    {rows.map(row => <section key={row.regimen.id} className="family-sheet__chapter">
      <Summary result={resultForDisplay(row)} regimen={row.regimen} maximumIfNeeded={isPrn(row.response?.result ?? {})}
        print={{
          header: header(translate.drug(row.regimen), translate.diagnosis(row.regimen)),
          alerts: row.response?.safety.alerts.length ? <PlanAlerts row={row} translate={translate} /> : undefined,
        }} />
    </section>)}
  </article>;
}

export default function FamilyPlan({ Summary, Details, translate }: {
  Summary: Summary; Details: Details; translate: RegimenText;
}) {
  const ui = useClinicalUi();
  const [values, setValues] = useState<Answers>({});
  const [groupKey, setGroup] = useState('');
  const [primaryId, setPrimary] = useState('');
  const [painId, setPain] = useState('');
  const [local, setLocal] = useState<Record<string, Answers>>({});
  const [result, setResult] = useState<PlanResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const [approved, setApproved] = useState(false);
  const [printable, setPrintable] = useState(false);
  const revision = useRef(0);
  const request = useRef<AbortController>();
  useEffect(() => () => {
    revision.current += 1;
    request.current?.abort();
  }, []);
  const group = planGroups.find(item => item.key === groupKey);
  const age = parsePlanAge(values.age_months);
  const lines = planLines(groupKey, primaryId, painId, local);
  const needsIdeal = lines.some(line => line.regimen.weight_basis === 'ideal');
  const realWeight = parsePatientWeight(values.actual_weight_kg ?? '');
  const idealWeight = parsePatientWeight(values.ideal_weight_kg ?? '');
  const compareWeights = realWeight !== null && idealWeight !== null && idealWeight !== realWeight;
  const groupLabel = group ? ui(group.label) : '';

  function invalidate() {
    revision.current += 1;
    request.current?.abort();
    setBusy(false);
    setError('');
    setReview(false);
    setApproved(false);
    setPrintable(false);
    setResult([]);
  }

  function clearSelections() {
    setPrimary('');
    setPain('');
    setLocal({});
  }

  function keepPatientContext(old: Answers): Answers {
    return Object.fromEntries(['age_months', 'actual_weight_kg', ...historyFields.flatMap(field =>
      [field, `${field}_status`])].map(field => [field, old[field] ?? '']));
  }

  function change(name: string, value: string) {
    invalidate();
    const contextChanged = name === 'age_months' || name === 'actual_weight_kg';
    if (contextChanged) clearSelections();
    setValues(old => ({
      ...(contextChanged ? keepPatientContext(old) : old),
      ...(name === 'ideal_weight_kg' ? { weight_reviewed: '' } : {}), [name]: value,
    }));
  }

  function chooseGroup(key: string) {
    invalidate();
    clearSelections();
    // Preserve the common history, but not an answer about an entirely different indication.
    setValues(keepPatientContext);
    setGroup(key);
  }

  function pick(id: string, pain: boolean) {
    invalidate();
    setLocal(old => {
      const next = { ...old };
      delete next[pain ? painId : primaryId];
      if (!id && !pain) delete next[painId];
      return next;
    });
    if (pain || !id || groupKey === analgesia.key)
      setValues(old => ({ ...old, ideal_weight_kg: '', weight_reviewed: '' }));
    if (pain) setPain(id);
    else {
      setPrimary(id);
      if (!id) setPain('');
    }
  }

  function changeLine(id: string, field: string, value: string) {
    invalidate();
    setLocal(old => ({
      ...old, [id]: {
        ...old[id], ...(field === 'product_selection' || field === 'concentration' ? { product_verified: '', external_verified: '' } : {}),
        ...(field === 'product_selection' ? { concentration: value === 'external' ? '' : value } : {}), [field]: value,
      },
    }));
  }

  async function execute(print = false) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const token = ++revision.current;
    setBusy(true);
    setError('');
    if (!print) {
      setResult([]);
      setReview(false);
      setApproved(false);
    }
    try {
      if (print && !approved) return;
      const snapshot = snapshotPlan(lines, values, ui);
      const fresh = await calculatePlan(snapshot, controller.signal);
      if (revision.current !== token) return;
      if (!print) {
        setResult(fresh);
      } else if (!sameCalculations(result, fresh)) {
        setResult(fresh);
        setReview(false);
        setApproved(false);
        setError(ui('El resultado o las alertas cambiaron o no se pudieron confirmar. Revisa el plan antes de imprimir.'));
      } else {
        flushSync(() => setPrintable(true));
        try { window.print(); } finally { setPrintable(false); }
      }
    } catch (error) {
      if (revision.current === token) {
        setApproved(false);
        setReview(false);
        setError(error instanceof Error ? error.message : ui('No se pudo calcular el plan.'));
      }
    } finally {
      if (revision.current === token) setBusy(false);
    }
  }

  const reviewable = planReviewable(result);
  return <div className="space-y-4">
    <section className="card space-y-3 p-4">
      <h2 className="text-xl font-bold">{ui('Plan pediátrico por patología')}</h2>
      <p className="font-semibold text-danger">{ui(simulation)}</p>
      <p className="text-sm text-muted">{ui('Elige cada pauta y confirma su indicación. Se comprueban los resultados juntos, con la medicación actual y las demás pautas elegidas.')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="age_months" label={ui('Edad en meses')} decimal value={values.age_months} change={change} />
        <Input name="actual_weight_kg" label={ui('Peso real (kg)')} decimal value={values.actual_weight_kg} change={change} />
        {historyFields.map(field => <History key={field} field={field} values={values} change={change} ui={ui} />)}
      </div>
      <label className="block">{ui('Patología o indicación')}
        <select className="input" value={groupKey} onChange={event => chooseGroup(event.target.value)}>
          <option value="">{ui('Seleccionar indicación')}</option>
          {planGroups.map(item => <option value={item.key} key={item.key}>{ui(item.label)}</option>)}
        </select>
      </label>
    </section>
    {group && <section className="card space-y-4 p-4">
      <Options label={groupLabel} ids={group.ids} selected={primaryId} age={age} pick={id => pick(id, false)} text={translate} ui={ui} />
      {primaryId && group.key !== analgesia.key && <Options label={ui('Analgesia o antitérmico · solo con indicación independiente')}
        ids={analgesia.ids} selected={painId} age={age} pick={id => pick(id, true)} text={translate} ui={ui} pairedId={primaryId} />}
    </section>}
    {lines.length > 0 && <section className="card space-y-4 p-4">
      <h3 className="font-bold">{ui('Datos de las pautas elegidas')}</h3>
      {needsIdeal && <div className="space-y-1">
        <Input name="ideal_weight_kg" label={ui('Peso ideal explícito (kg)')} decimal value={values.ideal_weight_kg} change={change} />
        {compareWeights && <Check label={ui('He cotejado los dos pesos de esta simulación: {{actual}} kg reales y {{ideal}} kg ideales.', {
          actual: realWeight, ideal: idealWeight,
        })} checked={values.weight_reviewed === 'yes'} change={yes => change('weight_reviewed', yes ? 'yes' : '')} />}
      </div>}
      {lines.map(line => <LineFields key={line.regimen.id} line={line} change={(name, value) => changeLine(line.regimen.id, name, value)} text={translate} ui={ui} />)}
      <SharedChecks lines={lines} values={values} change={change} text={translate} ui={ui} />
    </section>}
    <button type="button" className="btn-primary min-h-11" disabled={busy || !lines.length} onClick={() => void execute()}>
      {busy ? ui('Calculando…') : ui('Calcular seleccionados')}
    </button>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {result.length > 0 && <section className="card space-y-3 p-4" aria-label={ui('Propuesta de plan para revisión médica')}>
      <PlanReview rows={result} group={groupLabel} Summary={Summary} Details={Details} translate={translate} ui={ui} />
      {reviewable ? <>
        <Check label={ui('He revisado todas las pautas, presentaciones, alertas, alergias, duplicidades e interacciones de la simulación.')}
          checked={review} disabled={busy} change={yes => { setReview(yes); setApproved(false); }} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={!review || busy || approved} onClick={() => setApproved(true)}>
            {ui('Validar conjunto para revisión médica')}
          </button>
          {approved && <button type="button" className="btn-ghost" disabled={busy} onClick={() => void execute(true)}>
            {ui('Imprimir o guardar PDF de simulación')}
          </button>}
        </div>
        {approved && <p role="status">{ui('Propuesta revisada en simulación. No constituye una orden ni autoriza el uso clínico.')}</p>}
      </> : <p className="font-semibold text-warn">{ui('El conjunto no está listo para validarse. Completa las líneas y revisa los bloqueos.')}</p>}
    </section>}
    {printable && createPortal(<PlanPrint rows={result} group={groupLabel}
      patientContext={<>{groupLabel} · {ui('Edad en meses')} {age} · {ui('Peso real (kg)')} {realWeight}
        {needsIdeal && <> · {ui('Peso ideal explícito (kg)')} {idealWeight}</>}</>}
      Summary={Summary} Details={Details} translate={translate} ui={ui} />, document.body)}
  </div>;
}
