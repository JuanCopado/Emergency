import {clinicalNumber,numericText,type NumericEntry} from '../lib/clinicalNumber';
/**
 * Issue #209 · K value check (adult `potassium-emergencies`, pediatric `pediatric-electrolyte-emergencies`).
 * Owner order 07/12/2026 16:19 UTC: K 1.2 mmol/L must show the hypokalaemia alert and the complete pathway at once,
 * without a laboratory interval, weight or other forms. Severity uses only the literal thresholds of the cited
 * sources (adult: NHS SPS 24 Nov 2026; paediatric: RCH Oct 2024), both defining hypokalaemia as K <3.5 mmol/L.
 * The hyperkalaemia branch is unchanged: laboratory interval or the canonical adult UKKA threshold (K ≥6.5 mmol/L).
 * No dose, rate, volume or mL/h is ever computed and no therapeutic order is released (CLINICALLY_PENDING).
 */
export type Population = 'adult' | 'pediatric';
export type PotassiumUnit = 'mmol/L' | 'mEq/L' | 'other';
export type AgeGroup = 'child' | 'neonate';
export type HypoSeverity = 'mild' | 'moderate' | 'severe' | 'critical' | 'below_interval';
export type PotassiumInput = { population: Population; value: NumericEntry; unit: PotassiumUnit; lower: NumericEntry; upper: NumericEntry; weightKg?: NumericEntry; ageGroup?: AgeGroup; doubtful: boolean };
export type PotassiumResult =
  | { kind: 'invalid'; issue: 'value' | 'unit' | 'interval' }
  | { kind: 'out_of_scope'; k: number }
  | { kind: 'normal'; k: number }
  | { kind: 'needs_interval'; k: number; intervalImplausible?: true }
  | { kind: 'hypo'; k: number; severity: HypoSeverity; immediate: boolean; missing: string[]; doubtful: boolean; intervalInvalid?: true; intervalConflict?: true; intervalImplausible?: true; weightUnusual?: true }
  | { kind: 'hyper'; k: number; ukkaSevere: boolean; missing: string[]; doubtful: boolean; intervalInvalid?: true; intervalConflict?: true; weightUnusual?: true };

/** Safety data required before any specific replacement or treatment can be ordered. */
export const SAFETY_DATA = ['age', 'weight', 'renal', 'urine', 'ecg', 'magnesium', 'formulation', 'access', 'contraindications'] as const;
/** UKKA July 2026 (adult module): severe hyperkalaemia, K at least 6.5 mmol/L. Not applied to children. */
export const UKKA_ADULT_SEVERE_HYPERK = 6.5;
/** Both sources: hypokalaemia is K <3.5 mmol/L. */
export const HYPOKALAEMIA_BELOW = 3.5;

/**
 * Literal severity bands. Adult (SPS): mild 3.0–3.5, moderate 2.5–2.9, severe <2.5.
 * Paediatric (RCH): mild 3.0–3.4, moderate 2.5–3.0, severe 2.0–2.4, critical <2.0. RCH lists exactly 3.0 in both
 * mild and moderate; owner decision DEC-209-B4 (07/12/2026) classifies 3.0 as mild and moderate as 2.5 to <3.0.
 */
export function hypoSeverity(population: Population, k: number): Exclude<HypoSeverity, 'below_interval'> | undefined {
  if (k >= HYPOKALAEMIA_BELOW) return undefined;
  if (population === 'adult') return k < 2.5 ? 'severe' : k < 3.0 ? 'moderate' : 'mild';
  return k < 2.0 ? 'critical' : k < 2.5 ? 'severe' : k < 3.0 ? 'moderate' : 'mild';
}

/**
 * Owner decision DEC-209-E3 (07/12/2026): paediatric weight plausibility 1–150 kg, warning only. A valid weight outside
 * this range is still accepted (it does not block the order gate) but must be confirmed. Data-entry plausibility limits
 * chosen by the owner, not clinical thresholds from the cited sources; no dose is ever computed from the weight.
 */
export const PEDIATRIC_WEIGHT_PLAUSIBLE_KG = { min: 1, max: 150 } as const;
export const pediatricWeightUnusual = (weight: number | undefined): boolean =>
  weight !== undefined && (weight < PEDIATRIC_WEIGHT_PLAUSIBLE_KG.min || weight > PEDIATRIC_WEIGHT_PLAUSIBLE_KG.max);

/** Single positive-number parser for K, interval and weight, shared by the logic and the panel (Work retest 7494872663). */
export const parsePositive = (raw: NumericEntry | undefined,unit='',weight=false): number | undefined => {
  const value=clinicalNumber(raw??'',{unit,minimum:weight?'1':'0',exclusiveMinimum:!weight,...(weight?{maximum:'180'}:{})});
  return value===null?undefined:value;
};

export function checkPotassium(input: PotassiumInput): PotassiumResult {
  if (input.unit === 'other') return { kind: 'invalid', issue: 'unit' };
  const k = parsePositive(input.value,input.unit);
  if (k === undefined) return { kind: 'invalid', issue: 'value' };
  // The interval is optional; if given it must be complete and ordered. No interval is ever assumed.
  const hasLower = numericText(input.lower ?? '').trim() !== '', hasUpper = numericText(input.upper ?? '').trim() !== '';
  const lower = parsePositive(input.lower,input.unit), upper = parsePositive(input.upper,input.unit);
  // Neonates are outside the paediatric (beyond neonatal transition) pathway.
  if (input.population === 'pediatric' && input.ageGroup === 'neonate') return { kind: 'out_of_scope', k };
  // Work retest 07/12: an erroneous optional interval must not hide an alert defined by literal source thresholds.
  // It is then ignored for classification and flagged; without a literal-threshold result it stays invalid.
  const intervalInvalid = (hasLower || hasUpper) && (lower === undefined || upper === undefined || lower >= upper);
  const validInterval = (hasLower || hasUpper) && !intervalInvalid;
  // Owner decision DEC-209-E1 (07/12/2026): a paediatric interval whose lower limit is above the source hypokalaemia
  // threshold (RCH: K <3.5 mmol/L) is implausible. It is warned and never used to classify; thresholds are unchanged.
  const implausible = input.population === 'pediatric' && validInterval && lower! > HYPOKALAEMIA_BELOW;
  const interval = validInterval && !implausible;
  const flag = intervalInvalid ? ({ intervalInvalid: true } as const) : implausible ? ({ intervalImplausible: true } as const) : {};
  // mmol/L and mEq/L are identical for the monovalent K+ ion: no conversion is performed.
  const weight = parsePositive(input.weightKg,'kg',true);
  const missing: string[] = SAFETY_DATA.filter((item) => item !== 'weight' || (input.population === 'pediatric' && weight === undefined));
  const weightFlag = input.population === 'pediatric' && pediatricWeightUnusual(weight) ? ({ weightUnusual: true } as const) : {};
  const severity = hypoSeverity(input.population, k);
  const ukkaSevere = input.population === 'adult' && k >= UKKA_ADULT_SEVERE_HYPERK;
  // Work retest 07/12 (comment 7492670599): a valid but contradictory interval must not invert an alert defined by a
  // literal source threshold (adult K 6.5 with 7–8 was reported as hypo). The threshold result is kept and flagged;
  // thresholds are unchanged.
  const conflict = interval && ((severity !== undefined && k > upper!) || (ukkaSevere && k < lower!)) ? ({ intervalConflict: true } as const) : {};
  if (severity) return { kind: 'hypo', k, severity, immediate: severity === 'severe' || severity === 'critical', missing, doubtful: input.doubtful, ...flag, ...conflict, ...weightFlag };
  if (ukkaSevere) return { kind: 'hyper', k, ukkaSevere, missing, doubtful: input.doubtful, ...flag, ...conflict, ...weightFlag };
  if (interval && k < lower!) return { kind: 'hypo', k, severity: 'below_interval', immediate: false, missing, doubtful: input.doubtful, ...weightFlag };
  if (interval && k > upper!) return { kind: 'hyper', k, ukkaSevere, missing, doubtful: input.doubtful, ...weightFlag };
  if (intervalInvalid) return { kind: 'invalid', issue: 'interval' };
  if (implausible) return { kind: 'needs_interval', k, intervalImplausible: true };
  return interval ? { kind: 'normal', k } : { kind: 'needs_interval', k };
}

/** Canonical block indices (0-based, `- ` items of sectionBody) shown for each branch. */
export const POTASSIUM_BLOCKS: Record<Population, { guide: string; general: number[]; hyper: number[]; hypo: number[] }> = {
  // 28/12/2026 (HK-01 a HK-13): cada sección gana dos líneas de perfil español, una en la rama de la hiperpotasemia
  // y otra en la de la reposición, de modo que los índices de ambas ramas se desplazan.
  adult: { guide: 'potassium-emergencies', general: [0], hyper: [1, 2, 3, 4, 5, 6, 7], hypo: [8, 9] },
  pediatric: { guide: 'pediatric-electrolyte-emergencies', general: [0], hyper: [1, 2, 3, 4, 5], hypo: [6, 7, 8] },
};

/** Population fixed by the guide itself: the adult and paediatric modules are never interchangeable. */
export const potassiumPopulation = (id: string): Population | undefined =>
  (Object.keys(POTASSIUM_BLOCKS) as Population[]).find((population) => POTASSIUM_BLOCKS[population].guide === id);

/** Focal order gate: data that must be confirmed before a replacement order could even be prepared. */
export const ORDER_GATE: Record<Population, readonly string[]> = {
  adult: ['renal', 'urine', 'magnesium', 'ecg', 'product'],
  pediatric: ['age', 'weight', 'renal', 'urine', 'magnesium', 'ecg', 'product'],
};
