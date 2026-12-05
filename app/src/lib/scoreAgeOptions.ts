import type { ScoreOption } from './clinicalScoresApi';

export type AgeAware = { key: string; type: string; age_field?: string; options?: ScoreOption[] };

/** Numeric text exactly as the score forms read it; null while the entry is empty or not a finite number. */
export function ageFromEntry(entry: string | undefined): number | null {
  const raw = (entry ?? '').trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Canonical options of a choice field for the age typed so far. Fields without `age_field` are untouched; while the age
 * is not a number only the options that do not depend on age are offered.
 */
export function eligibleOptions<F extends AgeAware>(field: F, values: Record<string, string>): NonNullable<F['options']> {
  const options = (field.options ?? []) as NonNullable<F['options']>;
  if (!field.age_field) return options;
  const age = ageFromEntry(values[field.age_field]);
  return options.filter(option => {
    const min = option.age_years_min, max = option.age_years_max_exclusive;
    if (age === null) return min === undefined && max === undefined;
    return (min === undefined || age >= min) && (max === undefined || age < max);
  }) as NonNullable<F['options']>;
}

/** Drop incompatible selections, and require reconfirmation when an age edit changes their meaning. */
export function dropIncompatible(fields: AgeAware[], values: Record<string, string>, previous?: Record<string, string>): Record<string, string> {
  let next = values;
  for (const field of fields) {
    const current = values[field.key];
    if (!field.age_field || !current) continue;
    const ageChanged = previous !== undefined && previous[field.age_field] !== values[field.age_field];
    if (!ageChanged && ageFromEntry(values[field.age_field]) === null) continue;
    const selected = eligibleOptions(field, values).find(option => JSON.stringify(option.value) === current);
    const previousOption = ageChanged ? eligibleOptions(field, previous).find(option => JSON.stringify(option.value) === current) : selected;
    if (!selected || (ageChanged && previousOption?.label !== selected.label)) {
      if (next === values) next = { ...values };
      delete next[field.key];
    }
  }
  return next;
}
