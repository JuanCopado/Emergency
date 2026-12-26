// Test support (IMP-12 2A): any figure carrying a dose, volume or rate unit, including a bare «250 mL».
// The shock plans project no dose, concentration, volume or rate. See audit B-1 and m-5.
export const DOSE_FIGURE=/\d+(?:[.,]\d+)?\s?(?:mL|ml|mg|µg|μg|mcg|microgramos?|g|UI|unidades|mmol|mEq)\b|\d\s?\/\s?kg|mL\/h|\/kg\/min/i;
