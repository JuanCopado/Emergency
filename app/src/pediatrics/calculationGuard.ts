import type { Calculation, Fields, Regimen, Safety } from './catalog';

// Only result quantities are numerical. Product names, source labels, instructions and
// provenance remain verbatim, including strings that look like numbers.
const quantities = new Set([
  'age_months', 'actual_weight_kg', 'ideal_weight_kg', 'adjusted_weight_kg', 'egfr_mL_min',
  'selected_dose_per_kg', 'selected_duration_days', 'selected_volume_ml',
  'dose_mg', 'dose_mg_per_kg', 'dosing_weight_kg', 'exact_ml', 'rounded_0_1_ml',
  'estimated_total_course_ml', 'estimated_phase_ml', 'concentration_mg_per_ml', 'mg_per_ml',
  'total_doses', 'total_phase_doses', 'doses_per_day', 'sachets_per_day', 'total_rehydration_ml',
  'target_ml_per_hour', 'volume_per_administration_ml', 'administration_hours', 'dose_ml',
  'applications_per_day', 'repeat_after_days', 'exact_drops', 'rounded_whole_drops', 'mg_per_drop',
  'drops_per_ml', 'delivered_mg_at_rounded_drops', 'min_weight_kg_inclusive', 'max_weight_kg',
  'min_age_months', 'max_age_months', 'puffs', 'minimum_egfr', 'days', 'max_mg_per_dose',
  'puffs_per_dose', 'maximum_total_inhalations_24h', 'max_sachets_per_day', 'day', 'sachets',
  'sprays_per_nostril_per_dose', 'total_daily_micrograms',
]);

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const quantity = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const range = (value: unknown) => Array.isArray(value) && value.length === 2 && quantity(value[0]) && quantity(value[1]) && value[0] <= value[1];

function validField(key: string, value: unknown): boolean {
  if (key === 'dosing_weight_kg' || key === 'total_doses') return quantity(value) && value > 0;
  if (value === null) return true;
  if (quantities.has(key)) return quantity(value);
  if (key === 'rounding_error_percent') return typeof value === 'number' && Number.isFinite(value);
  if (key === 'duration_days') return quantity(value) || range(value);
  if (key === 'dose_ml_range' || key === 'doses_per_day_range') return range(value);
  if (key === 'drops_per_dose') {
    // A topical count or a conversion with a whole rounded count.
    return quantity(value) || (record(value) && quantity(value.exact_drops) &&
      value.rounded_whole_drops === Math.floor(value.exact_drops + 0.5));
  }
  if (key === 'volume_per_dose' || key === 'matched_band') return record(value);
  if (key === 'schedule' || key === 'sachet_schedule') return Array.isArray(value) && value.every(record);
  return true;
}

function quantitiesValid(value: unknown): boolean {
  if (typeof value === 'number') return quantity(value);
  if (Array.isArray(value)) return value.every(quantitiesValid);
  return !record(value) || Object.entries(value).every(([key, child]) => validField(key, child) &&
    (key === 'rounding_error_percent' || quantitiesValid(child)));
}

function validPediatricResult(value: unknown, expectedId: string): value is Fields {
  return record(value) && value.regimen_id === expectedId && value.status === 'calculated' && quantitiesValid(value);
}

export function completeResult(result: Fields | undefined, regimen: Regimen) {
  if (!validPediatricResult(result, regimen.id)) return false;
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

// The API deep-copies the computed result into its report. JSON object key order is immaterial.
function sameContent(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left)) return Array.isArray(right) && left.length === right.length &&
    left.every((item, index) => sameContent(item, right[index]));
  return record(left) && record(right) && Object.keys(left).length === Object.keys(right).length &&
    Object.entries(left).every(([key, value]) => Object.hasOwn(right, key) && sameContent(value, right[key]));
}

const responseStates = new Set(['BLOCKED', 'REVIEW_REQUIRED', 'OK_WITH_CAUTIONS', 'OK']);
const alertSeverities = new Set(['STOP', 'ALERT', 'CAUTION', 'INFO']);

export function validSafety(safety: Safety | undefined) {
  return !!safety && responseStates.has(safety.prescription_status) && Array.isArray(safety.alerts) &&
    safety.alerts.every(alert => alert && alertSeverities.has(alert.severity) &&
      typeof alert.message === 'string' && typeof alert.action === 'string');
}

export function checkedCalculation(value: Calculation, regimen: Regimen | undefined): Calculation {
  const invalid = 'Respuesta del cálculo incompleta o de otra pauta.';
  if (!value || typeof value.blocked !== 'boolean' || !validSafety(value.safety)) throw new Error(invalid);
  if (value.blocked || value.safety.prescription_status === 'BLOCKED' || value.safety.alerts.some(a => a.severity === 'STOP')) {
    return { blocked: true, safety: value.safety };
  }
  if (!regimen || !completeResult(value.result, regimen)) throw new Error(invalid);
  const report = value.export_report;
  if (report !== undefined && (!record(report) || !record(report.snapshot) ||
    !sameContent(value.result, report.snapshot.result) ||
    !quantitiesValid(report.snapshot.inputs) ||
    !Array.isArray(report.sections) || !report.sections.every(section =>
      Array.isArray(section) && section.length === 2 && typeof section[0] === 'string' &&
      Array.isArray(section[1]) && section[1].every((line: unknown) => typeof line === 'string')))) {
    throw new Error(invalid);
  }
  return value;
}
