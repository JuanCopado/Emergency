import { expect,it } from 'vitest';
import { summary } from './productSummary';
it('does not apply a regimen to another strength or route',()=>{
  expect(summary('', 'Toradol · Solução injetável · 10 mg/1 ml','pt')).toBeUndefined();
  expect(summary('47633','NOLOTIL 575 mg','es')).toBeUndefined();
  for(const lang of ['es','pt'] as const){
    expect(summary('58976','TORADOL',lang)?.[1]).toContain('90 mg');
    expect(summary('','Toradol · Solução injetável · 30 mg/1 ml',lang)?.[1]).toContain('120 mg');
  }
});
