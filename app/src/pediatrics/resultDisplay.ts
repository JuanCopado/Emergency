import { computedMagnitude, displayDigits, displayValue } from '../lib/displayDecimal';

const calculatedFields = new Set(['dose_mg', 'volume_per_dose.exact_ml', 'estimated_total_course_ml']);

function visibleNumber(value: number, path: string): number {
  return calculatedFields.has(path) ? computedMagnitude(value) : value;
}

export function pediatricDisplay(value: number, path: string, locale: string): string {
  return displayValue(visibleNumber(value,path),locale);
}

function pythonFloat(value: number) {
  return value !== 0 && (Math.abs(value) < 1e-4 || Math.abs(value) >= 1e16)
    ? value.toExponential().replace(/e-([0-9])$/, 'e-0$1')
    : String(value);
}

// Match complete generated lines against typed values. Never parse clinical text.
export function printedRows(rows: string[], data: unknown, locale: string, result: boolean): string[] {
  const values = new Map<string, string>();
  function visit(value: unknown, path: string) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      // Python may serialize the same float with a padded exponent or a trailing .0.
      const shown = visibleNumber(value, result ? path : '');
      const wire = pythonFloat(value);
      values.set(path+': '+wire, path+': '+displayDigits(pythonFloat(shown),locale));
      if (Number.isInteger(value)) {
        for (const token of [String(value),String(value)+'.0']) {
          values.set(path+': '+token, path+': '+displayDigits(token,locale));
        }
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
