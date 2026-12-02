import type { Drug } from '../data/schema';
import { amountFactor, concentrationAmountUnit, type Concentration } from './infusion';

/**
 * Clinical plausibility of an infusion input, separate from the mathematical result (D-01).
 *
 * Only limits documented in the drug catalog are used (`dosing.max.value`, `dosing.range.max`, `dosing.start.max`);
 * nothing is invented and nothing is extrapolated between drugs. A ratio against the highest documented reference
 * flags probable magnitude errors (decimal point, unit, concentration). The thresholds are parameters, pending the
 * owner's SÍ/NO decision (CLINICALLY_PENDING).
 */
export const PLAUSIBILITY_THRESHOLDS = {
  /** dose / highest documented reference >= this: probable magnitude error (warning). */
  highWarn: 10,
  /** dose / highest documented reference >= this: very probable magnitude error (strong alert). */
  highStrong: 100,
  /** dose / lowest documented reference <= this: probable decimal slip below the range. */
  lowWarn: 0.1,
  lowStrong: 0.01,
  /** custom concentration / nearest documented preparation >= this (or <= its inverse). */
  concentrationWarn: 10,
} as const;

export type ReferenceBasis = 'max' | 'range' | 'start';

export type DosePlausibility =
  | { kind: 'no-input' }
  | { kind: 'no-reference' }
  | { kind: 'within' }
  | { kind: 'above'; basis: ReferenceBasis; reference: number; ratio: number; level: 'warn' | 'strong' | 'over' }
  | { kind: 'below'; reference: number; ratio: number; level: 'warn' | 'strong' | 'under' };

/** Highest and lowest numeric dose limits documented for the drug, in `drug.doseUnit`. */
export function documentedReferences(drug: Drug): {
  upper: { value: number; basis: ReferenceBasis } | null;
  lower: number | null;
} {
  const d = drug.dosing;
  const candidates: Array<{ value: number | null | undefined; basis: ReferenceBasis }> = [
    { value: d.max?.value, basis: 'max' },
    { value: d.range?.max, basis: 'range' },
    { value: d.start?.max, basis: 'start' },
  ];
  let upper: { value: number; basis: ReferenceBasis } | null = null;
  for (const c of candidates) {
    const v = c.value;
    if (typeof v === 'number' && Number.isFinite(v) && v > 0 && (upper === null || v > upper.value)) upper = { value: v, basis: c.basis };
  }
  const lows = [d.range?.min, d.start?.min].filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
  return { upper, lower: lows.length ? Math.min(...lows) : null };
}

/** `doseRef`: delivered or requested dose expressed in `drug.doseUnit`, or null when there is no valid input. */
export function assessDose(drug: Drug, doseRef: number | null): DosePlausibility {
  if (doseRef === null || !Number.isFinite(doseRef) || doseRef <= 0) return { kind: 'no-input' };
  const { upper, lower } = documentedReferences(drug);
  if (!upper && lower === null) return { kind: 'no-reference' };
  const T = PLAUSIBILITY_THRESHOLDS;
  if (upper && doseRef > upper.value * (1 + 1e-9)) {
    const ratio = doseRef / upper.value;
    const level = ratio >= T.highStrong * (1 - 1e-9) ? 'strong' : ratio >= T.highWarn * (1 - 1e-9) ? 'warn' : 'over';
    // 'over' keeps the existing above-max/above-range warnings; a start-only reference is not a maximum.
    if (level !== 'over' || upper.basis !== 'start') return { kind: 'above', basis: upper.basis, reference: upper.value, ratio, level };
  }
  if (lower !== null && doseRef < lower * (1 - 1e-9)) {
    const ratio = doseRef / lower;
    const level = ratio <= T.lowStrong * (1 + 1e-9) ? 'strong' : ratio <= T.lowWarn * (1 + 1e-9) ? 'warn' : 'under';
    return { kind: 'below', reference: lower, ratio, level };
  }
  return { kind: 'within' };
}

export type ConcentrationPlausibility =
  | { kind: 'not-custom' }
  | { kind: 'consistent' }
  | { kind: 'differs'; ratio: number; nearest: Concentration };

/** Compares a custom concentration with the drug's documented preparations (same amount unit family only). */
export function assessConcentration(drug: Drug, custom: Concentration | null): ConcentrationPlausibility {
  if (!custom) return { kind: 'not-custom' };
  const customUnit = concentrationAmountUnit(custom.unit);
  const rows: Array<{ conc: Concentration; ratio: number }> = [];
  for (const p of drug.preparations) {
    const pu = concentrationAmountUnit(p.concentration.unit);
    if ((pu === 'units') !== (customUnit === 'units')) continue;
    const factor = amountFactor(pu, customUnit);
    const ref = p.concentration.value * factor;
    if (ref > 0) rows.push({ conc: p.concentration, ratio: custom.value / ref });
  }
  if (!rows.length) return { kind: 'not-custom' };
  // The nearest documented preparation on a log scale decides.
  rows.sort((a, b) => Math.abs(Math.log(a.ratio)) - Math.abs(Math.log(b.ratio)));
  const nearest = rows[0]!;
  const T = PLAUSIBILITY_THRESHOLDS.concentrationWarn;
  if (nearest.ratio >= T * (1 - 1e-9) || nearest.ratio <= (1 / T) * (1 + 1e-9)) return { kind: 'differs', ratio: nearest.ratio, nearest: nearest.conc };
  return { kind: 'consistent' };
}

/* ---------- DEC-01 (approved 2026-12-01): extra checks that reuse only documented, drug-specific references ---------- */

/** Titration table: both ends are checked against the same documented references (the table itself is not a limit). */
export function assessTitrationRange(drug: Drug, from: number | null, to: number | null): { from: DosePlausibility; to: DosePlausibility } {
  return { from: assessDose(drug, from), to: assessDose(drug, to) };
}

export type BolusPlausibility =
  | { kind: 'no-input' }
  | { kind: 'no-reference' }
  | { kind: 'unit-mismatch'; documentedUnit: string }
  | { kind: 'within' }
  | { kind: 'above' | 'below'; level: 'plain' | 'warn' | 'strong'; reference: number; ratio: number };

/**
 * Loading-dose check against the loading range documented for THAT drug only. Infusion limits are never used for a
 * bolus (and a bolus is never compared with an infusion rate); a different unit is reported, not converted.
 */
export function assessBolus(drug: Drug, dose: number | null, unit: string): BolusPlausibility {
  if (dose === null || !Number.isFinite(dose) || dose <= 0) return { kind: 'no-input' };
  const loading = drug.dosing.loading;
  if (!loading) return { kind: 'no-reference' };
  if (loading.unit !== unit) return { kind: 'unit-mismatch', documentedUnit: loading.unit };
  const T = PLAUSIBILITY_THRESHOLDS;
  if (dose > loading.doseMax * (1 + 1e-9)) {
    const ratio = dose / loading.doseMax;
    return { kind: 'above', level: ratio >= T.highStrong * (1 - 1e-9) ? 'strong' : ratio >= T.highWarn * (1 - 1e-9) ? 'warn' : 'plain', reference: loading.doseMax, ratio };
  }
  if (dose < loading.doseMin * (1 - 1e-9)) {
    const ratio = dose / loading.doseMin;
    return { kind: 'below', level: ratio <= T.lowStrong * (1 + 1e-9) ? 'strong' : ratio <= T.lowWarn * (1 + 1e-9) ? 'warn' : 'plain', reference: loading.doseMin, ratio };
  }
  return { kind: 'within' };
}

export type UnitFamilyCheck = { kind: 'ok' } | { kind: 'fallback'; selected: string; effective: string } | { kind: 'concentration-family'; concentrationUnit: string; doseUnit: string };

/** Mass versus enzyme/hormone "units" families are never interchangeable and are never converted silently. */
export function assessUnitFamily(drug: Drug, selected: string, effective: string, concentration: Concentration | null): UnitFamilyCheck {
  if (concentration) {
    const family = (unit: string) => (unit.startsWith('units') ? 'units' : 'mass');
    if (family(concentration.unit) !== family(drug.doseUnit)) return { kind: 'concentration-family', concentrationUnit: concentration.unit, doseUnit: drug.doseUnit };
  }
  return selected !== effective ? { kind: 'fallback', selected, effective } : { kind: 'ok' };
}
