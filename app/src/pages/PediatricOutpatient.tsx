import { useDisplayCountry } from '../lib/displayDecimal';
import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import { clinicalNumber, numericText, type NumericEntry } from '../lib/clinicalNumber';
import { useNumericEntries } from '../lib/useNumericEntries';
import FamilyPlan, { type PlanSummaryProps } from '../pediatrics/FamilyPlan';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { useEpisodeAgeMonths, useEpisodeWeight } from '../clinical-note/draft';
import { useFormat } from '../lib/useFormat';
import { pediatricDisplay } from '../pediatrics/resultDisplay';
import { displayNumber } from '../lib/displayDecimal';
import { MAX_PATIENT_WEIGHT_KG, MIN_PATIENT_WEIGHT_KG, parsePatientWeight } from '../lib/patientWeight';
import PediatricExport from '../pediatrics/PediatricExport';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { useScopedSearchParams } from '../lib/useScopedSearchParams';
import { useTranslation } from 'react-i18next';
import errorCopy from './pediatricError.locales.json';
import reviewLabels from './pediatricReview.locales.json';
import labelsEsFile from '../pediatrics/labels.es.json';
import { MrsaProfile } from '../pediatrics/MrsaProfile';
import { displayedRegimen, calculationBody, calculatePediatric, findRegimen, numericPayload, pediatricCatalog, regimensForDrug,
  type Calculation, type Fields, type Gate, type Regimen, type Value } from '../pediatrics/catalog';

const labels: Record<string, string> = {
  age_months: 'Edad (meses)', actual_weight_kg: 'Peso real (kg)', ideal_weight_kg: 'Peso ideal (kg)',
  adjusted_weight_kg: 'Peso ajustado (kg)', egfr_mL_min: 'Filtrado renal (mL/min)',
  dose_mg: 'Dosis por toma (mg)', dose_mg_per_kg: 'Dosis (mg/kg)', dose_mg_per_kg_range: 'Rango de dosis (mg/kg)',
  max_mg_per_dose: 'Máximo por toma (mg)', adult_max_daily_mg: 'Máximo diario adulto (mg)',
  daily_max_mg_per_kg: 'Máximo diario (mg/kg)', frequency: 'Frecuencia', duration_days: 'Duración (días)',
  doses_per_day: 'Tomas por día', total_doses: 'Número total de tomas', route: 'Vía',
  dosing_weight_kg: 'Peso utilizado (kg)', weight_basis: 'Base de peso', administration: 'Administración / alimentos',
  contraindications: 'Contraindicaciones', cautions: 'Precauciones', min_age_months: 'Edad mínima (meses)',
  max_age_months: 'Edad máxima (meses)', verified_concentrations: 'Presentaciones verificadas',
  mg_per_ml: 'mg/mL', label: 'Presentación', product_strength: 'Concentración / presentación',
  volume_per_dose: 'Volumen por toma', exact_ml: 'Volumen exacto (mL)', rounded_0_1_ml: 'Volumen redondeado (mL)',
  concentration_mg_per_ml: 'Concentración (mg/mL)', estimated_total_course_ml: 'Volumen total del curso (mL)',
  renal_adjustment: 'Función renal', hepatic_adjustment: 'Función hepática', source: 'Fuente', source_url: 'Enlace de la fuente',
  instructions: 'Instrucciones', drops_per_dose: 'Gotas por toma', doses_per_day_range: 'Intervalo de tomas por día',
  volume_per_administration_ml: 'Volumen por aplicación (mL)', applications_per_day: 'Aplicaciones por día',
  sachets_per_day: 'Sobres al día', sachet_schedule: 'Pauta de sobres por día', day: 'Día', sachets: 'Sobres',
  total_rehydration_ml: 'Volumen total de rehidratación (mL)', administration_hours: 'Duración (horas)',
  target_ml_per_hour: 'Volumen por hora (mL/h)', min_age_months_exclusive: 'Edad que debe superarse (meses)',
  oral_course_reconciliation_required: 'Es necesario descontar el tratamiento IV y confirmar las tomas orales pendientes',
  bands: 'Bandas de edad/peso y pauta', schedule: 'Pauta por fases', topical_instructions: 'Instrucciones tópicas',
  device: 'Dispositivo', puffs: 'Inhalaciones (puffs)', matched_band: 'Banda aplicable', dosing_instructions: 'Instrucciones',
  required_patient_flags: 'Criterios clínicos necesarios', excluded_patient_flags: 'Exclusiones clínicas',
  minimum_patient_values: 'Valores mínimos requeridos', maximum_patient_values: 'Valores máximos permitidos',
  known_renal_impairment: 'Insuficiencia renal conocida', known_hepatic_impairment: 'Insuficiencia hepática conocida',
};
const label = (key: string) => labels[key] || key.replaceAll('_', ' ');
const patientWeightFields = new Set(['actual_weight_kg', 'ideal_weight_kg', 'adjusted_weight_kg']);
const omitted = new Set(['id', 'drug_id', 'drug', 'diagnosis', 'dose_model', 'liquid_capable', 'source_url',
  'medication_safety', 'prescription_status', 'status', 'regimen_id']);

const familyLabels: Record<string, string> = {
  mode: 'Tipo de ajuste', minimum_egfr: 'Filtrado renal mínimo (mL/min)', message: 'Condición de la ficha',
  detail: 'Nota de la fuente', block_if_severe: 'Bloqueo si el deterioro es grave',
  repeat_after_days: 'Repetición después de (días)', min_weight_kg: 'Peso inferior excluido (kg)',
  min_weight_kg_inclusive: 'Peso mínimo incluido (kg)', max_weight_kg: 'Peso máximo (kg)',
  mg_per_drop: 'Cantidad por gota (mg)', drops_per_ml: 'Gotas por mL', exact_product_name: 'Nombre del producto exacto',
  drop_factor_source_url: 'Fuente del factor de goteo', warning: 'Advertencia',
  volume_status: 'Estado del cálculo de volumen', drops_status: 'Estado del cálculo en gotas',
};
const familyValues: Record<string, string> = {
  actual: 'Peso real', ideal: 'Peso ideal', adjusted: 'Peso ajustado',
  standard_if_egfr_at_least: 'Pauta estándar según filtrado renal mínimo',
  block_standard_regimen: 'Pauta estándar bloqueada con este criterio',
  none_required: 'La ficha no indica ajuste',
  no_specific_adjustment_encoded: 'Sin ajuste específico en el registro',
  caution_no_specific_reduction: 'Precaución sin reducción específica',
  concentration_required_for_ml: 'Falta la concentración para calcular mL',
  verified_exact_product_drop_factor_required: 'Falta verificar el factor de goteo del producto',
};
const familyLabel = (key: string) => familyLabels[key] ?? label(key);

function Details({ value, sourceText, resultPath }: { value: Value; resultPath?: string; sourceText?: (source: string) => string }) {
  const ui = useClinicalUi();
  const f = useFormat();
  if (typeof value === 'number') return <span>{pediatricDisplay(value, resultPath ?? '', f.locale)}</span>;
  if (value == null) return <span>{ui("No consta en la fuente")}</span>;
  if (Array.isArray(value)) return <ul className={sourceText ? 'list-disc space-y-1 ps-5' : 'space-y-1'}>{value.map((v, i) =>
    <li key={i}><Details value={v} sourceText={sourceText} /></li>)}</ul>;
  if (typeof value === 'object') return <dl className="space-y-2">{Object.entries(value).filter(([k]) => !omitted.has(k)).map(([k, v]) =>
    <div key={k}><dt className="font-semibold">{ui(sourceText ? familyLabel(k) : label(k))}</dt>
      <dd className="ms-3"><Details value={v} sourceText={sourceText} resultPath={resultPath === undefined ? undefined : resultPath ? resultPath+'.'+k : k} /></dd></div>)}</dl>;
  if (sourceText && typeof value === 'string') {
    const translated = Object.hasOwn(familyValues, value) ? ui(familyValues[value]!) : sourceText(value);
    return <span lang={translated === value && /[A-Za-z]/.test(value) ? 'en' : undefined} dir="auto">{translated}</span>;
  }
  return <span>{typeof value === 'boolean' ? (value ? ui("Sí") : ui("No")) : String(value)}</span>;
}

const routeWords: Record<string, string> = {
  PO: 'Oral', topical: 'Tópica', inhaled: 'Inhalada', intranasal: 'Intranasal', ophthalmic: 'Oftálmica', otic: 'Ótica',
  'IM auto-injector': 'Intramuscular (autoinyector)',
};
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const humanFlag = (field: string) => field.replaceAll('_', ' ');
const labelsEs = labelsEsFile as { drugs: Record<string, string>; diagnoses: Record<string, string>; texts: Record<string, string> };

/** Spanish headings for drug and indication are an unreviewed machine translation; the source text stays in the sheet. */
function useRegimenText() {
  const { i18n } = useTranslation();
  const translated = i18n.resolvedLanguage === 'es';
  return {
    translated,
    drug: (r: { drug: string }) => (translated ? labelsEs.drugs[r.drug] ?? r.drug : r.drug),
    diagnosis: (r: { id: string; diagnosis: string }) => (translated ? labelsEs.diagnoses[r.id] ?? r.diagnosis : r.diagnosis),
    /** Frequency, administration and safety wording: translated only on an exact match; otherwise the source wording. */
    text: (value: string) => (translated ? labelsEs.texts[value] ?? value : value),
  };
}

function TranslationNotice({ translated }: { translated: boolean }) {
  const ui = useClinicalUi();
  return <p className="text-xs text-muted" data-testid="pediatric-language-note">{translated
    ? ui('Traducción automática de título, frecuencia, administración y criterios de seguridad: pendiente de revisión clínica. El texto original (inglés) está en la ficha completa. Dosis, unidades y cifras no se traducen.')
    : ui('Contenido clínico en el idioma de la fuente; traducción clínica pendiente de revisión.')}</p>;
}

function RegimenPicker({ drug, onPick, onDrug }: { drug: string; onPick: (id: string, drugId: string) => void; onDrug: (id: string) => void }) {
  const ui = useClinicalUi();
  const text = useRegimenText();
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const language=useTranslation().i18n.resolvedLanguage;
  const pool = drug ? regimensForDrug(drug) : pediatricCatalog.regimens;
  const q = fold(query.trim()).replace(/gingivoestomatitis|gengivoestomatite/, "herpes");
  const matches = pool.filter((r) => !q || fold(`${r.drug} ${text.drug(r)} ${r.diagnosis} ${text.diagnosis(r)} ${r.id}`).includes(q));
  const shown = all || q ? matches : matches.slice(0, 12);
  const drugName = drug ? pediatricCatalog.drugs.find((d) => d.id === drug)?.name : '';
  return <section className="card space-y-3 p-4" aria-label={ui("Selección de pauta")}>
    {!drug && <div className="flex flex-wrap gap-2">
      <Link className="btn-ghost" to="/clinical?population=children">{language==='pt'?'Guias pediátricos':language==='es'?'Guías pediátricas':'Paediatric guides'}</Link>
      {(language==='pt'?['Otite','Febre','Asma','Herpes','Varicela']:language==='es'?['Otitis','Fiebre','Asma','Herpes','Varicela']:['Otitis','Fever','Asthma','Herpes','Varicella']).filter(k=>pool.some(r=>fold(text.diagnosis(r)).includes(fold(k)))).map(k=><button className="btn-ghost" key={k} type="button" onClick={()=>setQuery(query===k?'':k)}>{k}</button>)}
    </div>}
    <label className="block font-semibold" htmlFor="pediatric-search">{ui("Buscar fármaco o indicación")}</label>
    <input id="pediatric-search" type="search" className="input" value={query} placeholder={ui("p. ej. salbutamol, otitis, fiebre")}
      onChange={(e) => { setQuery(e.target.value); setAll(false); }} />
    {drug && <p className="text-sm">{ui("Fármaco")}: <strong>{drugName}</strong>{' '}
      <button type="button" className="min-h-11 underline" onClick={() => onDrug('')}>{ui("Ver todos")}</button></p>}
    <TranslationNotice translated={text.translated} />
    {matches.length === 0 ? <p>{ui("Sin resultados. Prueba con otro nombre.")}</p> :
      <ul className="space-y-2" aria-label={ui("Pautas disponibles")}>{shown.map((r) => <li key={r.id}>
        <button type="button" data-regimen-id={r.id} className="w-full min-h-11 rounded-xl border border-border bg-surface p-3 text-start hover:border-primary" onClick={() => onPick(r.id, r.drug_id)}>
          <span className="block font-bold">{text.drug(r)}</span>
          <span className="block text-sm text-muted">{text.diagnosis(r)}</span>
        </button></li>)}</ul>}
    {!all && !q && matches.length > shown.length && <button type="button" className="btn-ghost" onClick={() => setAll(true)}>
      {ui("Ver las {{n}} pautas restantes", { n: matches.length - shown.length })}</button>}
  </section>;
}

const summaryKeys = ['puffs', 'dose_mg', 'volume_per_dose', 'dosing_weight_kg', 'weight_basis', 'concentration_mg_per_ml',
  'route', 'frequency', 'doses_per_day', 'total_doses', 'duration_days', 'max_mg_per_dose', 'adult_max_daily_mg',
  'daily_max_mg_per_kg', 'estimated_total_course_ml', 'device', 'schedule', 'topical_instructions', 'dosing_instructions',
  'instructions', 'drops_per_dose', 'volume_per_administration_ml', 'doses_per_day_range', 'applications_per_day',
  'sachets_per_day', 'sachet_schedule', 'total_rehydration_ml', 'administration_hours', 'target_ml_per_hour',
  'oral_course_reconciliation_required', 'administration'];
const isEmpty = (v: Value | undefined) => v == null || (Array.isArray(v) && v.length === 0);

function ResultSummary({ result, regimen, maximumIfNeeded = false, family, print }: PlanSummaryProps) {
  const ui = useClinicalUi();
  const text = useRegimenText();
  const merged: Fields = { ...result };
  const flattened = new Set<string>();
  // A matched device band is shown as device + puffs; the band itself stays in the detail.
  const device = merged.device;
  if (device && typeof device === 'object' && !Array.isArray(device)) {
    if (typeof device.device === 'string') merged.device = device.device; else delete merged.device;
    if (device.puffs != null) merged.puffs = device.puffs;
    flattened.add('device');
  }
  // Route, frequency and administration come from the same source sheet when the calculation does not repeat them.
  if (!Object.hasOwn(merged, 'route') && regimen.route) merged.route = routeWords[regimen.route] ? ui(routeWords[regimen.route]!) : regimen.route;
  for (const key of ['frequency', 'administration', 'duration_days'] as const) {
    if (isEmpty(merged[key]) && !isEmpty(regimen[key])) merged[key] = regimen[key] as Value;
  }
  if (!['actual', 'ideal', 'adjusted'].includes(String(merged.weight_basis))) delete merged.weight_basis;
  if (typeof merged.route === 'string' && routeWords[merged.route]) merged.route = ui(routeWords[merged.route]!);
  if (!family) for (const key of ['frequency', 'administration', 'instructions'] as const)
    if (typeof merged[key] === 'string') merged[key] = text.text(merged[key]);
  const primary = summaryKeys.filter((key) => !isEmpty(merged[key]));
  const detail = Object.entries(result).filter(([key]) => flattened.has(key) || !primary.includes(key));
  const rest = Object.fromEntries(detail.filter(([, v]) => !isEmpty(v)));
  const absent = Object.keys(rest).filter((k) => rest[k] == null);
  const present = Object.fromEntries(Object.entries(rest).filter(([, v]) => v != null));
  const display = (value: Value, key = '') => <Details value={value} resultPath={key && !Object.hasOwn(result,key) ? undefined : key} sourceText={family ? text.text : undefined} />;
  const heading = (key: string) => <>
    {ui(family ? familyLabel(key) : label(key))}
    {maximumIfNeeded && ['total_doses', 'estimated_total_course_ml'].includes(key) && <> · {ui('máximo teórico')}</>}
  </>;
  if (print) return <table className="family-sheet__detail">
    <colgroup><col className="family-sheet__field-name" /><col /></colgroup>
    <thead><tr><th colSpan={2} className="text-start">{print.header}</th></tr></thead>
    <tbody>
      {print.alerts && <tr><th scope="row">{ui('Revisar avisos')}</th><td>{print.alerts}</td></tr>}
      {primary.map(key => <tr key={key}><th scope="row">{heading(key)}</th><td>{display(merged[key] ?? null,key)}</td></tr>)}
      {Object.entries(present).filter(([key]) => !omitted.has(key) || key === 'source_url').map(([key, value]) =>
        <tr key={key}><th scope="row">{heading(key)}</th><td>{display(value,key)}</td></tr>)}
    </tbody>
  </table>;
  return <>
    <dl className="grid gap-3 sm:grid-cols-2" aria-label={ui("Cálculo y pauta")}>
      {primary.map((key) => <div className="rounded-xl border border-primary/30 bg-surface-2 p-3" key={key}>
        <dt className="font-bold">{heading(key)}</dt><dd className="mt-1 text-lg">{display(merged[key] ?? null,key)}</dd>
      </div>)}
    </dl>
    {detail.length > 0 && <details className="border-t border-border pt-3">
      <summary className="min-h-11 cursor-pointer font-bold">{ui("Detalle, precauciones y fuente")}</summary>
      <div className="mt-2 space-y-2">
        {display(present)}
        {absent.length > 0 && <p className="text-sm text-muted">{ui("Sin dato en la fuente")}: {absent.map((k) => ui(label(k))).join(', ')}</p>}
      </div>
    </details>}
  </>;
}

function Flag({ field, title, values, change }: { field: string; title: string; values: Record<string, string>; change: (f: string, v: string) => void }) {
  return <label className="flex min-h-11 items-start gap-2">
    <input type="checkbox" className="mt-1" data-field={field} checked={values[field] === 'yes'} onChange={(e) => change(field, e.target.checked ? 'yes' : '')} />
    <span>{title}</span></label>;
}

function ReviewedIndividualExport(props: ComponentProps<typeof PediatricExport>) {
  const ui = useClinicalUi();
  const [confirmed, setConfirmed] = useState(false);
  return <>
    <label className="block"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> {ui("Confirmo haber revisado el resultado completo, sus límites y advertencias")}</label>
    {confirmed && <PediatricExport {...props} />}
  </>;
}

function RegimenForm({ regimen: original, initialValues }: { regimen: Regimen; initialValues?: Record<string, string> }) {
  const ui = useClinicalUi();
  const displayCountry = useDisplayCountry();
  const numeric = useNumericEntries(`pediatric:${original.id}`);
  const units:Record<string,string>={age_months:"months",actual_weight_kg:"kg",ideal_weight_kg:"kg",adjusted_weight_kg:"kg",egfr_mL_min:"mL/min",selected_dose_per_kg:"mg/kg",selected_duration_days:"days",selected_volume_ml:"mL",concentration:"mg/mL"};
  const read=(field:string)=>field==='actual_weight_kg'&&fromEpisode.has(field)&&episodeWeight!==null?episodeWeight:numeric.entry(field,values[field]??"",units[field]??"");
  const text = useRegimenText();
  const episodeAge = useEpisodeAgeMonths();
  const episodeWeight = useEpisodeWeight();
  // Episode continuity: only when the caller supplied no values (FAST hand-off keeps its own), read-only and flagged.
  const [fromEpisode, setFromEpisode] = useState<Set<string>>(() => {
    const keys = new Set<string>();
    if (initialValues) return keys;
    if (episodeAge !== null) keys.add('age_months');
    if (episodeWeight !== null) keys.add('actual_weight_kg');
    return keys;
  });
  const [values, setValues] = useState<Record<string, string>>(() => initialValues ?? {
    ...(fromEpisode.has('age_months') && episodeAge !== null ? { age_months: episodeAge } : {}),
    ...(fromEpisode.has('actual_weight_kg') && episodeWeight !== null ? { actual_weight_kg: numericText(episodeWeight) } : {}),
  });
  const regimen = displayedRegimen(original, values.mrsa_profile);
  const [response, setResponse] = useState<Calculation>();
  const [calculation, setCalculation] = useState<{body: Fields; revision: number}>();
  const [error, setError] = useState('');
  const { i18n } = useTranslation();
  const failure = errorCopy[i18n.resolvedLanguage as keyof typeof errorCopy] ?? errorCopy.en;
  const [busy, setBusy] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (response) {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView?.({ block: 'start' });
    }
  }, [response]);
  const revision = useRef(0);
  const weightKey = JSON.stringify(episodeWeight);
  const priorEpisode = useRef({ episodeAge, weightKey });
  useLayoutEffect(() => {
    const previous = priorEpisode.current;
    priorEpisode.current = { episodeAge, weightKey };
    const ageChanged = fromEpisode.has('age_months') && previous.episodeAge !== episodeAge;
    const weightChanged = fromEpisode.has('actual_weight_kg') && previous.weightKey !== weightKey;
    if (!ageChanged && !weightChanged) return;
    // Discard the old result and any pending reply before the next paint.
    revision.current += 1;
    setValues(old => ({ ...old,
      ...(ageChanged ? { age_months: episodeAge ?? '' } : {}),
      ...(weightChanged ? { actual_weight_kg: episodeWeight === null ? '' : numericText(episodeWeight) } : {}),
    }));
    setResponse(undefined); setCalculation(undefined); setError(''); setBusy(false);
  }, [episodeAge, episodeWeight, weightKey, fromEpisode]);
  const change = (field: string, entered: NumericEntry) => {
    numeric.remember(field, entered);
    const value = numericText(entered);
    revision.current += 1;
    setValues((old) => ({ ...old, ...(field==='concentration'||field==='mrsa_profile'?{product_verified:'',external_verified:''}:{}), [field]: value }));
    setFromEpisode((old) => { if (!old.has(field)) return old; const next = new Set(old); next.delete(field); return next; });
    setResponse(undefined); setCalculation(undefined); setError(''); setBusy(false);
  };
  const bands = Array.isArray(regimen.bands) ? regimen.bands as Fields[] : [];
  const basis = regimen.weight_basis;
  const needsAge = regimen.min_age_months != null || regimen.max_age_months != null
    || bands.some((b) => 'min_age_months' in b || 'max_age_months' in b);
  const hsv = regimen.id === 'acyclovir-hsv-mucocutaneous-standard-renal';
  const byWeight = hsv && values.hsv_mode === 'weight';
  const needsActual = byWeight || basis === 'actual' || basis === 'ideal' || basis === 'adjusted'
    || bands.some((b) => ['min_weight_kg', 'min_weight_kg_inclusive', 'max_weight_kg'].some((k) => k in b));
  const valueGates = [...(regimen.minimum_patient_values || []), ...(regimen.maximum_patient_values || [])].map((g) => g.field);
  const requiredNumbers = [...new Set([
    ...(needsAge ? ['age_months'] : []), ...(needsActual ? ['actual_weight_kg'] : []),
    ...(basis === 'ideal' ? ['ideal_weight_kg'] : basis === 'adjusted' ? ['adjusted_weight_kg'] : []),
    ...valueGates.filter((f) => f !== 'age_months' && f !== 'actual_weight_kg'),
  ])];
  const required = (regimen.required_patient_flags || []);
  const requiredFields = new Set(required.map((g) => g.field));
  const redFlagGates: Gate[] = [...(regimen.excluded_patient_flags || []),
    ...pediatricCatalog.condition_rules.filter((r) => !r.drug || r.drug === regimen.drug)]
    .filter((g) => !requiredFields.has(g.field));
  const organ: Gate[] = [{ field: 'known_renal_impairment' }, { field: 'known_hepatic_impairment' }];
  const redFlags = [...new Map([...redFlagGates, ...organ].map((g) => [g.field, g])).values()];
  const additionalEgfr = values.known_renal_impairment === 'yes' && Boolean(regimen.renal_adjustment)
    && !requiredNumbers.includes('egfr_mL_min');
  const numericFields = [...requiredNumbers, ...(additionalEgfr ? ['egfr_mL_min'] : [])];
  const allExcluded = redFlags.every((g) => values[g.field] === 'no' || values[g.field] === 'yes');
  const input = (field: string, title: string, type = 'text') => <label key={field} className="block">{ui(title)}
    {type==='text'?<ClinicalNumericInput className="input mt-1" data-field={field} aria-label={ui(title)}
      contract={{unit:units[field]??'',...(patientWeightFields.has(field)?{minimum:'1',maximum:'180'}:{minimum:'0'})}} scope={`pediatric:${original.id}:${field}`} value={read(field)} onChange={value=>change(field,value)} />
      :<input className="input mt-1" data-field={field} type={type} value={values[field]||''} onChange={e=>change(field,e.target.value)}/>}</label>;
  const confirmAll = (checked: boolean) => {
    revision.current += 1;
    setValues((old) => {
      const next = { ...old };
      for (const g of redFlags) if (checked) { if (next[g.field] !== 'yes') next[g.field] = 'no'; } else if (next[g.field] === 'no') delete next[g.field];
      return next;
    });
    setResponse(undefined); setCalculation(undefined); setError(''); setBusy(false);
  };
  const noneKnown = (field: 'allergies' | 'active_medications') => values[`${field}_reviewed`] === 'yes' && !(values[field] || '').trim();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const requestedRevision = ++revision.current;
    setResponse(undefined); setCalculation(undefined); setError('');
    try {
      const patient: Fields = {};
      for (const field of numericFields) if (values[field]?.trim()) {
        if (patientWeightFields.has(field)) {
          const weight = parsePatientWeight(read(field));
          if (weight === null) throw new Error(ui("{{label}}: introduce un peso finito entre {{minimum}} y {{maximum}} kg, ambos incluidos.", {
            label: ui(label(field)), minimum: MIN_PATIENT_WEIGHT_KG, maximum: MAX_PATIENT_WEIGHT_KG,
          }));
          patient[field] = numericPayload(read(field),ui(label(field)),false,'kg',true);
        } else patient[field] = numericPayload(read(field), ui(label(field)), !field.includes('weight'),units[field]??'');
      }
      for (const gate of [...required, ...redFlags]) if (values[gate.field]) patient[gate.field] = values[gate.field] === 'yes';
      if (values.hepatic_severity && values.known_hepatic_impairment === 'yes') patient.hepatic_severity = values.hepatic_severity;
      for (const field of ['allergies', 'active_medications']) {
        const listed = (values[field] || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (values[`${field}_reviewed`] === 'yes' || listed.length) patient[field] = listed;
      }
      if (byWeight && (values.hsv_confirm !== 'yes' || !allExcluded || redFlags.some(g=>values[g.field]!=='no') ||
          !['allergies','active_medications'].every(field=>Array.isArray(patient[field])))) {
        throw new Error(tr('Confirma la indicación, revisa las alergias y la medicación y documenta los riesgos.','Confirme a indicação, reveja alergias e medicação e documente os riscos.'));
      }
      const body = calculationBody(regimen, patient, values, {
        dose: ui("Dosis elegida"), duration: ui("Duración elegida"), volume: ui("Volumen elegido"),
        concentration: ui("Concentración"), confirmProduct: ui("Confirma la presentación exacta antes de calcular mL"),
      }, Object.fromEntries(["selected_dose_per_kg","selected_duration_days","selected_volume_ml","concentration"].map(field=>[field,read(field)])));
      setBusy(true);
      const result = await calculatePediatric(body);
      if (revision.current === requestedRevision) { setCalculation({body, revision: requestedRevision}); setResponse(result); }
    } catch (e) {
      if (revision.current === requestedRevision) setError(e instanceof Error ? e.message : ui("Error de cálculo"));
    } finally {
      if (revision.current === requestedRevision) setBusy(false);
    }
  };
  const pt=i18n.resolvedLanguage==='pt';
  const tr=(es:string,portuguese:string)=>pt?portuguese:es;
  const negativeQuestion=(gate:Gate)=>gate.field==='renal_adjustment_required'
    ?tr('¿Se necesita ajustar la dosis por función renal?','É necessário ajustar a dose à função renal?')
    :gate.field==='immediate_or_severe_beta_lactam_allergy'
      ?tr('¿Hay alergia inmediata o grave a betalactámicos?','Há alergia imediata ou grave a beta-lactâmicos?')
      :humanFlag(gate.field);
  const concentrations=Array.isArray(regimen.verified_concentrations)?regimen.verified_concentrations.flatMap(v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.mg_per_ml==='number'?[v.mg_per_ml]:[]):[];
  const concentrationValue=clinicalNumber(read("concentration"),{unit:"mg/mL",minimum:"0",exclusiveMinimum:true});
  const external=concentrationValue!==null&&concentrations.length>0&&!concentrations.includes(concentrationValue);
  const durationRange = Array.isArray(regimen.duration_days)||regimen.id==='clarithromycin-aom-penicillin-allergy';
  return <div className="space-y-4">
    <section id="pediatric-reference" className="card p-4 space-y-2" aria-label={ui("Ficha canónica")}>
      <h2 className="text-xl font-bold">{text.drug(regimen)}</h2>
      <p>{text.diagnosis(regimen)}</p>
      <TranslationNotice translated={text.translated} />
      <SheetScope id={regimen.id} />
      <details>
        <summary className="min-h-11 cursor-pointer font-semibold">{ui("Ficha completa de la pauta y fuente")}</summary>
        <div className="mt-2 space-y-2">
          <p className="text-sm">{regimen.id}</p>
          <Details value={regimen} />
          {typeof regimen.source_url === 'string' && <a className="underline" href={regimen.source_url} target="_blank" rel="noreferrer">{ui("Consultar fuente canónica")}</a>}
        </div>
      </details>
    </section>
    <form id="pediatric-input" onSubmit={submit} className="card p-4 space-y-4" aria-label={ui("Cálculo pediátrico")}>
      <h2 className="text-lg font-bold">{ui("Datos del paciente")}</h2>
      {hsv && <fieldset className="space-y-2 rounded-xl border border-border p-3">
        <legend className="font-bold">{tr('Aciclovir oral · elegir indicación','Aciclovir oral · escolher indicação')}</legend>
        <select aria-label={tr('Esquema de aciclovir','Esquema de aciclovir')} className="input" value={byWeight?'weight':'age'} onChange={e=>{change('hsv_mode',e.target.value);change('hsv_confirm','')}}>
          <option value="age">{tr('Herpes simple mucocutáneo · por edad','Herpes simples mucocutâneo · por idade')}</option>
          <option value="weight">{tr('Gingivoestomatitis herpética · por peso (simulación)','Gengivoestomatite herpética · por peso (simulação)')}</option>
        </select>
        {byWeight ? <>
          <p>{tr('Solo casos ficticios. Uso fuera de ficha técnica. Pendiente de revisión pediátrica y farmacéutica.','Apenas casos fictícios. Utilização fora do RCM. Aguarda revisão pediátrica e farmacêutica.')}</p>
          <label className="block"><input type="checkbox" checked={values.hsv_confirm==='yes'} onChange={e=>change('hsv_confirm',e.target.checked?'yes':'')} /> {tr('Caso ficticio de gingivoestomatitis herpética en paciente inmunocompetente, sin complicaciones, con vía oral adecuada e indicación antiviral confirmada.','Caso fictício de gengivoestomatite herpética em doente imunocompetente, sem complicações, com via oral adequada e indicação antiviral confirmada.')}</label>
          <a className="underline" href="https://www.guia-abe.es/generalidades-antivirales-de-uso-en-pediatr%C3%ADa" target="_blank" rel="noreferrer">Guía-ABE · {tr('Antivirales pediátricos (España)','Antivirais pediátricos (Espanha)')}</a>
        </> : <p>{tr('La ficha general utiliza tramos de edad. Para gingivoestomatitis, selecciona la simulación por peso.','A ficha geral utiliza grupos etários. Para gengivoestomatite, selecione a simulação por peso.')}</p>}
      </fieldset>}
      <MrsaProfile regimen={regimen} values={values} change={change} label={ui("Fuente")} />
      {requiredNumbers.some((f) => fromEpisode.has(f)) && <p className="text-sm text-muted" role="note" data-testid="episode-prefill-note">{ui("Edad o peso tomados del episodio actual; compruébelos con este paciente.")}</p>}
      {requiredNumbers.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{requiredNumbers.map((f) => input(f, ui(label(f))))}</div>}
      {(regimen.dose_mg_per_kg_range || durationRange || regimen.dose_model === 'fixed_volume_band') && <div className="grid gap-3 sm:grid-cols-2">
        {regimen.dose_mg_per_kg_range && input('selected_dose_per_kg', ui("Dosis elegida dentro del rango (mg/kg)"))}
        {durationRange && input('selected_duration_days', ui("Duración elegida (días; solo si la fuente exige selección)"))}
        {regimen.dose_model === 'fixed_volume_band' && input('selected_volume_ml', ui("Volumen elegido dentro del rango (mL)"))}
      </div>}
      {required.length > 0 && <fieldset className="space-y-1"><legend className="font-bold">{ui("Criterio necesario para esta pauta")}</legend>
        {required.map((gate) => gate.equals===false?<label className="block space-y-2" key={gate.field}>
          <span>{negativeQuestion(gate)}</span>
          <select aria-label={negativeQuestion(gate)} data-field={gate.field} className="input" value={values[gate.field]??''} onChange={e=>change(gate.field,e.target.value)}>
            <option value="">{tr('Sin confirmar','Por confirmar')}</option>
            <option value="yes">{tr('Sí','Sim')}</option><option value="no">{tr('No','Não')}</option>
          </select>
          <span className="block text-sm text-muted">{tr('Si la respuesta es afirmativa o se desconoce, esta pauta estándar queda bloqueada.','Se a resposta for afirmativa ou desconhecida, este esquema padrão fica bloqueado.')}</span>
        </label>:<label className="flex min-h-11 items-start gap-2" key={gate.field}>
          <input type="checkbox" className="mt-1" data-field={gate.field} aria-label={humanFlag(gate.field)} checked={values[gate.field] === 'yes'} onChange={(e) => change(gate.field, e.target.checked ? 'yes' : '')} />
          <span>{gate.message ? text.text(gate.message) : humanFlag(gate.field)}</span></label>)}
      </fieldset>}
      <fieldset className="space-y-3"><legend className="font-bold">{ui("Alergias y medicación actual")}</legend>
        {(['allergies', 'active_medications'] as const).map((f) => <div key={f} className="space-y-1">
          {input(f, f === 'allergies' ? ui("Alergias (sustancias o clases, separadas por comas)") : ui("Medicación actual (separada por comas)"), 'search')}
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={noneKnown(f)} disabled={Boolean((values[f] || '').trim())}
            onChange={(e) => change(`${f}_reviewed`, e.target.checked ? 'yes' : '')} />
            {f === 'allergies' ? ui("Sin alergias conocidas") : ui("Sin medicación actual")}</label>
        </div>)}
      </fieldset>
      <details className="rounded-xl border border-border p-3" open={redFlags.some((g) => values[g.field] === 'yes')}>
        <summary className="min-h-11 cursor-pointer font-bold">{ui("Banderas rojas y contraindicaciones ({{n}})", { n: redFlags.length })}</summary>
        <div className="mt-2 space-y-1">
          <label className="flex min-h-11 items-start gap-2 font-semibold"><input type="checkbox" className="mt-1" checked={allExcluded && redFlags.every((g) => values[g.field] === 'no')}
            onChange={(e) => confirmAll(e.target.checked)} />{ui("He descartado todas (sin marcar = no documentado)")}</label>
          {redFlags.map((gate) => <Flag key={gate.field} field={gate.field} values={values} change={(f, v) => change(f, v)}
            title={(gate.message && !['known_renal_impairment', 'known_hepatic_impairment'].includes(gate.field)) ? text.text(gate.message) : ui(label(gate.field))} />)}
          {additionalEgfr && <div className="mt-2">{input('egfr_mL_min', ui(label('egfr_mL_min')))}</div>}
          {values.known_hepatic_impairment === 'yes' && <label className="block">{ui("Gravedad de insuficiencia hepática")} <select className="input" data-field="hepatic_severity" value={values.hepatic_severity || ''} onChange={(e) => change('hepatic_severity', e.target.value)}>
            <option value="">{ui("Sin documentar")}</option><option value="mild">{ui("Leve")}</option><option value="moderate">{ui("Moderada")}</option><option value="severe">{ui("Grave")}</option>
          </select></label>}
        </div>
      </details>
      {regimen.liquid_capable === true && <details className="rounded-xl border border-border p-3" open={Boolean(values.concentration)}>
        <summary className="min-h-11 cursor-pointer font-bold">{ui("Calcular volumen (mL) con la presentación exacta")}</summary>
        <div className="mt-2 space-y-2">
          {concentrations.length>0&&<p className="text-sm">{tr('Concentraciones del registro','Concentrações do registo')} · {concentrations.map(n=>displayNumber(n,i18n.language,12)+' mg/mL').join(' · ')}</p>}
          {external&&<p className="text-warn font-semibold">{tr('Concentración fuera del registro. Comprobar el envase y la ficha exacta. No cambiar la cifra para desbloquear el cálculo.','Concentração fora do registo. Confirmar a embalagem e o RCM exato. Não alterar o valor para desbloquear o cálculo.')}</p>}
          {input('concentration', ui("Concentración verificada (mg/mL)"))}
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={values.product_verified === 'yes'} onChange={(e) => change('product_verified', e.target.checked ? 'yes' : '')} />{ui("He verificado la concentración del producto exacto")}</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={values.external_verified === 'yes'} onChange={(e) => change('external_verified', e.target.checked ? 'yes' : '')} />{ui("Presentación externa al registro: ficha técnica comprobada")}</label>
        </div>
      </details>}
      <p className="text-xs text-muted">{ui("Usa punto decimal. Los campos sin marcar no se interpretan como negativos; una dosis calculable no confirma la indicación.")}</p>
      <button className="btn-primary min-h-11" disabled={busy} type="submit">{busy ? ui("Calculando…") : ui("Comprobar y calcular")}</button>
      {error && <div role="alert" className="rounded-xl border border-danger p-3 text-danger" data-testid="pediatric-error">
        <p className="font-semibold">{failure.lead}</p>
        <p className="mt-1 text-sm">{failure.hint} <Link to="/drugs" className="inline-flex min-h-11 items-center font-semibold underline">{failure.link}</Link></p>
        <p className="mt-1 text-xs font-normal text-muted">{failure.detail}: {error}</p>
      </div>}
    </form>
    <div aria-live="polite" aria-atomic="true" className="sr-only">{response ? (response.blocked ? ui("Cálculo bloqueado. Revisa las alertas.") : ui("Resultado aritmético disponible. Requiere revisión clínica.")) : ''}</div>
    {response && <section ref={resultRef} tabIndex={-1} id="pediatric-result" className={`card p-4 space-y-3 ${response.blocked ? 'border-danger' : 'border-primary'}`} aria-label={ui("Resultado pediátrico")}>
      <h2 className="text-xl font-bold">{response.blocked ? ui("Cálculo bloqueado") : ui("Resultado aritmético — requiere revisión clínica")}</h2>
      <p>{response.blocked?tr('Pauta bloqueada por seguridad','Esquema bloqueado por segurança'):response.safety.alerts.length?tr('Revisar avisos','Rever avisos'):tr('Cálculo sin alertas','Cálculo sem alertas')}</p>
      {response.blocked&&required.filter(g=>g.equals===false&&values[g.field]!=='no').map(g=><p key={g.field} className="font-semibold">{negativeQuestion(g)} · {values[g.field]==='yes'?tr('Se ha indicado que sí. Requiere otra valoración.','Foi indicado que sim. Requer nova avaliação.'):tr('Falta documentar la respuesta.','Falta documentar a resposta.')}</p>)}
      {!response.blocked && <TranslationNotice translated={text.translated} />}
      {response.safety.alerts.map((a, i) => <p key={i} className={`rounded-xl border p-3 ${a.severity === 'STOP' ? 'border-danger bg-surface text-danger' : 'border-warn bg-warn-bg text-warn'}`}><strong>{a.severity === 'STOP' ? '⛔ ' : '⚠ '}{a.severity==='STOP'?tr('Bloqueo','Bloqueio'):tr('Aviso','Aviso')} · </strong>{text.text(a.message).replace(/\bHSV\b/g,pt || i18n.resolvedLanguage==='es'?'VHS':'HSV')} {text.text(a.action)}</p>)}
      {!byWeight && !response.blocked && response.result && <ResultSummary result={response.result} regimen={regimen} />}
      {byWeight && !response.blocked && response.result && (response.safety.alerts.some(a=>a.code!=='PRODUCT_CONCENTRATION_REQUIRED' || a.severity==='STOP') || external
        ? <p>{tr('Revisar avisos y presentación. Simulación por peso no disponible.','Rever avisos e apresentação. Simulação por peso indisponível.')}</p>
        : <WeightSimulation kg={parsePatientWeight(read("actual_weight_kg"))!} concentration={concentrationValue??undefined} pt={pt}/>)}
      {!byWeight && !response.blocked && response.result && response.export_report && calculation && <details className="border-t border-border pt-3">
        <summary className="min-h-11 cursor-pointer font-bold">{ui("Exportar o imprimir")}</summary>
        <ReviewedIndividualExport key={JSON.stringify([calculation.revision, i18n.language, displayCountry])} report={response.export_report} calculation={calculation.body} result={response.result} />
      </details>}
    </section>}
  </div>;
}

function SheetScope({ id }: { id: string }) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage?.split('-')[0] ?? 'en';
  const copy = reviewLabels[language as keyof typeof reviewLabels] ?? reviewLabels.en;
  return pediatricCatalog.reference_decisions.map(review => {
    if (review.source_revision === pediatricCatalog.source_revision) return null;
    const changed = review.changed_after_review.includes(id);
    return <p key={review.id} data-testid="pediatric-sheet-scope" className="text-sm">
      <bdi>{id}</bdi> · <bdi>{review.id} / {review.commit.slice(0, 8)}</bdi>{' '}
      {changed && <strong>{copy.sheet} {copy.different} </strong>}
      {copy.engine}
    </p>;
  });
}

function ReviewScope() {
  const ui = useClinicalUi();
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage?.split('-')[0] ?? 'en';
  const copy = reviewLabels[language as keyof typeof reviewLabels] ?? reviewLabels.en;
  return <div className="text-sm text-muted" data-testid="pediatric-reference-scope">
    <p>{pediatricCatalog.inventory.regimens} {ui("regímenes ·")} {pediatricCatalog.inventory.drug_groups} {ui("fármacos o combinaciones ·")} {pediatricCatalog.inventory.diagnoses} {copy.diagnoses}</p>
    {pediatricCatalog.reference_decisions.map(review => <p key={review.id}>
      <bdi>{review.id}</bdi> · {copy.scope.replace('{count}', String(review.count)).replace('{version}', review.commit.slice(0, 8))}
      {review.source_revision !== pediatricCatalog.source_revision && <> {copy.different}</>}
    </p>)}
    <p className="font-semibold">{copy.warning}</p>
  </div>;
}

export default function PediatricOutpatient({ drugId, embedded = false, initialPatient }: { drugId?: string; embedded?: boolean; initialPatient?: Record<string, string> } = {}) {
  useDisplayCountry();
  const ui = useClinicalUi();
  const [params, setParams] = useScopedSearchParams(embedded, drugId ? { drug: drugId } : {});
  const planText=useRegimenText();
  const selected = findRegimen(params.get('regimen') || '');
  const requestedDrug = params.get('drug');
  const drug = selected && requestedDrug !== '' ? selected.drug_id
    : pediatricCatalog.drugs.find((entry) => entry.id === requestedDrug)?.id || '';
  const setDrugParam = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('drug', id);
    next.delete('regimen');
    setParams(next);
  };
  const pick = (id: string, drugId: string) => {
    const next = new URLSearchParams(params);
    next.set('drug', drugId);
    next.set('regimen', id);
    setParams(next);
  };
  const back = () => {
    const next = new URLSearchParams(params);
    next.delete('regimen');
    setParams(next);
  };
  const planAvailable = import.meta.env.DEV && !embedded && !selected;
  const planOpen = planAvailable && params.get('plan') === 'otitis';
  const togglePlan = () => {
    const next = new URLSearchParams(params);
    if (planOpen) next.delete('plan');
    else next.set('plan', 'otitis');
    setParams(next);
  };
  return <div className="space-y-4">
    <header>{embedded ? <h2 className="text-xl font-bold">{ui("Pediatría ambulatoria")}</h2> : <h1 className="text-2xl font-bold">{ui("Pediatría ambulatoria")}</h1>}
      <ReviewScope />
    </header>
    {planAvailable && <button type="button" className="btn-primary" onClick={togglePlan}>{planOpen ? ui('Volver al catálogo') : ui('Plan pediátrico por patología · simulación')}</button>}
    {planOpen && <p><Link className="btn-ghost" to="/treatment-plans">{ui('Planes por patología · urgencias del adulto')}</Link></p>}
    {planOpen ? <FamilyPlan Summary={ResultSummary} Details={Details} translate={planText} /> : selected ? <p><button type="button" className="btn-ghost min-h-11" onClick={back}>{ui("Cambiar fármaco o pauta")}</button></p>
      : <RegimenPicker drug={drug} onPick={pick} onDrug={setDrugParam} />}
    {selected && <RegimenForm key={selected.id} regimen={selected} initialValues={initialPatient} />}
  </div>;
}

export function WeightSimulation({kg,concentration,pt}:{kg:number;concentration?:number;pt:boolean}) {
  useDisplayCountry();
  const { i18n: { language } } = useTranslation();
  // Guía-ABE, gingivoestomatitis herpética. Never reuse the age-band result or export.
  if (!Number.isFinite(kg) || kg <= 0) return null;
  const mg = Math.min(60 * kg / 4, 200);
  const fmt = (n:number)=>displayNumber(n,language,6);
  return <aside className="space-y-2 rounded-xl border border-warn p-4">
    <h3 className="font-bold">{pt?'Simulação por peso · não administrar':'Simulación por peso · no administrar'}</h3>
    <p>{pt?'Gengivoestomatite herpética':'Gingivoestomatitis herpética'} · {fmt(kg)} kg · 60 mg/kg/{pt?'dia':'día'} ÷ 4 · {pt?'máximo por toma':'máximo por toma'} 200 mg</p>
    <strong>{fmt(mg)} mg {pt?'por toma oral, de 6 em 6 horas durante 7 dias':'por toma oral, cada 6 horas durante 7 días'}</strong>
    <p>{pt?'4 tomas por dia · 28 tomas':'4 tomas al día · 28 tomas'}</p>
    {concentration && <p>{fmt(mg/concentration)} mL {pt?'por toma a':'por toma a'} {fmt(concentration)} mg/mL · {pt?'volume teórico':'volumen teórico'}</p>}
    <p>{pt?'Exemplo relativo ao início':'Ejemplo desde el inicio'} · 0 h → 6 h → 12 h → 18 h → 24 h ↻</p>
  </aside>;
}
