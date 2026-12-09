import {describe,expect,it} from 'vitest';
import {scopeContextLabel} from './scopeContext';
import {verifiedFrequentPlan,emptyFrequentContext} from './verifiedFrequentPlan';

describe('etiqueta contextual de alcance (C37)',()=>{
 it('aparece solo con cistitis y rama varón',()=>{
  expect(scopeContextLabel('cistitis-no-complicada','man')?.reviewStatus).toBe('PENDIENTE_REVISION_MEDICA');
  for(const sex of ['','woman','other'])expect(scopeContextLabel('cistitis-no-complicada',sex)).toBeNull();
  expect(scopeContextLabel('asma-adulto','man')).toBeNull();
 });
 it('no cambia alcance, guardas ni líneas del plan',()=>{
  const c={...emptyFrequentContext,sex:'man',jurisdiction:'ES'};
  const before=verifiedFrequentPlan('cistitis-no-complicada',c);
  scopeContextLabel('cistitis-no-complicada','man');
  const after=verifiedFrequentPlan('cistitis-no-complicada',c);
  expect(after.definition.scope).toBe('Mujer adulta no gestante, sin fiebre/dolor lumbar, sonda, anomalía urológica o infección sistémica.');
  expect(after.lines).toEqual(before.lines);
  expect(after.missing).toEqual(before.missing);
  expect(after.runtimeAllowed).toBe(false);
 });
});
