/**
 * Issue #209 · K value check (adult `potassium-emergencies`, pediatric `pediatric-electrolyte-emergencies`).
 * Classifies direction only against the laboratory reference interval entered by the clinician, plus the
 * UKKA adult threshold already present in the canonical module (K at least 6.5 mmol/L). It never computes a
 * dose, rate or volume and never releases a therapeutic order: no numeric severe-hypokalaemia threshold exists
 * in the canonical modules, so severity stays a clinical decision (owner SÍ/NO pending).
 */
export type Population = 'adult' | 'pediatric';
export type PotassiumUnit = 'mmol/L' | 'mEq/L' | 'other';
export type PotassiumInput = { population: Population; value: string; unit: PotassiumUnit; lower: string; upper: string; weightKg?: string; doubtful: boolean };
export type PotassiumResult =
  | { kind: 'invalid'; issue: 'value' | 'unit' | 'interval' }
  | { kind: 'normal'; k: number }
  | { kind: 'hypo'; k: number; missing: string[]; doubtful: boolean }
  | { kind: 'hyper'; k: number; ukkaSevere: boolean; missing: string[]; doubtful: boolean };

/** Safety data the canonical modules require before any specific replacement or treatment. */
export const SAFETY_DATA = ['age', 'weight', 'renal', 'urine', 'ecg', 'magnesium', 'formulation', 'access', 'contraindications'] as const;
/** UKKA July 2026 (adult module): severe hyperkalaemia, K at least 6.5 mmol/L. Not applied to children. */
export const UKKA_ADULT_SEVERE_HYPERK = 6.5;

const number = (raw: string | undefined): number | undefined => {
  const text = (raw ?? '').trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(text)) return undefined;
  const value = Number(text);
  return value > 0 ? value : undefined;
};

export function checkPotassium(input: PotassiumInput): PotassiumResult {
  if (input.unit === 'other') return { kind: 'invalid', issue: 'unit' };
  const k = number(input.value);
  if (k === undefined) return { kind: 'invalid', issue: 'value' };
  const lower = number(input.lower), upper = number(input.upper);
  if (lower === undefined || upper === undefined || lower >= upper) return { kind: 'invalid', issue: 'interval' };
  // mmol/L and mEq/L are identical for the monovalent K+ ion: no conversion is performed.
  if (k >= lower && k <= upper) return { kind: 'normal', k };
  const missing: string[] = SAFETY_DATA.filter((item) => item !== 'weight' || input.population === 'pediatric');
  const weight = number(input.weightKg);
  const pending = input.population === 'pediatric' && weight !== undefined ? missing.filter((item) => item !== 'weight') : missing;
  if (k < lower) return { kind: 'hypo', k, missing: pending, doubtful: input.doubtful };
  return { kind: 'hyper', k, ukkaSevere: input.population === 'adult' && k >= UKKA_ADULT_SEVERE_HYPERK, missing: pending, doubtful: input.doubtful };
}

/** Canonical block indices (0-based, `- ` items of sectionBody) shown for each branch. */
export const POTASSIUM_BLOCKS: Record<Population, { guide: string; general: number[]; hyper: number[]; hypo: number[] }> = {
  adult: { guide: 'potassium-emergencies', general: [0], hyper: [1, 2, 3], hypo: [4] },
  pediatric: { guide: 'pediatric-electrolyte-emergencies', general: [0], hyper: [1, 2, 3], hypo: [4, 5] },
};

/** Population fixed by the guide itself: the adult and paediatric modules are never interchangeable. */
export const potassiumPopulation = (id: string): Population | undefined =>
  (Object.keys(POTASSIUM_BLOCKS) as Population[]).find((population) => POTASSIUM_BLOCKS[population].guide === id);
