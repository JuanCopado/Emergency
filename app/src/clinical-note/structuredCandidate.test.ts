import {describe,it,expect} from 'vitest';
import {structuredCandidate} from './structuredCandidate';
describe('C44 F4 offline review only',()=>{
 it('extracts explicit unique facts without mutating supplied fields',()=>{
  const text='Varón de 52 años. PA 124/76 mmHg, peso 80 kg';
  const result=structuredCandidate(text);
  expect(result.candidates.age).toMatchObject({value:52});
  expect(result.candidates.sex).toMatchObject({value:'male'});
  expect(result.candidates.bp).toMatchObject({value:'124/76'});
  expect(result.calcAllowed).toBe(false);
  const existing={age:60,sex:'female',weight:82};
  expect(structuredCandidate(text,existing).candidates.age).toBeUndefined();
  expect(existing).toEqual({age:60,sex:'female',weight:82});
 });
 it.each(['Varón de 52 años mujer de 60 años.','Madre de 52 años.','3 años de evolución.','Posible varón de 52 años.','¿Varón de 52 años?','Varón de 52 años. Mujer de 60 años.','Varón de 52 años. Varón de 52 años.'])('rejects inference, uncertainty or nonunique data: %s',text=>{
  expect(structuredCandidate(text).candidates.age).toBeUndefined();
 });
 it('withholds conflicting or baseline vitals',()=>{
  const result=structuredCandidate('PA 124/76 mmHg; PA 90/50 mmHg; peso 80 kg basal');
  expect(result.candidates.bp).toBeUndefined();expect(result.candidates.weight).toBeUndefined();
  expect(result.conflicts).toContain('bp');
 });
});
