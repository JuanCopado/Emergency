import { afterEach, expect, it } from 'vitest';
import { pediatricDisplay, printedRows } from '../pediatrics/resultDisplay';
import { defaultContext, saveContext } from '../context/reference-context';

afterEach(()=>localStorage.clear());

it.each([['ES',','],['MX','.'],['CA','.']])('only removes binary tails on computed outputs in %s', (countryCode,sep)=>{
  saveContext({...defaultContext,mode:'declared',countryCode});
  const result={dose_mg:2.6999999999999997, volume_per_dose:{exact_ml:6.749999999999999},
    estimated_total_course_ml:6.749999999999999, source:'2.6999999999999997'};
  expect(printedRows(['x: 1.5e-05','y: 1.5e-05'],{x:0.000015,y:'1.5e-05'},'es',true))
    .toEqual(['x: 1'+sep+'5e-05','y: 1.5e-05']);
  const raw=JSON.stringify(result);
  const rows=['dose_mg: 2.6999999999999997','volume_per_dose.exact_ml: 6.749999999999999',
    'estimated_total_course_ml: 6.749999999999999','source: 2.6999999999999997'];
  expect(printedRows(rows,result,'es',true)).toEqual([
    'dose_mg: 2'+sep+'7','volume_per_dose.exact_ml: 6'+sep+'75',
    'estimated_total_course_ml: 6'+sep+'75','source: 2.6999999999999997']);
  expect(printedRows(rows,result,'es',false)[0]).toBe('dose_mg: 2'+sep+'6999999999999997');
  expect(JSON.stringify(result)).toBe(raw);
  expect(pediatricDisplay(2.6999999999999997,'dose_mg','es')).toBe('2'+sep+'7');
  for(const value of [0, 1e-12, 0.0625, 1.2345678901234567, 2.699999999999998, 1.00000000000123]){
    expect(pediatricDisplay(value,'dose_mg','es')).toBe(String(value).replace('.',sep));
  }
});
