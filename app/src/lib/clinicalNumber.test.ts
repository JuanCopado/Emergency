import { describe, expect, it } from 'vitest';
import { canonicalDecimal, clinicalNumber, compareDecimals, decimalCandidates, structuredDecimal, validateClinicalDecimal } from './clinicalNumber';

describe('NUM-01 D exact decimal contract', () => {
  it('enumerates all 999000 ambiguous tokens and 1998000 readings with an independent BigInt oracle', () => {
    let count = 0;
    for (let whole = 1; whole <= 999; whole++) for (let fraction = 0; fraction <= 999; fraction++) {
      const tail = String(fraction).padStart(3, '0');
      const raw = `${whole}.${tail}`;
      const pair = decimalCandidates(raw);
      if (!pair) throw new Error(raw);
      const [integer, decimal = ''] = pair[0].split('.');
      const decimalThousandths = BigInt(integer!) * 1000n + BigInt(decimal.padEnd(3, '0'));
      if (decimalThousandths !== BigInt(pair[1])) throw new Error(raw);
      if (clinicalNumber(raw, { unit: 'kg' }) !== null) throw new Error(`Implicit choice: ${raw}`);
      count++;
    }
    expect(count).toBe(999000);
  }, 30000);
  it.each(['0.125', '1.25', '1000', '1000.125', '70.1250', '0.000'])('keeps unambiguous %s', raw => {
    expect(clinicalNumber(raw, { unit: 'kg' })).toBe(Number(raw));
  });
  it('round-trips the chosen exact representation without adding a zero', () => {
    const selected = structuredDecimal('70.125', 'kg', { kind: 'explicit_choice', raw: '70.125', interpretation: 'decimal' });
    expect(selected).toMatchObject({ whole: '70', fraction: '125' });
    expect(clinicalNumber(JSON.parse(JSON.stringify(selected)), { unit: 'kg', minimum: '1', maximum: '180' })).toBe(70.125);
    expect(clinicalNumber('70.125', { unit: 'kg' })).toBeNull();
  });
  it('validates the current unit, provenance, exact boundaries and integer contract', () => {
    const chosen = structuredDecimal('70.125', 'kg', { kind: 'explicit_choice', raw: '70.125', interpretation: 'decimal' })!;
    expect(validateClinicalDecimal(chosen, { unit: 'mg' })).toBeNull();
    expect(validateClinicalDecimal({ ...chosen, whole: '71' }, { unit: 'kg' })).toBeNull();
    expect(validateClinicalDecimal(chosen, { unit: 'kg', integer: true })).toBeNull();
    expect(clinicalNumber('180.00000000000000001', { unit: 'kg', maximum: '180' })).toBeNull();
    expect(compareDecimals('180.00000000000000001', '180')).toBe(1);
    expect(canonicalDecimal('70.1250')).toBe('70.125');
  });
  it('allows signed quantities only in an explicitly signed field and keeps negative ambiguity blocked',()=>{
    const value=structuredDecimal('-1.25','mmol/L',{kind:'decimal_control'},true)!;
    expect(clinicalNumber(value,{unit:'mmol/L',signed:true})).toBe(-1.25);
    expect(clinicalNumber(value,{unit:'mmol/L'})).toBeNull();
    expect(clinicalNumber('-1.000',{unit:'mmol/L',signed:true})).toBeNull();
    expect(clinicalNumber('-1.25',{unit:'mmol/L',signed:true})).toBe(-1.25);
  });
  it.each(['1,000','1 000','1e3','0x10','NaN','Infinity','-1','+1','1.2.3','1mg',' 1','1 ','.',''])('rejects malformed %s', raw => {
    expect(clinicalNumber(raw, { unit: 'kg' })).toBeNull();
  });
});
