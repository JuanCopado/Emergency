import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {numericText,decimalBoundary,type NumericContract,type NumericEntry} from '../lib/clinicalNumber';
import {useNumericEntries} from '../lib/useNumericEntries';
import {familyNumericUnits} from './batchPlan';
import { createContext, useContext, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { parsePatientWeight } from '../lib/patientWeight';
import { MrsaProfile } from './MrsaProfile';
import { findRegimen, type Fields, type Regimen, type Value } from './catalog';
import { doseDeviceForDisplay } from './doseDeviceDisplay';
import { carePathway, carePathways, coSelectionRestriction } from './conditionPlans';
import { ageRestriction, analgesia, calculatePlan, checkedHistory, combinationRestriction, concentrationsFor, confirmedBatch,
  contextNeedsAttention, defaultAntipyretics, durationRange, externalProductConcentration, groupedCriterion, hasBothAntipyretics,
  historyFields, isExternalProduct,
  parsePlanAge, patientNumberFields, planReviewable, rowCalculated,
  preferredExternalConcentration, proposedContext, proposedPresentation, sameCalculations, sharedFacts, verifiedPresentation,
  type Answers, type HistoryField, type Line, type PlanResult } from './batchPlan';

type Ui = ReturnType<typeof useClinicalUi>;
export type PlanSummaryProps = {
  result: Fields; regimen: Regimen; maximumIfNeeded?: boolean;
  family?: boolean; print?: { header: ReactNode; alerts: ReactNode };
};
type Summary = ComponentType<PlanSummaryProps>;
type Details = ComponentType<{ value: Value; resultPath?: string }>;
type RegimenText = { drug: (regimen: Regimen) => string; diagnosis: (regimen: Regimen) => string; text: (source: string) => string };

const simulation = 'SIMULACIÓN · NO USAR EN PACIENTES';
const planTitle = 'Propuesta de plan para revisión médica';
const interactionNotice = 'Las alertas del registro ayudan a revisar el conjunto. La revisión médica debe comprobar las interacciones con toda la medicación.';
const resultColumns = ['Fármaco', 'Cantidad por toma', 'Vía y frecuencia', 'Duración (días)', 'Totales de la pauta'] as const;
const separateAntipyretics = 'Paracetamol e ibuprofeno figuran como opciones alternativas o de rescate. En caso de fiebre, evita administrarlos a la vez. El plan carece de un horario de alternancia.';
const antipyreticsSource = 'https://www.nice.org.uk/guidance/ng143/chapter/Recommendations#antipyretic-interventions';
const knownHistoryLabel = { allergies: 'Alergias', active_medications: 'Medicación actual' };
const answerLabel: Answers = {
  intact_tm_without_wick_confirmed: '¿Se ha confirmado que el tímpano está íntegro y que no hay mecha ótica?',
  ibuprofen_age_weight_product_checked: '¿Se han verificado edad, peso y producto para el ibuprofeno?',
  uncomplicated_lower_uti_confirmed: '¿Se ha confirmado una cistitis no complicada?',
  nice_uncomplicated_cap_age_confirmed: '¿Coinciden la edad corregida y los criterios de neumonía no grave?',
  term_infant_cdc_treatment_confirmed: '¿Nació a término y se ha elegido la pauta de tratamiento CDC?',
  preterm_birth: '¿Nació prematuro?',
  rch_pertussis_age_and_product_confirmed: '¿Se ha confirmado la edad en días y la pauta RCH para la tosferina?',
  montelukast_product_role_confirmed: '¿Se ha comprobado la indicación y presentación de montelukast?',
  praziquantel_exclusions_reviewed: '¿Se han descartado contraindicaciones para el prazicuantel?',
  immunocompetent_varicella_confirmed: '¿Está confirmada la inmunocompetencia?',
  immunocompromised: '¿Hay inmunosupresión?',
  chloramphenicol_blood_risks_excluded: '¿Se ha descartado riesgo hematológico con cloranfenicol?',
  intact_tm_no_discharge_no_immediate_antibiotic: '¿Tímpano íntegro, sin otorrea y sin antibiótico oral inmediato?',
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
  g6pd_deficiency: '¿Consta déficit de glucosa-6-fosfato deshidrogenasa?',
  acute_porphyria: '¿Consta porfiria aguda?',
  low_resistance_risk_or_susceptible: '¿Se ha comprobado un riesgo bajo de resistencias o la sensibilidad del microorganismo?',
  renal_adjustment_required: '¿Se requiere ajuste por función renal?',
  known_qt_prolongation_or_ventricular_arrhythmia: '¿Consta QT prolongado o arritmia ventricular?',
  known_congenital_long_qt: '¿Consta síndrome de QT largo congénito?',
  hypokalaemia_or_hypomagnesaemia: '¿Consta hipopotasemia o hipomagnesemia?',
};
const oralRoute = 'PO';
const planRoutes: Record<string, string> = {
  PO: 'Oral', otic: 'Ótica', topical: 'Tópica', inhaled: 'Inhalada', intranasal: 'Intranasal',
  ophthalmic: 'Oftálmica', IM: 'Intramuscular', 'IM auto-injector': 'Autoinyector intramuscular', subcutaneous: 'Subcutánea',
};

function SourceText({ source, translate }: { source: string; translate: RegimenText }) {
  const body = translate.text(source);
  return body === source ? <span lang="en" dir="auto">{source}</span> : <span>{body}</span>;
}

function AntipyreticNotice({ ui, linked = true }: { ui: Ui; linked?: boolean }) {
  return <p className="font-semibold">
    {ui(separateAntipyretics)}{' '}
    {linked ? <a href={antipyreticsSource} target="_blank" rel="noreferrer" className="underline">NICE NG143 §1.6.6</a> : 'NICE NG143 §1.6.6'}
  </p>;
}

const FamilyNumbers=createContext<ReturnType<typeof useNumericEntries>|null>(null);
function Input({ name, label, value, change, decimal = false, numericPrefix='shared', limits={} }: {
  name: string; label: string; value?: string; change: (name: string, value: string, numericValue?:NumericEntry) => void; decimal?: boolean; numericPrefix?:string; limits?:Omit<NumericContract,'unit'>;
}) {
  const numeric=useContext(FamilyNumbers);
  const key=numericPrefix+':'+name;
  const unit=familyNumericUnits[name]??'';
  return <label className="block space-y-1">
    <span>{label}</span>
    {decimal?<ClinicalNumericInput aria-label={label} className="input" data-field={name} scope={key} contract={{unit,...(unit==='kg'?{minimum:'1',maximum:'180'}:name==='age_months'?{minimum:'0',maximum:'216',exclusiveMaximum:true}:{minimum:'0'}),...limits}} value={numeric?.entry(key,value??'',unit)??value??''}
      onChange={entry=>{numeric?.remember(key,entry);change(name,numericText(entry),entry);}}/>:<input className="input" data-field={name} value={value??''} onChange={event=>change(name,event.target.value)}/>}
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
  const status = values[`${field}_status`] ?? 'none';
  const listed = status === 'list';
  return <div className="space-y-2">
    <label className="block">{ui(knownHistoryLabel[field])}
      <select className="input" value={status} onChange={event => change(`${field}_status`, event.target.value)}>
        <option value="none">{ui('Ninguna referida')}</option>
        <option value="list">{ui('Anotar una lista')}</option>
        <option value="unknown">{ui('Por aclarar')}</option>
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

function Options({ label, ids, age, selected, pick, text, ui, relatedIds, multiple = false, restriction }: {
  label: string; ids: readonly string[]; age: number | null; selected: readonly string[];
  pick: (id: string) => void; text: RegimenText; ui: Ui; relatedIds?: readonly string[]; multiple?: boolean; restriction?: (id: string) => string;
}) {
  return <fieldset className="space-y-2">
    <legend className="font-bold">{label}</legend>
    {!multiple && selected.some(Boolean) && <button type="button" className="btn-ghost min-h-11" onClick={() => pick('')}>{ui('Quitar selección de este grupo')}</button>}
    {ids.map(id => {
      const regimen = findRegimen(id);
      if (!regimen) return null;
      const unavailable = ageRestriction(regimen, age) || restriction?.(id) || (relatedIds ? combinationRestriction([id, ...relatedIds]) : '');
      const descriptionId = `family-plan-${id}-description`;
      return <div key={id} className="rounded-xl border border-border p-3">
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type={multiple ? 'checkbox' : 'radio'} name={label} checked={selected.includes(id)} disabled={Boolean(unavailable)}
            onChange={() => pick(id)} aria-describedby={descriptionId} />
          <span>{text.drug(regimen)}</span>
        </label>
        <p id={descriptionId} className="text-sm">{text.diagnosis(regimen)}</p>
        {unavailable && <p className="text-sm text-warn">{ui(unavailable)}</p>}
        <details className="mt-1 space-y-2 text-sm">
          <summary className="cursor-pointer underline">{ui('Indicación original, restricciones y fuente')}</summary>
          <p lang="en">{regimen.diagnosis}</p>
          {(['contraindications', 'cautions'] as const).map(field => {
            const items = regimen[field];
            return Array.isArray(items) && items.length > 0 && <div key={field}>
              <p className="font-semibold">{ui(field === 'contraindications' ? 'Contraindicaciones' : 'Precauciones')}</p>
              <ul className="list-disc ps-5">{items.map((item, index) =>
                typeof item === 'string' && <li key={index}><SourceText source={item} translate={text} /></li>)}</ul>
            </div>;
          })}
          {typeof regimen.source === 'string' && <p><strong>{ui('Fuente')}</strong> · <span lang="en">{regimen.source}</span></p>}
          {typeof regimen.source_url === 'string' && <a className="underline" href={regimen.source_url} target="_blank" rel="noreferrer">{ui('Consultar fuente canónica')}</a>}
        </details>
      </div>;
    })}
  </fieldset>;
}

function LineFields({ line: { regimen, values }, change, text, ui, numericPrefix }: {
  numericPrefix:string; line: Line; change: (name: string, value: string) => void; text: RegimenText; ui: Ui;
}) {
  const concentrations = concentrationsFor(regimen);
  const ranges = durationRange(regimen);
  const bounds=(values:unknown):Omit<NumericContract,'unit'>=>Array.isArray(values)&&values.length===2&&values.every(v=>typeof v==='number')?{minimum:decimalBoundary(values[0]!),maximum:decimalBoundary(values[1]!)}:{};
  const external = isExternalProduct(values.product_selection);
  const preference = preferredExternalConcentration(regimen);
  const rangeText = (range: unknown[]) => range.join('–');
  return <fieldset className="space-y-2 rounded-xl border border-border p-3">
    <legend className="font-bold">{text.drug(regimen)}</legend>
    <MrsaProfile regimen={regimen} values={values} change={change} label={ui('Fuente')} />
    {Array.isArray(regimen.dose_mg_per_kg_range) && <Input numericPrefix={numericPrefix} name="selected_dose_per_kg" limits={bounds(regimen.dose_mg_per_kg_range)} decimal
      label={ui('Dosis elegida dentro del rango (mg/kg)') + ` · ${rangeText(regimen.dose_mg_per_kg_range)}`}
      value={values.selected_dose_per_kg} change={change} />}
    {ranges && <Input numericPrefix={numericPrefix} name="selected_duration_days" limits={bounds(ranges)} decimal
      label={ui('Duración elegida (días)') + ` · ${rangeText(ranges)}`} value={values.selected_duration_days} change={change} />}
    {regimen.dose_model === 'fixed_volume_band' && <Input numericPrefix={numericPrefix} name="selected_volume_ml" decimal
      label={ui('Volumen elegido dentro del rango (mL)')} value={values.selected_volume_ml} change={change} />}
    {regimen.liquid_capable === true ? <>
      <label className="block">{ui('Presentación exacta')}
        <select className="input" value={values.product_selection ?? ''} onChange={event => change('product_selection', event.target.value)}>
          <option value="">{ui('Envase sin cotejar · cálculo sin mL')}</option>
          {preference && <option value="preferred-external">
            {ui('Preferida solicitada')} · {preference.label} · {ui('comprobar producto')}
          </option>}
          {concentrations.map(item => <option value={item.concentration} key={item.concentration}>{item.label} · {item.concentration} mg/mL</option>)}
          <option value="external">{ui('Otra presentación · comprobar ficha exacta')}</option>
        </select>
      </label>
      {external && <Input numericPrefix={numericPrefix} name="concentration" label={ui('Concentración de la presentación externa (mg/mL)')}
        decimal value={values.concentration} change={change} />}
    </> : <label className="block">{ui('Presentación exacta')}
      {typeof regimen.product_strength === 'string' && <span className="block">{regimen.product_strength}</span>}
      <select className="input" value={values.product_selection ?? ''} onChange={event => change('product_selection', event.target.value)}>
        <option value="topical">{ui('Presentación de la ficha')}</option>
        <option value="">{ui('Envase sin cotejar')}</option>
      </select>
    </label>}
  </fieldset>;
}

function SharedChecks({ lines, values, change, text, ui }: {
  lines: Line[]; values: Answers; change: (name: string, value: string) => void; text: RegimenText; ui: Ui;
}) {
  const facts = sharedFacts(lines);
  const general = [...facts].filter(([field, rules]) => groupedCriterion(field, rules));
  const required = [...facts].filter(([field, rules]) => !groupedCriterion(field, rules));
  const numberFields = [...new Set(lines.flatMap(line => patientNumberFields(line.regimen, values)))];
  const edit = ([field, rules]: typeof general[number]) => <label className="block space-y-1" key={field}>
    <span className="font-medium">{ui(answerLabel[field] ?? field.replaceAll('_', ' '))}</span>
    <select className="input" data-field={field} value={values[field] || 'unknown'} onChange={event => change(field, event.target.value)}>
      <option value="yes">{ui('Sí')}</option>
      <option value="no">{ui('No')}</option>
      <option value="unknown">{ui('Por aclarar')}</option>
    </select>
    {rules.map((rule, index) => rule.message && <span key={index} className="block text-sm text-muted">
      <SourceText source={rule.message} translate={text} />
    </span>)}
  </label>;
  return <div className="space-y-3">
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer font-semibold">{ui('Precauciones y excepciones')}</summary>
      <p className="py-2 text-sm">{ui('Valora la idoneidad ambulatoria. Cambia las respuestas propuestas si hay excepciones.')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {general.map(edit)}
        {values.known_hepatic_impairment === 'yes' && <label className="block">{ui('Gravedad de insuficiencia hepática')}
          <select className="input" value={values.hepatic_severity ?? ''} onChange={event => change('hepatic_severity', event.target.value)}>
            <option value="">{ui('Por aclarar')}</option>
            <option value="mild">{ui('Leve')}</option>
            <option value="moderate">{ui('Moderada')}</option>
            <option value="severe">{ui('Grave')}</option>
          </select>
        </label>}
      </div>
    </details>
    {(required.length > 0 || numberFields.length > 0) && <div className="grid gap-2 sm:grid-cols-2">
      {required.map(edit)}
      {numberFields.map(field => <Input key={field} name={field} label={ui(field === 'egfr_mL_min' ? 'Filtrado renal (mL/min)' : 'Valor requerido por la ficha')}
        value={values[field]} change={change} decimal />)}
    </div>}
  </div>;
}

function isPrn(result: Fields) {
  return typeof result.frequency === 'string' && /\bas needed\b/i.test(result.frequency);
}


function resultForDisplay(row: PlanResult): Fields {
  const result = { ...row.response?.result };
  const volume = result.volume_per_dose;
  const presentation = verifiedPresentation(row);
  if (row.regimen.liquid_capable === true && (!presentation || !volume || typeof volume !== 'object' || Array.isArray(volume) ||
      volume.concentration_mg_per_ml !== presentation.concentration)) {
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
  const columnLabel = (column: typeof resultColumns[number]) => printHeader ? undefined : ui(column);
  return <div className={printHeader ? 'family-sheet__overview' : 'family-result overflow-x-auto'}>
      <table className="w-full border-collapse text-start text-sm" role={printHeader ? undefined : 'table'}>
        <caption className="sr-only">{ui('Cálculos de las pautas elegidas')}</caption>
        <thead role={printHeader ? undefined : 'rowgroup'}>
          {printHeader && <tr><th colSpan={5} className="text-start">{printHeader}</th></tr>}
          <tr className="border-b border-border text-start" role={printHeader ? undefined : 'row'}>{resultColumns.map(title =>
            <th key={title} scope="col" className="p-2 text-start">{ui(title)}</th>)}</tr>
        </thead>
        <tbody role={printHeader ? undefined : 'rowgroup'}>{rows.map(row => {
          const regimen = row.regimen;
          const result = resultForDisplay(row);
          const volume = result.volume_per_dose;
          const exactVolume = volume && typeof volume === 'object' && !Array.isArray(volume) ? volume.exact_ml : undefined;
          const calculated = rowCalculated(row);
          const prn = isPrn(result);
          const presentation = verifiedPresentation(row);
          return <tr key={regimen.id} className="border-b border-border align-top" role={printHeader ? undefined : 'row'}>
            <th scope="row" className="p-2 text-start" role={printHeader ? undefined : 'rowheader'}>{translate.drug(regimen)}
              {row.stage && <p className="font-semibold">{ui(row.stage)}</p>}
              {calculated && presentation && <p className="font-normal">
                {presentation.label ? <>{presentation.label} · </> : <>{ui('Presentación externa cotejada')} · </>}
                <Details value={presentation.concentration} /> mg/mL
              </p>}
            </th>
            {calculated ? <>
              <td className="p-2" role={printHeader ? undefined : 'cell'} data-label={columnLabel('Cantidad por toma')}>
                {typeof result.dose_mg === 'number' && <p><Details value={result.dose_mg} resultPath="dose_mg" /> mg</p>}
                {typeof exactVolume === 'number' && <p><Details value={exactVolume} resultPath="volume_per_dose.exact_ml" /> mL</p>}
                {result.device != null && <Details value={doseDeviceForDisplay(result.device)} />}
                {result.schedule != null && <Details value={result.schedule} />}
                {result.sachets_per_day != null && <p><Details value={result.sachets_per_day} /> {ui('sobres/día')}</p>}
                {result.sachet_schedule != null && <Details value={result.sachet_schedule} />}
                {typeof result.total_rehydration_ml === 'number' && <p>{ui('Volumen del ciclo')}: <Details value={result.total_rehydration_ml} /> mL</p>}
                {typeof result.administration_hours === 'number' && <p>{ui('Administrar en')}: <Details value={result.administration_hours} /> h</p>}
                {typeof result.target_ml_per_hour === 'number' && <p><Details value={result.target_ml_per_hour} /> mL/h</p>}
                {typeof result.instructions === 'string' && <p><SourceText source={result.instructions} translate={translate} /></p>}
                {regimen.liquid_capable === true && typeof exactVolume !== 'number' && <p>{ui('mL sin confirmar para esta presentación')}</p>}
                {!result.dose_mg && !exactVolume && !result.instructions && !result.device && !result.schedule && !result.sachets_per_day && !result.sachet_schedule && !result.total_rehydration_ml && <p>—</p>}
              </td>
              <td className="p-2" role={printHeader ? undefined : 'cell'} data-label={columnLabel('Vía y frecuencia')}>
                {ui(planRoutes[regimen.route] ?? regimen.route)}
                {typeof result.frequency === 'string' && <p>{translate.text(result.frequency)}</p>}
                {typeof result.doses_per_day === 'number' && <p><Details value={result.doses_per_day} /> {ui('tomas/día')}
                  {prn && <> · {ui('máximo teórico')}</>}</p>}
              </td>
              <td className="p-2" role={printHeader ? undefined : 'cell'} data-label={columnLabel('Duración (días)')}>
                <Details value={result.duration_days ?? null} />
              </td>
              <td className="p-2" role={printHeader ? undefined : 'cell'} data-label={columnLabel('Totales de la pauta')}>
                {prn && (result.total_doses != null || result.estimated_total_course_ml != null) &&
                  <p className="font-semibold">{ui('Máximo teórico si se usa a demanda')}</p>}
                {typeof result.total_doses === 'number' && <p><Details value={result.total_doses} /> {ui('tomas')}</p>}
                {typeof result.estimated_total_course_ml === 'number' && <p><Details value={result.estimated_total_course_ml} resultPath="estimated_total_course_ml" /> mL</p>}
                {result.total_doses == null && result.estimated_total_course_ml == null && <p>—</p>}
              </td>
            </> : <td colSpan={4} className="p-2 text-danger" role={printHeader ? undefined : 'cell'}>
              {ui(row.error ? 'Línea sin resultado' : 'Cálculo bloqueado')}
            </td>}
          </tr>;
        })}</tbody>
      </table>
  </div>;
}

function PlanAlerts({ row, translate }: { row: PlanResult; translate: RegimenText }) {
  return <>{row.response?.safety.alerts.map((alert, index) => <p key={index} className={alert.severity === 'STOP' ? 'text-danger' : 'text-warn'}>
    <strong>{alert.severity}</strong> · <SourceText source={alert.message} translate={translate} />{' '}
    <SourceText source={alert.action} translate={translate} />
  </p>)}</>;
}

function PlanReview({ rows, group, Summary, Details, translate, ui }: {
  rows: PlanResult[]; group: string; Summary: Summary; Details: Details; translate: RegimenText; ui: Ui;
}) {
  return <>
    <h3 className="text-lg font-bold">{ui(planTitle)} · {group}</h3>
    <PlanCare label={group} ui={ui} />
    <p className="text-sm">{ui(interactionNotice)}</p>
    {hasBothAntipyretics(rows.map(row => row.regimen.id)) && <AntipyreticNotice ui={ui} />}
    {rows.length ? <PlanTable rows={rows} Details={Details} translate={translate} ui={ui} />
      : <p>{ui('No se incluyen medicamentos en esta propuesta. Revisa las medidas y el seguimiento.')}</p>}
    {rows.map(row => <section key={row.regimen.id} className="space-y-2 border-t border-border pt-3" style={{ breakInside: 'avoid' }}>
      <h4 className="font-bold">{translate.drug(row.regimen)}</h4>
      {row.error && <p role="alert" className="text-danger">{ui(row.error)}</p>}
      <PlanAlerts row={row} translate={translate} />
      {rowCalculated(row) && <>
        {row.regimen.stepdown_total_includes_iv === true && <p className="text-warn">{ui('Falta conciliar las tomas orales pendientes tras el tratamiento IV. El cálculo por toma no cierra el plan.')}</p>}
        {!row.readyForReview && <p className="text-warn">{ui('Pendiente de cotejar la presentación, los criterios o las exclusiones de esta línea.')}</p>}
        <details>
          <summary className="cursor-pointer underline">{ui('Cálculo, límites, precauciones y fuente')}</summary>
          <Summary result={resultForDisplay(row)} regimen={row.regimen} family maximumIfNeeded={isPrn(row.response?.result ?? {})} />
        </details>
      </>}
    </section>)}
  </>;
}

function PlanCare({ label, ui, printing = false }: { label: string; ui: Ui; printing?: boolean }) {
  const plan = carePathways.find(item => item.label === label);
  if (!plan) return null;
  const sources = <ul className="list-disc ps-5">{plan.sources.map(url => <li key={url} className="break-words"><a className="underline" href={url} target="_blank" rel="noreferrer">{url}</a></li>)}</ul>;
  return <section className="space-y-2 rounded-xl border border-border p-3">
    <h4 className="font-semibold">{ui('Medidas de apoyo, seguimiento y reevaluación')}</h4>
    <ul className="list-disc space-y-2 ps-5">{plan.care.map(text => <li key={text}>{ui(text)}</li>)}</ul>
    <p className="text-sm">{ui('Las opciones no incluidas no forman parte del tratamiento propuesto. Comprueba los motivos y las condiciones de cada bloque al validar.')}</p>
    {printing ? <>{ui('Fuentes del plan y de sus alternativas')}{sources}</> : <details><summary>{ui('Fuentes del plan y de sus alternativas')}</summary>{sources}</details>}
  </section>;
}

function PlanPrint({ rows, group, patientContext, Summary, Details, translate, ui }: {
  rows: PlanResult[]; group: string; patientContext: ReactNode; Summary: Summary; Details: Details; translate: RegimenText; ui: Ui;
}) {
  const header = (title: string, indication?: string) => <div className="family-sheet__context">
    <strong>{ui(simulation)}</strong>
    <h3>{title}</h3>
    <p>{patientContext}</p>
    {indication && <p>{indication}</p>}
    {hasBothAntipyretics(rows.map(row => row.regimen.id)) && <AntipyreticNotice linked={false} ui={ui} />}
  </div>;
  return <article className="pediatric-print-sheet family-sheet">
    <table className="family-sheet__detail"><thead><tr><th>{header(`${ui('Medidas de apoyo y seguimiento')} · ${group}`)}</th></tr></thead>
      <tbody><tr><td><PlanCare label={group} ui={ui} printing /></td></tr></tbody></table>
    <PlanTable rows={rows} Details={Details} translate={translate} ui={ui} printHeader={header(`${ui(planTitle)} · ${group}`)} />
    <p className="family-sheet__notice">{ui(interactionNotice)}</p>
    {rows.map(row => <section key={row.regimen.id} className="family-sheet__chapter">
      <Summary result={resultForDisplay(row)} regimen={row.regimen} family maximumIfNeeded={isPrn(row.response?.result ?? {})}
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
  const numeric=useNumericEntries('family-plan');
  const sharedNumber=(field:string,raw:string,unit:string)=>numeric.entry('shared:'+field,raw,unit);
  const [values, setValues] = useState<Answers>({});
  const [groupKey, setGroup] = useState('');
  const [slotIds, setSlots] = useState<Record<string, string>>({});
  const [painIds, setPain] = useState<string[]>([]);
  const [local, setLocal] = useState<Record<string, Answers>>({});
  const [result, setResult] = useState<PlanResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const [approved, setApproved] = useState(false);
  const [printable, setPrintable] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [contextConfirmed, setContextConfirmed] = useState(false);
  const [externalReviewed, setExternalReviewed] = useState(false);
  const revision = useRef(0);
  const request = useRef<AbortController>();
  useEffect(() => () => {
    revision.current += 1;
    request.current?.abort();
  }, []);
  const group = carePathway(groupKey);
  const age = parsePlanAge(sharedNumber('age_months',values.age_months??'','months'));
  const lines: Line[] = [...Object.values(slotIds), ...painIds].filter(Boolean).flatMap(id => {
    const regimen = findRegimen(id);
    return regimen ? [{ numeric:(field,raw,unit)=>numeric.entry('line:'+id+':'+field,raw,unit),regimen, values: { ...proposedPresentation(regimen), ...local[id] }, indicated: false }] : [];
  });
  const externalProducts = lines.flatMap(({ regimen, values,numeric }) => {
    const concentration = externalProductConcentration(values,numeric);
    return concentration === undefined ? [] : [{ regimen, concentration }];
  });
  const proposed = proposedContext(lines, values);
  const pendingContext = contextNeedsAttention(lines, proposed);
  const needsIdeal = lines.some(line => line.regimen.weight_basis === 'ideal');
  const realWeight = parsePatientWeight(sharedNumber('actual_weight_kg',values.actual_weight_kg??'','kg'));
  const idealWeight = parsePatientWeight(sharedNumber('ideal_weight_kg',values.ideal_weight_kg??'','kg'));
  const compareWeights = realWeight !== null && idealWeight !== null && idealWeight !== realWeight;
  const groupLabel = group?.label ?? '';

  function invalidate() {
    revision.current += 1;
    request.current?.abort();
    setBusy(false);
    setError('');
    setReview(false);
    setApproved(false);
    setPrintable(false);
    setContextConfirmed(false);
    setResult([]);
    setPrepared(false);
  }

  function resetSelections(group: string, months: number | null) {
    numeric.forgetPrefix('line:');
    const plan = carePathway(group);
    setSlots(Object.fromEntries((plan?.slots ?? []).map(slot => [slot.key, slot.optional ? '' :
      slot.ids.find(id => { const regimen = findRegimen(id); return regimen && !ageRestriction(regimen, months); }) ?? ''])));
    setPain(plan?.pain ? defaultAntipyretics(group, months) : []);
    setLocal({});
    setExternalReviewed(false);
  }

  function keepPatientContext(old: Answers): Answers {
    return Object.fromEntries(['age_months', 'actual_weight_kg', ...historyFields.flatMap(field =>
      [field, `${field}_status`])].filter(field => Object.hasOwn(old, field)).map(field => [field, old[field] ?? '']));
  }

  function change(name: string, value: string, numericValue?:NumericEntry) {
    invalidate();
    const contextChanged = name === 'age_months' || name === 'actual_weight_kg';
    if (contextChanged) resetSelections(groupKey, name === 'age_months' ? parsePlanAge(numericValue??value) : age);
    setValues(old => ({ ...(contextChanged ? keepPatientContext(old) : old), [name]: value }));
  }

  function chooseGroup(key: string) {
    invalidate();
    resetSelections(key, age);
    // Preserve the common history, but not an answer about an entirely different indication.
    setValues(keepPatientContext);
    setGroup(key);
  }

  function pickSlot(slot: string, id: string) {
    numeric.forgetPrefix('line:');
    invalidate();
    setExternalReviewed(false);
    setLocal(old => {
      const next = { ...old };
      delete next[slotIds[slot] ?? ''];
      return next;
    });
    setSlots(old => ({ ...old, [slot]: id }));
  }

  function pickPain(id: string) {
    invalidate();
    setExternalReviewed(false);
    const selected = painIds.includes(id);
    setPain(analgesia.ids.filter(candidate => candidate === id ? !selected : painIds.includes(candidate)));
    if (!selected) return;
    setLocal(old => {
      const next = { ...old };
      delete next[id];
      return next;
    });
    if (findRegimen(id)?.weight_basis === 'ideal') setValues(old => ({ ...old, ideal_weight_kg: '' }));
  }

  function changeLine(id: string, field: string, value: string) {
    invalidate();
    if (field === 'product_selection' || field === 'concentration' || field === 'mrsa_profile') setExternalReviewed(false);
    const regimen = lines.find(line => line.regimen.id === id)?.regimen;
    const preferred = regimen ? preferredExternalConcentration(regimen)?.concentration : undefined;
    setLocal(old => ({
      ...old, [id]: {
        ...old[id],
        ...(field === 'mrsa_profile' ? { product_verified: '', external_verified: '' } : {}),
        ...(field === 'product_selection' ? { concentration: value === 'preferred-external' && preferred != null
          ? String(preferred) : value === 'external' ? '' : value } : {}),
        ...(field === 'concentration' ? { product_selection: 'external' } : {}), [field]: value,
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
      setPrepared(false);
      setReview(false);
      setApproved(false);
    }
    try {
      if (print && !approved) return;
      const snapshot = confirmedBatch(lines, values, contextConfirmed, ui, externalReviewed, groupKey,sharedNumber);
      const fresh = await calculatePlan(snapshot, controller.signal);
      if (revision.current !== token) return;
      if (!print) {
        setResult(fresh);
        setPrepared(true);
      } else if ((result.length || fresh.length) && !sameCalculations(result, fresh)) {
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
        setResult([]);
        setPrepared(false);
        setApproved(false);
        setReview(false);
        setError(error instanceof Error ? error.message : ui('No se pudo calcular el plan.'));
      }
    } finally {
      if (revision.current === token) setBusy(false);
    }
  }

  const reviewable = prepared && (result.length ? planReviewable(result) : group?.slots.every(slot => slot.optional));
  return <FamilyNumbers.Provider value={numeric}><div className="space-y-4">
    <section className="card space-y-3 p-4">
      <h2 className="text-xl font-bold">{ui('Plan pediátrico por patología')}</h2>
      <p className="font-semibold text-danger">{ui(simulation)}</p>
      <p className="text-sm text-muted">{ui('Elige las pautas que quieras comparar. Confirma antecedentes, indicaciones, criterios y envases una vez antes de calcular.')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="age_months" label={ui('Edad en meses')} decimal value={values.age_months} change={change} />
        <Input name="actual_weight_kg" label={ui('Peso real (kg)')} decimal value={values.actual_weight_kg} change={change} />
        {historyFields.map(field => <History key={field} field={field} values={proposed} change={change} ui={ui} />)}
      </div>
      <label className="block">{ui('Patología o indicación')}
        <select className="input" value={groupKey} onChange={event => chooseGroup(event.target.value)}>
          <option value="">{ui('Seleccionar indicación')}</option>
          {carePathways.map(item => <option value={item.key} key={item.key}>{ui(item.label)}</option>)}
        </select>
      </label>
    {group && <div className="space-y-4 border-t border-border pt-3">
      <PlanCare label={groupLabel} ui={ui} />
      {group.slots.map(slot => <Options key={slot.key} label={ui(slot.label)} ids={slot.ids}
        selected={slotIds[slot.key] ? [slotIds[slot.key]!] : []} age={age} pick={id => pickSlot(slot.key, id)} text={translate} ui={ui}
        restriction={id => coSelectionRestriction(groupKey,[id,...Object.entries(slotIds).filter(([key])=>key!==slot.key).map(([,value])=>value)])} />)}
      {group.pain && <Options label={ui('Analgesia o antitérmicos para valorar')}
        ids={analgesia.ids} selected={painIds} age={age} pick={pickPain} text={translate} ui={ui} multiple />}
      <p className="text-sm">{ui('Revisa las opciones preseleccionadas y desmarca las que no correspondan al caso simulado.')}</p>
      {hasBothAntipyretics(painIds) && <AntipyreticNotice ui={ui} />}
    </div>}
    </section>
    {group && <section className="card space-y-4 p-4">
      <h3 className="font-bold">{ui('Presentaciones y confirmación')}</h3>
      <p className="text-sm">{ui('Comprueba el envase de cada presentación propuesta. Las preferencias externas requieren además cotejar la ficha técnica exacta antes de mostrar mL.')}</p>
      {needsIdeal && <div className="space-y-1">
        <Input name="ideal_weight_kg" label={ui('Peso ideal explícito (kg)')} decimal value={values.ideal_weight_kg} change={change} />
        {compareWeights && <p className="text-sm">{ui('Coteja ambos pesos en la confirmación: {{actual}} kg reales y {{ideal}} kg ideales.', {
          actual: realWeight, ideal: idealWeight,
        })}</p>}
      </div>}
      {lines.map(line => <LineFields numericPrefix={'line:'+line.regimen.id} key={line.regimen.id} line={line} change={(name, value) => changeLine(line.regimen.id, name, value)} text={translate} ui={ui} />)}
      {externalProducts.length > 0 && <div className="space-y-1 rounded-xl border border-border p-3">
        <p className="font-semibold">{ui('Presentaciones externas para cotejar')}</p>
        <ul className="list-disc ps-5">{externalProducts.map(({ regimen, concentration }) => <li key={regimen.id}>
          {translate.drug(regimen)} · <Details value={concentration} /> mg/mL
        </li>)}</ul>
        <Check label={ui('He comprobado los envases y las fichas técnicas exactas de estas presentaciones externas.')}
          checked={externalReviewed} change={yes => { invalidate(); setExternalReviewed(yes); }} />
      </div>}
      <SharedChecks lines={lines} values={proposed} change={change} text={translate} ui={ui} />
      <Check label={ui('He valorado la idoneidad ambulatoria y los criterios de las pautas elegidas. Confirmo las indicaciones, antecedentes, pesos y envases cotejados.')}
        checked={contextConfirmed} disabled={pendingContext} change={yes => { invalidate(); setContextConfirmed(yes); }} />
      {pendingContext && <p className="text-sm text-warn">{ui('Aclara los antecedentes o criterios pendientes para poder confirmar el conjunto.')}</p>}
    </section>}
    <button type="button" className="btn-primary min-h-11" disabled={busy || !group || !contextConfirmed} onClick={() => void execute()}>
      {busy ? ui('Calculando…') : ui('Calcular seleccionados')}
    </button>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {prepared && <section className="card space-y-3 p-4" aria-label={ui('Propuesta de plan para revisión médica')}>
      <PlanReview rows={result} group={groupLabel} Summary={Summary} Details={Details} translate={translate} ui={ui} />
      {reviewable ? <>
        <p id="whole-plan-review" className="text-sm">{ui('Al validar confirmo mi revisión del plan completo: medidas, medicamentos elegidos y no incluidos, presentaciones, alertas, interacciones y seguimiento. Alcance exclusivo de esta simulación.')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" aria-describedby="whole-plan-review" disabled={busy || approved} onClick={() => { setReview(true); setApproved(true); }}>
            {ui('Validar plan completo')}
          </button>
          {approved && <button type="button" className="btn-ghost" disabled={busy} onClick={() => void execute(true)}>
            {ui('Imprimir o guardar PDF de simulación')}
          </button>}
        </div>
        {approved && review && <p role="status">{ui('Propuesta revisada en simulación. No constituye una orden ni autoriza el uso clínico.')}</p>}
      </> : <p className="font-semibold text-warn">{ui('El conjunto no está listo para validarse. Completa las líneas y revisa los bloqueos.')}</p>}
    </section>}
    {printable && createPortal(<PlanPrint rows={result} group={groupLabel}
      patientContext={<>{groupLabel} · {ui('Edad en meses')} {age} · {ui('Peso real (kg)')} {realWeight}
        {needsIdeal && <> · {ui('Peso ideal explícito (kg)')} {idealWeight}</>}</>}
      Summary={Summary} Details={Details} translate={translate} ui={ui} />, document.body)}
  </div></FamilyNumbers.Provider>;
}
