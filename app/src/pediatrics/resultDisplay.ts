import { displayDigits, displayValue } from '../lib/displayDecimal';

const calculatedFields = new Set(['dose_mg', 'volume_per_dose.exact_ml', 'estimated_total_course_ml']);

// Only shorten a computed magnitude when the short decimal is within one
// relative machine epsilon. Never round a clinical operand or reuse this output.
export function pediatricDisplay(value: number, path: string, locale: string): string {
  if (calculatedFields.has(path) && value >= 1e-6 && value < 1e9 && String(value).length >= 16) {
    const candidate = Number(value.toPrecision(12));
    if (Math.abs(candidate - value) <= Number.EPSILON * value) return displayValue(candidate, locale);
  }
  return displayValue(value, locale);
}

// Match complete generated lines against typed values. Never parse clinical text.
export function printedRows(rows: string[], data: unknown, locale: string, result: boolean): string[] {
  const values = new Map<string, string>();
  function visit(value: unknown, path: string) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      const shown = pediatricDisplay(value, result ? path : '', locale);
      for (const token of [String(value), ...(Number.isInteger(value) ? [String(value)+'.0'] : [])]) {
        const rendered = token.endsWith('.0') ? displayDigits(token,locale) : shown;
        values.set(path+': '+token, path+': '+rendered);
      }
    } else if (Array.isArray(value)) {
      value.forEach((item,i)=>visit(item,path+'['+i+']'));
    } else if (value && typeof value === 'object') {
      for (const [key,item] of Object.entries(value)) visit(item,path ? path+'.'+key : key);
    }
  }
  visit(data,'');
  return rows.map(row=>values.get(row) ?? row);
}
