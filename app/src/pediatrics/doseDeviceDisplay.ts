import type { Value } from './catalog';

/** Device of one dose as displayed. Eligibility remains in the full calculation; it is not a quantity per dose. */
export function doseDeviceForDisplay(device: Value): Value {
  if (!device || typeof device !== 'object' || Array.isArray(device)) return device;
  return Object.fromEntries(Object.entries(device).filter(([key]) => !['min_age_months', 'max_age_months'].includes(key)));
}
