import {clinicalNumber,type NumericEntry} from '../lib/clinicalNumber';
import { parsePatientWeight } from '../lib/patientWeight';
import { carePathway, pathwaySelectionError, sequentialPair } from './conditionPlans';
import { displayedRegimen, calculationBody, calculatePediatric, findRegimen, numericPayload, pediatricCatalog,
  type Calculation, type Fields, type Gate, type Regimen } from './catalog';

export const curatedPlanGroups = [
  { key: 'middle', label: 'Otitis media aguda', ids: [
    'amoxicillin-aom', 'clarithromycin-aom-penicillin-allergy', 'phenazone-lidocaine-aom-pain',
  ] },
  { key: 'external', label: 'Otitis externa', ids: [
    'ciprofloxacin-aoe-ge1y-intact-tm', 'ciprofloxacin-dexamethasone-aoe-ge1y',
  ] },
  { key: 'pain', label: 'Dolor o fiebre', ids: ['paracetamol-pain-fever-home', 'ibuprofen-pain-fever-home'] },
  { key: 'urticaria', label: 'Urticaria sin anafilaxia', ids: ['cetirizine-urticaria-6to11mo', 'cetirizine-urticaria-ge1y'] },
  { key: 'gas', label: 'Faringitis estreptocócica', ids: [
    'phenoxymethylpenicillin-gas-sore-throat', 'amoxicillin-gas-sore-throat-adherence',
    'cefalexin-gas-sore-throat-nonimmediate-penicillin-allergy', 'azithromycin-gas-sore-throat-immediate-beta-lactam-allergy',
  ] },
  { key: 'cap', label: 'Neumonía adquirida en la comunidad, ambulatoria', ids: [
    'amoxicillin-cap-outpatient', 'clarithromycin-cap-penicillin-allergy',
  ] },
  { key: 'cystitis', label: 'Cistitis', ids: [
    'cefalexin-cystitis', 'nitrofurantoin-cystitis-nice-3d', 'nitrofurantoin-cystitis-smpc-7d', 'trimethoprim-cystitis-low-resistance',
  ] },
  { key: 'cellulitis', label: 'Celulitis ambulatoria', ids: ['cefalexin-cellulitis'] },
  { key: 'impetigo', label: 'Impétigo', ids: ['mupirocin-localized-impetigo', 'cefalexin-impetigo-extensive'] },
  { key: 'croup', label: 'Crup leve o moderado', ids: ['dexamethasone-croup-mild-moderate'] },
  { key: 'influenza', label: 'Gripe', ids: ['oseltamivir-influenza-lt1y', 'oseltamivir-influenza-ge1y'] },
] as const;

// Every existing regimen can use the shared review. A catalogue entry is not a
// claim of a complete multi-drug pathway or permission to combine alternatives.
const curatedIds = new Set<string>(curatedPlanGroups.flatMap(group => [...group.ids]));
export const planGroups: readonly { key: string; label: string; ids: readonly string[] }[] = [
  ...curatedPlanGroups,
  ...pediatricCatalog.regimens.filter(regimen => !curatedIds.has(regimen.id)).map(regimen => ({
    key: `catalog:${regimen.id}`, label: regimen.diagnosis, ids: [regimen.id],
  })),
];

export const analgesia = curatedPlanGroups[2];
const isAnalgesic = (id: string) => analgesia.ids.some(candidate => candidate === id);
export const hasBothAntipyretics = (ids: readonly string[]) => analgesia.ids.every(id => ids.includes(id));
const urticariaRegimens: readonly string[] = curatedPlanGroups[3].ids;
const nonsteroidalPainRegimen = 'ibuprofen-pain-fever-home';
export const historyFields = ['allergies', 'active_medications'] as const;
export type HistoryField = typeof historyFields[number];
export type Answers = Record<string, string>;
export type NumericReader=(field:string,raw:string,unit:string)=>NumericEntry;
export const familyNumericUnits:Record<string,string>={age_months:'months',actual_weight_kg:'kg',ideal_weight_kg:'kg',adjusted_weight_kg:'kg',egfr_mL_min:'mL/min',selected_dose_per_kg:'mg/kg',selected_duration_days:'days',selected_volume_ml:'mL',concentration:'mg/mL'};
const readNumber=(values:Answers,field:string,reader?:NumericReader)=>reader?.(field,values[field]??'',familyNumericUnits[field]??'')??values[field]??'';
export type Line = { numeric?:NumericReader; regimen: Regimen; values: Answers; indicated: boolean };
type GatedFact = Gate & { equals: boolean; required: boolean };
export type RequestLine = { regimen: Regimen; body: Fields; productVerified: boolean; readyForReview: boolean; stage?: string };
export type PlanResult = RequestLine & ({ response: Calculation; error?: never } | { response?: never; error: string });

const organFacts: GatedFact[] = [
  { field: 'known_renal_impairment', equals: true, required: false },
  { field: 'known_hepatic_impairment', equals: true, required: false },
];
const outpatientEligibilityFields = new Set([
  'home_analgesia_antipyresis_appropriate', 'cap_outpatient_criteria_met',
  'cellulitis_outpatient_criteria_met', 'croup_discharge_criteria_met',
]);

function proposedCriterion(field: string, rules: GatedFact[]) {
  if (outpatientEligibilityFields.has(field) && rules.every(rule => rule.required && rule.equals)) return 'yes';
  if (rules.every(rule => !rule.required && rule.equals)) return 'no';
  return undefined;
}

export const groupedCriterion = (field: string, rules: GatedFact[]) => proposedCriterion(field, rules) !== undefined;

function gatedFacts(gates: Gate[] | undefined, required: boolean): GatedFact[] {
  return (gates ?? []).map(gate => ({ ...gate, equals: gate.equals ?? true, required }));
}

export function factsFor(regimen: Regimen): GatedFact[] {
  return [
    ...gatedFacts(regimen.required_patient_flags, true), ...gatedFacts(regimen.excluded_patient_flags, false),
    ...gatedFacts(pediatricCatalog.condition_rules.filter(gate =>
      (!gate.drug || gate.drug === regimen.drug) && (!gate.categories || gate.categories.includes(String(regimen.category)))), false),
    ...organFacts,
  ];
}

export function sharedFacts(lines: Line[]) {
  const facts = new Map<string, GatedFact[]>();
  for (const { regimen } of lines) for (const fact of factsFor(regimen)) {
    const sameField = facts.get(fact.field) ?? [];
    if (!sameField.some(old => old.equals === fact.equals && old.required === fact.required)) sameField.push(fact);
    facts.set(fact.field, sameField);
  }
  return facts;
}

export function numericGates(regimen: Regimen) {
  return [...(regimen.minimum_patient_values ?? []), ...(regimen.maximum_patient_values ?? [])]
    .filter(gate => !['age_months', 'actual_weight_kg', 'ideal_weight_kg'].includes(gate.field));
}

export function durationRange(regimen: Regimen): unknown[] | undefined {
  if (Array.isArray(regimen.duration_days)) return regimen.duration_days;
  const bands = Array.isArray(regimen.bands) ? regimen.bands as Fields[] : [];
  return bands.map(band => band.duration_days).find(Array.isArray);
}

export function concentrationsFor(regimen: Regimen) {
  const values = Array.isArray(regimen.verified_concentrations) ? regimen.verified_concentrations : [];
  return values.flatMap(value => value && typeof value === 'object' && !Array.isArray(value) &&
    typeof value.mg_per_ml === 'number' && typeof value.label === 'string'
    ? [{ concentration: value.mg_per_ml, label: value.label }] : []);
}

// Owner preferences for this development simulation. These are not catalogue entries.
const requestedConcentrations: Record<string, { concentration: number; label: string }> = {
  amoxicillin: { concentration: 100, label: '500 mg/5 mL' },
  paracetamol: { concentration: 40, label: '200 mg/5 mL' },
};

export function preferredExternalConcentration(regimen: Regimen) {
  const preference = requestedConcentrations[regimen.drug_id];
  if (regimen.liquid_capable !== true || !preference ||
      concentrationsFor(regimen).some(item => item.concentration === preference.concentration)) return undefined;
  return preference;
}

export const isExternalProduct = (selection: string | undefined) =>
  selection === 'external' || selection === 'preferred-external';

export function externalProductConcentration(values: Answers, reader?:NumericReader) {
  if (!isExternalProduct(values.product_selection)) return undefined;
  const concentration = clinicalNumber(readNumber(values,'concentration',reader),{unit:'mg/mL'});
  return concentration !== null && concentration > 0 ? concentration : undefined;
}

export function proposedPresentation(regimen: Regimen): Answers {
  if (regimen.liquid_capable !== true) return { product_selection: 'topical' };
  const concentrations = concentrationsFor(regimen);
  const external = preferredExternalConcentration(regimen);
  if (external) return { product_selection: 'preferred-external', concentration: String(external.concentration) };
  const preferred = requestedConcentrations[regimen.drug_id]?.concentration;
  const registered = concentrations.find(item => item.concentration === preferred)?.concentration ??
    (concentrations.length ? Math.max(...concentrations.map(item => item.concentration)) : '');
  return { product_selection: String(registered), concentration: String(registered) };
}

function renalMode(regimen: Regimen) {
  return typeof regimen.renal_adjustment === 'object' && regimen.renal_adjustment && !Array.isArray(regimen.renal_adjustment)
    ? regimen.renal_adjustment.mode : undefined;
}

export function requiresEgfr(regimen: Regimen, values: Answers) {
  return values.known_renal_impairment === 'yes' && renalMode(regimen) === 'standard_if_egfr_at_least';
}

export function patientNumberFields(regimen: Regimen, values: Answers) {
  return [...new Set([
    ...numericGates(regimen).map(gate => gate.field), ...(requiresEgfr(regimen, values) ? ['egfr_mL_min'] : []),
  ])];
}

export function parsePlanAge(input:NumericEntry = '') {
  const age = clinicalNumber(input,{unit:'months',minimum:'0',maximum:'216',exclusiveMaximum:true});
  return age !== null && age >= 0 && age < 216 ? age : null;
}

export function ageRestriction(regimen: Regimen, age: number | null) {
  if (age === null) return 'Introduce la edad en meses para comprobar esta banda.';
  if (regimen.id === 'ciprofloxacin-aoe-ge1y-intact-tm' && age === 12)
    return 'A los 12 meses esta opción queda fuera del plan: la indicación dice «>1 año» y la posología incluye un año. Revisar la ficha del producto.';
  if ((typeof regimen.min_age_months_exclusive === 'number' && age <= regimen.min_age_months_exclusive) ||
      (typeof regimen.min_age_months === 'number' && age < regimen.min_age_months) ||
      (typeof regimen.max_age_months === 'number' && age > regimen.max_age_months))
    return 'La edad indicada queda fuera de la banda de esta pauta.';
  return '';
}

export function combinationRestriction(regimenIds: readonly string[]) {
  return regimenIds.includes(nonsteroidalPainRegimen) && urticariaRegimens.some(id => regimenIds.includes(id))
    ? 'La ficha de urticaria incluye una precaución sobre AINE. Revisa esta combinación en el catálogo individual.' : '';
}

export function defaultAntipyretics(group: string, age: number | null) {
  const care = carePathway(group);
  const selection = care ? { ids: care.slots.flatMap(slot => [...slot.ids]) } : planGroups.find(item => item.key === group);
  if (!selection) return [];
  return analgesia.ids.filter(id => {
    const regimen = findRegimen(id);
    return regimen && !ageRestriction(regimen, age) && !combinationRestriction([id, ...selection.ids]);
  });
}

const unknownTerms = /^(?:no|none|unknown|n\/?a|nil|nenhum[ao]s?|nenhum|ningun[ao]s?(?: conocid[ao]s?)?|não|nao|desconocid[ao]s?|desconhecid[ao]s?|sin datos|no documentad[ao]|não documentado|not known|not reviewed|no consta|no se sabe|no known allergies|no current medications)$/i;

export function checkedHistory(values: Answers, field: HistoryField): string[] | undefined {
  if (values[`${field}_status`] === 'none') return [];
  if (values[`${field}_status`] !== 'list') return undefined;
  const entries = (values[field] ?? '').split(',').map(s => s.trim()).filter(Boolean);
  return entries.length && entries.every(entry => /[\p{L}]/u.test(entry) && !unknownTerms.test(entry.replace(/[.!?]+$/, '')))
    ? entries : undefined;
}

function duplicateRegimens(regimens: Regimen[]) {
  const groups = regimens.map(regimen => pediatricCatalog.drugs.find(drug => drug.id === regimen.drug_id));
  return new Set(regimens.map(regimen => regimen.drug_id)).size !== regimens.length ||
    groups.some((group, i) => group?.components.some(component =>
      groups.slice(i + 1).some(other => other?.components.includes(component))));
}

export function planLines(group: string, primaryId: string, painIds: readonly string[], local: Record<string, Line['values']>) {
  const primaryGroup = planGroups.find(item => item.key === group);
  if (!primaryGroup || painIds.some(id => !isAnalgesic(id)) ||
      (group !== analgesia.key && !primaryGroup.ids.some(id => id === primaryId))) return [];
  const ids = group === analgesia.key ? painIds : [primaryId, ...painIds];
  return ids.flatMap(id => {
    const regimen = findRegimen(id);
    if (!regimen) return [];
    const values = { ...proposedPresentation(regimen), ...local[id] };
    return [{ regimen, values, indicated: false }];
  });
}

export function proposedContext(lines: Line[], values: Answers): Answers {
  const proposed = { ...values };
  for (const field of historyFields) proposed[`${field}_status`] ??= 'none';
  for (const [field, rules] of sharedFacts(lines)) {
    const answer = proposedCriterion(field, rules);
    if (answer) proposed[field] ??= answer;
  }
  return proposed;
}

export function contextNeedsAttention(lines: Line[], proposed: Answers) {
  return !historyFields.every(field => checkedHistory(proposed, field) !== undefined) ||
    [...sharedFacts(lines).keys()].some(field => proposed[field] !== 'yes' && proposed[field] !== 'no');
}

export function confirmedBatch(lines: Line[], values: Answers, confirmed: boolean, text: (s: string) => string,
  externalReviewed = false, pathwayKey?: string, reader?:NumericReader): RequestLine[] {
  if (!confirmed) throw new Error(text('Confirma los criterios, antecedentes e indicaciones antes de calcular.'));
  const proposed = proposedContext(lines, values);
  if (contextNeedsAttention(lines, proposed))
    throw new Error(text('Aclara los antecedentes y criterios pendientes antes de calcular.'));
  return snapshotPlan(lines.map(line => ({
    ...line, indicated: true, values: {
      ...line.values, product_verified: line.regimen.liquid_capable === true ? (line.values.concentration ? 'yes' : '') :
        line.values.product_selection === 'topical' ? 'yes' : '',
      external_verified: externalReviewed && externalProductConcentration(line.values,line.numeric) !== undefined ? 'yes' : '',
    },
  })), { ...proposed, weight_reviewed: 'yes' }, text, pathwayKey,reader);
}

export function snapshotPlan(lines: Line[], values: Answers, text: (s: string) => string, pathwayKey?: string, reader?:NumericReader): RequestLine[] {
  const ids = lines.map(line => line.regimen.id);
  if (pathwayKey) {
    const error = pathwaySelectionError(pathwayKey, ids);
    if (error) throw new Error(text(error));
  } else if (!ids.length || duplicateRegimens(lines.map(line => line.regimen)))
    throw new Error(text('Elige al menos una pauta compatible, sin principios activos duplicados.'));
  const painCount = ids.filter(isAnalgesic).length;
  if (!pathwayKey && (ids.length - painCount > 1 ||
      ids.some(id => !planGroups.some(group => group.ids.some(candidate => candidate === id))))
    )
    throw new Error(text('Elige una sola pauta principal. Puedes cotejar las alternativas analgésicas por separado.'));
  const restriction = combinationRestriction(ids);
  if (restriction) throw new Error(text(restriction));
  const age = parsePlanAge(readNumber(values,'age_months',reader));
  const weight = parsePatientWeight(readNumber(values,'actual_weight_kg',reader));
  if (age === null || weight === null) throw new Error(text('Comprueba la edad en meses y el peso real (1–180 kg).'));
  const allergies = checkedHistory(values, 'allergies');
  const medications = checkedHistory(values, 'active_medications');
  if (!allergies || !medications) throw new Error(text('Documenta alergias y medicación actual por separado.'));
  return lines.map(({ regimen, values: local, indicated, numeric }) => {
    const restriction = ageRestriction(regimen, age);
    if (restriction) throw new Error(text(restriction));
    if (!indicated) throw new Error(text('Confirma expresamente la indicación de cada pauta elegida.'));
    const patient: Fields = {
      age_months:numericPayload(readNumber(values,'age_months',reader),text('Edad en meses'),true,'months'), actual_weight_kg:numericPayload(readNumber(values,'actual_weight_kg',reader),text('Peso real'),false,'kg',true),allergies,
      active_medications: [...medications, ...new Set(lines.filter(other => other.regimen.id !== regimen.id &&
        !sequentialPair(pathwayKey, regimen.id, other.regimen.id)).map(other => other.regimen.drug))],
    };
    if (regimen.weight_basis === 'ideal') {
      const ideal = parsePatientWeight(readNumber(values,'ideal_weight_kg',reader));
      if (ideal === null) throw new Error(text('Introduce el peso ideal explícito (1–180 kg) para la pauta que lo requiere.'));
      if (ideal !== weight && values.weight_reviewed !== 'yes')
        throw new Error(text('Coteja el peso real y el ideal antes de calcular.'));
      patient.ideal_weight_kg = numericPayload(readNumber(values,'ideal_weight_kg',reader),text('Peso ideal'),false,'kg',true);
    }
    const facts = factsFor(regimen);
    for (const fact of facts) {
      if (values[fact.field] === 'yes' || values[fact.field] === 'no') patient[fact.field] = values[fact.field] === 'yes';
    }
    for (const field of patientNumberFields(regimen, values)) {
      if (values[field]?.trim()) patient[field] = numericPayload(readNumber(values,field,reader),
        text(field === 'egfr_mL_min' ? 'Filtrado renal (mL/min)' : field.replaceAll('_', ' ')), true,familyNumericUnits[field]??'');
    }
    if (values.known_hepatic_impairment === 'yes' && values.hepatic_severity) patient.hepatic_severity = values.hepatic_severity;
    const list = concentrationsFor(regimen);
    const external = isExternalProduct(local.product_selection) ||
      !list.some(preset => String(preset.concentration) === local.concentration);
    const verified = local.product_verified === 'yes' && (!external || local.external_verified === 'yes');
    const body = calculationBody(regimen, patient, {
      ...local, concentration: regimen.liquid_capable === true && verified ? local.concentration ?? '' : '',
    }, {
      dose: text('Dosis elegida'), duration: text('Duración elegida'), volume: text('Volumen elegido'),
      concentration: text('Concentración'), confirmProduct: text('Confirma la presentación exacta antes de calcular mL'),
    }, Object.fromEntries(['selected_dose_per_kg','selected_duration_days','selected_volume_ml','concentration'].map(field=>[field,readNumber(local,field,numeric)])));
    const productVerified = regimen.liquid_capable === true ? Boolean(body.product) : local.product_verified === 'yes';
    const stage = pathwayKey ? carePathway(pathwayKey)?.slots.find(slot => slot.ids.includes(regimen.id))?.stage ?? undefined : undefined;
    return { regimen: displayedRegimen(regimen, local.mrsa_profile), body, productVerified, stage, readyForReview: productVerified &&
      facts.every(fact => patient[fact.field] === (fact.required ? fact.equals : !fact.equals)) };
  });
}

export function verifiedPresentation(row: RequestLine) {
  const product = row.body.product;
  if (!product || typeof product !== 'object' || Array.isArray(product)) return undefined;
  const raw=product.concentration_mg_per_ml;
  const concentration=typeof raw==='number'&&Number.isFinite(raw)?raw:raw&&typeof raw==='object'&&!Array.isArray(raw)?clinicalNumber(raw as unknown as NumericEntry,{unit:'mg/mL',minimum:'0',exclusiveMinimum:true}):null;
  if(concentration===null||concentration<=0)return undefined;
  const label = product.external_concentration_verified === true ? undefined
    : concentrationsFor(row.regimen).find(preset => preset.concentration === concentration)?.label;
  return { concentration, label };
}

const responseStates = new Set(['BLOCKED', 'REVIEW_REQUIRED', 'OK_WITH_CAUTIONS', 'OK']);
const alertSeverities = new Set(['STOP', 'ALERT', 'CAUTION', 'INFO']);

export function completeResult(result: Fields | undefined, regimen: Regimen) {
  if (result?.regimen_id !== regimen.id || result.status !== 'calculated') return false;
  if (regimen.dose_model === 'topical') return typeof result.instructions === 'string' && result.instructions.trim() !== '';
  const positive = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0;
  const matchedBand = (band: unknown) => !!band && typeof band === 'object' && !Array.isArray(band) &&
    Array.isArray(regimen.bands) && regimen.bands.some(candidate => candidate && typeof candidate === 'object' &&
      !Array.isArray(candidate) && Object.keys(candidate).length === Object.keys(band).length &&
      Object.entries(candidate).every(([key, value]) => JSON.stringify(value) === JSON.stringify((band as Fields)[key])));
  if (regimen.dose_model === 'device') return matchedBand(result.device);
  if (regimen.dose_model === 'sachet_schedule') return matchedBand(result.matched_band) &&
    (positive(result.sachets_per_day) || (Array.isArray(result.sachet_schedule) && result.sachet_schedule.length > 0));
  if (regimen.dose_model === 'fixed_volume_band') {
    const volume = result.volume_per_dose;
    return matchedBand(result.matched_band) && !!volume && typeof volume === 'object' && !Array.isArray(volume) && positive(volume.exact_ml);
  }
  if (regimen.dose_model === 'volume_ml_per_kg_course') return positive(result.total_rehydration_ml) &&
    positive(result.administration_hours) && positive(result.target_ml_per_hour);
  if (regimen.dose_model === 'fixed_schedule' || regimen.dose_model === 'schedule_by_day') return Array.isArray(result.schedule) && result.schedule.length > 0 && result.schedule.every(phase => phase &&
      typeof phase === 'object' && !Array.isArray(phase) && positive(phase.dose_mg) && positive(phase.total_phase_doses));
  return ['mg_per_kg_per_dose', 'fixed_dose', 'fixed_age_band', 'fixed_weight_band'].includes(String(regimen.dose_model)) && positive(result.dose_mg);
}

async function timedCalculation(line: RequestLine, signal: AbortSignal, timeoutMs: number) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    const terminated = new Promise<never>((_, reject) => {
      onAbort = () => reject(new Error('Cálculo cancelado.'));
      controller.signal.addEventListener('abort', onAbort, { once: true });
      if (controller.signal.aborted) onAbort();
      timer = setTimeout(() => {
        reject(new Error('La solicitud superó el tiempo de espera.'));
        abort();
      }, timeoutMs);
    });
    return await Promise.race([terminated, calculatePediatric(line.body, controller.signal)]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    if (onAbort) controller.signal.removeEventListener('abort', onAbort);
  }
}

export async function calculatePlan(lines: RequestLine[], signal: AbortSignal, timeoutMs = 15000): Promise<PlanResult[]> {
  return Promise.all(lines.map(async line => {
    try {
      const response = await timedCalculation(line, signal, timeoutMs);
      if (!response || typeof response.blocked !== 'boolean' ||
          !responseStates.has(response.safety?.prescription_status) || !Array.isArray(response.safety?.alerts) ||
          !response.safety.alerts.every(alert => alert && alertSeverities.has(alert.severity) &&
            typeof alert.message === 'string' && typeof alert.action === 'string') ||
          (!response.blocked && !completeResult(response.result, line.regimen)))
        throw new Error('Respuesta del cálculo incompleta o de otra pauta.');
      return { ...line, response };
    } catch (error) {
      return { ...line, error: error instanceof Error ? error.message : 'Error de cálculo.' };
    }
  }));
}

export function rowCalculated(row: PlanResult) {
  return row.response?.blocked === false && row.response.safety.prescription_status !== 'BLOCKED' &&
    !row.response.safety.alerts.some(alert => alert.severity === 'STOP');
}

export function planReviewable(rows: PlanResult[]) {
  return rows.length > 0 && rows.every(row => {
    if (!rowCalculated(row) || !row.readyForReview) return false;
    if (row.regimen.stepdown_total_includes_iv === true) return false;
    if (row.regimen.route !== 'PO' || row.regimen.liquid_capable !== true) return true;
    const volume = row.response?.result?.volume_per_dose;
    const presentation = verifiedPresentation(row);
    const checkedVolume = (value: unknown) => !!presentation && !!value && typeof value === 'object' &&
      !Array.isArray(value) && (value as Fields).concentration_mg_per_ml === presentation.concentration &&
      typeof (value as Fields).exact_ml === 'number' && Number.isFinite((value as Fields).exact_ml) && (value as {exact_ml:number}).exact_ml > 0;
    if (Array.isArray(row.response?.result?.schedule)) return row.response.result.schedule.length > 0 &&
      row.response.result.schedule.every(phase => phase && typeof phase === 'object' && !Array.isArray(phase) && checkedVolume(phase.volume_per_dose));
    return checkedVolume(volume);
  });
}

export function sameCalculations(first: PlanResult[], second: PlanResult[]) {
  const signature = (rows: PlanResult[]) => JSON.stringify(rows.map(row => ({
    id: row.regimen.id, result: row.response?.result, safety: row.response?.safety,
  })));
  return planReviewable(second) && signature(first) === signature(second);
}
