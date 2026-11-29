import type { FastResolution } from './fastResolver';

/**
 * Data the physician already wrote in FAST that the note would otherwise ask for again. Only what the text states:
 * age in the unit it was written, a single non-conflicting weight and named allergens (for review, never a confirmed
 * fact). The note applies them only to empty fields and never runs the flow or sets a diagnosis.
 */
export type NoteHandoff = { age?: { value: number; unit: 'years' | 'months' }; weightKg?: number; allergens: string[] };

export function noteHandoffQuery(query: string, resolution: FastResolution): string {
  const params = new URLSearchParams({ tab: 'plan', fast: query });
  const blocked = (key: 'age' | 'weight') => resolution.ambiguities.includes(key) || resolution.negated.includes(key);
  if (!blocked('age')) {
    if (resolution.ageMonths !== null) { params.set('age', String(resolution.ageMonths)); params.set('age_unit', 'months'); }
    else if (resolution.ageYears !== null) { params.set('age', String(resolution.ageYears)); params.set('age_unit', 'years'); }
  }
  if (!blocked('weight') && resolution.weightKg !== null) params.set('weight', String(resolution.weightKg));
  for (const allergen of resolution.allergyMentions.slice(0, 5)) params.append('allergy', allergen);
  return `/clinical-note?${params.toString()}`;
}

const finite = (value: string | null): number | null => {
  if (value === null || !/^\d{1,4}(?:\.\d{1,3})?$/.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export function readNoteHandoff(params: URLSearchParams): NoteHandoff {
  const unit = params.get('age_unit');
  const age = finite(params.get('age'));
  const years = unit === 'years' && age !== null && age <= 130;
  const months = unit === 'months' && age !== null && age <= 1560;
  const weight = finite(params.get('weight'));
  return {
    ...(years || months ? { age: { value: age as number, unit: unit as 'years' | 'months' } } : {}),
    ...(weight !== null && weight >= 1 && weight <= 180 ? { weightKg: weight } : {}),
    allergens: params.getAll('allergy').filter(value => /^[\p{L}][\p{L} -]{2,40}$/u.test(value)).slice(0, 5),
  };
}
