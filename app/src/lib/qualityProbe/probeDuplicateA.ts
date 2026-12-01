// Synthetic probe for the quality gate: duplicated block. Not imported by the application; never merged.
export function summarizeA(values: number[]): { min: number; max: number; mean: number; count: number } {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let total = 0;
  for (const value of values) {
    if (value < min) {
      min = value;
    }
    if (value > max) {
      max = value;
    }
    total += value;
  }
  const count = values.length;
  const mean = count === 0 ? 0 : total / count;
  return { min, max, mean, count };
}
