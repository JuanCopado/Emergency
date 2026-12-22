/** NUM-01 D. Text is never evidence of an explicit decimal choice.
 * Keep decimal digits intact until the existing clinical engine boundary. */
export type DecimalOrigin =
  | { kind: 'decimal_control' }
  | { kind: 'validated_text'; raw: string }
  | { kind: 'explicit_choice'; raw: string; interpretation: 'decimal' | 'integer' };
export type ClinicalDecimal = {
  schema: 'clinical-decimal/v1';
  whole: string;
  fraction: string;
  unit: string;
  origin: DecimalOrigin;
};
export type NumericEntry = string | ClinicalDecimal;
export type NumericContract = {
  unit: string;
  integer?: boolean;
  signed?: boolean;
  precision?: number;
  minimum?: string;
  maximum?: string;
  exclusiveMinimum?: boolean;
  exclusiveMaximum?: boolean;
};
export const AMBIGUOUS_DECIMAL = /^[1-9][0-9]{0,2}\.[0-9]{3}$/;
const LEXEME = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/;

/** UI option indices are not clinical quantities, but still reject coerced text. */
export function optionIndex(raw: string, length: number): number | null {
  if (!/^(?:0|[1-9][0-9]*)$/.test(raw)) return null;
  const index = Number(raw);
  return Number.isSafeInteger(index) && index >= 0 && index < length ? index : null;
}

/** Expand an existing engine boundary; never round it to presentation digits. */
export function decimalBoundary(value: number): string {
  if (!Number.isFinite(value)) throw new Error('Nonfinite decimal boundary');
  const [mantissa = '', exponent] = String(value).toLowerCase().split('e');
  if (exponent === undefined) return mantissa;
  const negative = mantissa.startsWith('-');
  const [whole = '', fraction = ''] = mantissa.replace('-', '').split('.');
  const digits = whole + fraction;
  const position = whole.length + Number(exponent);
  const expanded = position <= 0 ? '0.' + '0'.repeat(-position) + digits
    : position >= digits.length ? digits + '0'.repeat(position - digits.length)
    : digits.slice(0, position) + '.' + digits.slice(position);
  return (negative ? '-' : '') + expanded;
}

export function canonicalDecimal(raw: string): string | null {
  if (!LEXEME.test(raw)) return null;
  const [whole = '', fraction = ''] = raw.split('.');
  const integer = whole.replace(/^0+(?=[0-9])/, '') || '0';
  const significantFraction = fraction.replace(/0+$/, '');
  return integer + (significantFraction ? '.' + significantFraction : '');
}

/** Decimal comparison without floating point or display rounding. */
export function compareDecimals(a: string, b: string): number {
  const split = (text: string) => {
    const negative = text.startsWith('-');
    const canonical = canonicalDecimal(negative ? text.slice(1) : text);
    if (canonical === null) throw new Error('Invalid decimal boundary');
    const [whole, fraction = ''] = canonical.split('.');
    return { negative: negative && canonical !== '0', whole: whole!, fraction };
  };
  const x = split(a), y = split(b);
  if (x.negative !== y.negative) return x.negative ? -1 : 1;
  const scale = Math.max(x.fraction.length, y.fraction.length);
  const xi = BigInt(x.whole + x.fraction.padEnd(scale, '0'));
  const yi = BigInt(y.whole + y.fraction.padEnd(scale, '0'));
  const order = xi < yi ? -1 : xi > yi ? 1 : 0;
  return x.negative ? -order : order;
}

export function decimalCandidates(raw: string): readonly [string, string] | null {
  if (!AMBIGUOUS_DECIMAL.test(raw)) return null;
  return [canonicalDecimal(raw)!, canonicalDecimal(raw.replace('.', ''))!];
}

export function numericText(value: NumericEntry | number | null | undefined): string {
  if (value == null) return '';
  if (typeof value === 'object' && (typeof value.whole !== 'string' || typeof value.fraction !== 'string')) return '';
  if (typeof value !== 'object') return String(value);
  return value.whole + (value.fraction ? '.' + value.fraction : '');
}

/** Validate shape, digits, provenance and the *current* field's contract again.
 * A UI "validated" flag is deliberately not part of this transport. */
export function validateClinicalDecimal(value: unknown, contract: NumericContract): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (Object.keys(value).sort().join(',') !== 'fraction,origin,schema,unit,whole') return null;
  const v = value as Partial<ClinicalDecimal>;
  if (v.schema !== 'clinical-decimal/v1' || v.unit !== contract.unit
      || typeof v.whole !== 'string' || typeof v.fraction !== 'string'
      || !/^-?(?:0|[1-9][0-9]*)$/.test(v.whole) || !/^[0-9]*$/.test(v.fraction)) return null;
  const text = v.whole + (v.fraction ? '.' + v.fraction : '');
  const negative = text.startsWith('-');
  if (negative && !contract.signed) return null;
  const canonical = canonicalDecimal(negative ? text.slice(1) : text);
  if (canonical === null || (negative ? '-' + canonical : canonical) !== text) return null;
  if (!v.origin || typeof v.origin !== 'object') return null;
  if (v.origin.kind === 'explicit_choice') {
    if (Object.keys(v.origin).sort().join(',') !== 'interpretation,kind,raw' || typeof v.origin.raw !== 'string') return null;
    const pair = decimalCandidates(v.origin.raw);
    const index = v.origin.interpretation === 'decimal' ? 0 : v.origin.interpretation === 'integer' ? 1 : -1;
    if (!pair || index < 0 || (index === 0 ? pair[0] : pair[1]) !== text) return null;
  } else if(v.origin.kind==='validated_text') {
    if(Object.keys(v.origin).sort().join(',')!=='kind,raw'||typeof v.origin.raw!=='string'
      ||AMBIGUOUS_DECIMAL.test(v.origin.raw.replace(/^-/,''))||canonicalSigned(v.origin.raw,Boolean(contract.signed))!==text)return null;
  } else if (v.origin.kind !== 'decimal_control' || Object.keys(v.origin).join(',') !== 'kind') return null;
  if (contract.integer && v.fraction) return null;
  if (contract.precision !== undefined && v.fraction.length > contract.precision) return null;
  if (contract.minimum !== undefined) {
    const order = compareDecimals(text, contract.minimum);
    if (order < 0 || (order === 0 && contract.exclusiveMinimum)) return null;
  }
  if (contract.maximum !== undefined) {
    const order = compareDecimals(text, contract.maximum);
    if (order > 0 || (order === 0 && contract.exclusiveMaximum)) return null;
  }
  const number = Number(text);
  if (!Number.isFinite(number) || (number === 0 && canonical !== '0')) return null;
  if (contract.integer && !Number.isSafeInteger(number)) return null;
  return text;
}

function canonicalSigned(raw:string,signed:boolean):string|null {
  const negative=raw.startsWith('-');
  if(negative&&!signed)return null;
  const canonical=canonicalDecimal(negative?raw.slice(1):raw);
  return canonical===null?null:(negative&&canonical!=='0'?'-':'')+canonical;
}
export function structuredDecimal(raw: string, unit: string, origin: DecimalOrigin,signed=false): ClinicalDecimal | null {
  const canonical = canonicalSigned(raw,signed);
  if (canonical === null) return null;
  const [whole = '', fraction = ''] = canonical.split('.');
  const result: ClinicalDecimal = { schema: 'clinical-decimal/v1', whole, fraction, unit, origin };
  return validateClinicalDecimal(result, { unit,signed }) === null ? null : result;
}

export function clinicalNumber(value: NumericEntry, contract: NumericContract): number | null {
  if (typeof value === 'string') {
    // This route is unstructured; it must never silently resolve either reading.
    if (AMBIGUOUS_DECIMAL.test(value.replace(/^-/,''))) return null;
    const structured = structuredDecimal(value, contract.unit, { kind: 'decimal_control' },contract.signed);
    if (!structured) return null;
    const checked = validateClinicalDecimal(structured, contract);
    return checked === null ? null : Number(checked);
  }
  const checked = validateClinicalDecimal(value, contract);
  return checked === null ? null : Number(checked);
}

/** Transport also preserves an unambiguous token's original representation.
 * Creating this evidence is distinct from selecting an ambiguous quantity. */
export function numericTransport(value:NumericEntry,contract:NumericContract):ClinicalDecimal|null {
  let entry:ClinicalDecimal;
  if(typeof value==='string'){
    if(AMBIGUOUS_DECIMAL.test(value.replace(/^-/,'')))return null;
    const canonical=canonicalSigned(value,Boolean(contract.signed));if(canonical===null)return null;
    const [whole='',fraction='']=canonical.split('.');
    entry={schema:'clinical-decimal/v1',whole,fraction,unit:contract.unit,origin:{kind:'validated_text',raw:value}};
  }else entry=value;
  return validateClinicalDecimal(entry,contract)===null?null:entry;
}

/** Legacy records keep visible text and the matching quantity separately. A
 * restored sidecar is untrusted and must satisfy the current field contract. */
export function numericField(context:object,field:string,contract:NumericContract):number|null {
  const record=context as Record<string,unknown>,raw=record[field];
  if(typeof raw!=='string')return null;
  const entries=record.numericEntries;
  const saved=entries&&typeof entries==='object'&&!Array.isArray(entries)?(entries as Record<string,unknown>)[field]:undefined;
  return clinicalNumber(saved&&typeof saved==='object'&&numericText(saved as ClinicalDecimal)===raw?saved as ClinicalDecimal:raw,contract);
}
