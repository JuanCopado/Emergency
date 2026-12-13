// C47 acta de Juan, decisiones A/B/C: el valor actual se usa, el basal se excluye pero queda visible. Datos ficticios.
import {describe, expect, it} from 'vitest';
import {contextForPlan, episodePlanFacts} from './episodePlanFacts';
import {emptyState} from '../clinical-note/integration/engine';

const blank={episodeId:'abc',sourceRevision:1,workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
it.each(['', 'SpO2 actual 88 %'])('keeps a manually labelled baseline out of plan values: %s', workspaceText => {
  const vital = {time_label:'basal',bp:null,hr:null,rr:null,spo2:94,oxygen:null,temperature_c:null,gcs:null,source:'clinician_entry' as const};
  const result = episodePlanFacts({...blank,workspaceText,vitalSets:[vital]});
  expect(result.values.spo2).toBe(workspaceText ? '88' : undefined);
  expect(contextForPlan({spo2:'',caseText:''},result).spo2).toBe(workspaceText ? '88' : '');
  expect(result.baseline.spo2?.map(f => f.value)).toEqual(['94']);
});
const facts=(text:string)=>episodePlanFacts({...blank,workspaceText:text});

describe('acta A/B/C · actual frente a basal', () => {
  it('A: «Peso 80 kg (basal 78 kg)» usa 80 y deja 78 visible como basal excluido', () => {
    const f=facts('Peso 80 kg (basal 78 kg).');
    expect(f.values.weight).toBe('80');
    expect(f.baseline.weight?.map(x=>x.value)).toEqual(['78']);
    expect(f.facts.weight?.map(x=>x.value)).toEqual(['80']);
    expect(f.conflicts).not.toContain('weight');
  });
  it('B: SpO2 basal 94 % y SpO2 actual 88 % → 88 actual, alerta de discrepancia, sin aire ambiente', () => {
    const f=facts('SpO2 basal 94 %; SpO2 actual 88 %.');
    expect(f.values.spo2).toBe('88');
    expect(f.baseline.spo2?.map(x=>x.value)).toEqual(['94']);
    expect(f.alerts).toHaveLength(1);
    expect(f.alerts[0]?.text).toContain('no se asume aire ambiente');
  });
  it('B: «SpO2 92 % basal y 88 % ahora» → 88 actual, 92 basal visible, alerta', () => {
    const f=facts('SpO2 92 % basal y 88 % ahora.');
    expect(f.values.spo2).toBe('88');
    expect(f.baseline.spo2?.map(x=>x.value)).toEqual(['92']);
    expect(f.alerts[0]?.field).toBe('spo2');
  });
  it('B: sin valor actual no hay alerta ni se toma la basal como actual', () => {
    const f=facts('SpO2 basal 94 %.');
    expect(f.values.spo2).toBeUndefined();
    expect(f.alerts).toHaveLength(0);
  });
  it('C: «Peso basal 70 kg, peso 72 kg» usa 72 y deja 70 visible', () => {
    const f=facts('Peso basal 70 kg, peso 72 kg.');
    expect(f.values.weight).toBe('72');
    expect(f.baseline.weight?.map(x=>x.value)).toEqual(['70']);
  });
  it('ambigüedad: el mismo número en la cláusula basal y en la actual no se usa y exige confirmar', () => {
    const f=facts('Peso basal 72 kg, peso 72 kg.');
    expect(f.values.weight).toBeUndefined();
    expect(f.ambiguousBaseline).toContain('weight');
    expect(f.conflicts).toContain('weight');
  });
  it('A/C: actual y basal distinguidos con unidad, literal de cláusula y fragmento aparte', () => {
    const a=facts('Peso 80 kg (basal 78 kg).');
    expect(a.baseline.weight?.[0]).toMatchObject({value:'78',unit:'kg',literal:'basal 78 kg',fragment:'Peso 80 kg (basal 78 kg).'});
    expect(a.facts.weight?.[0]).toMatchObject({value:'80',unit:'kg'});
    const c=facts('Peso basal 70 kg, peso 72 kg.');
    expect(c.baseline.weight?.[0]).toMatchObject({value:'70',unit:'kg',literal:'Peso basal 70 kg'});
    expect(c.values.weight).toBe('72');
    expect(facts('SpO2 92 % basal y 88 % ahora.').baseline.spo2?.[0]).toMatchObject({value:'92',unit:'%'});
  });
  it('un paréntesis con fecha no se trata como cláusula basal (sin cambios)', () => {
    const f=facts('SpO2 94 % (2026-01-01), TA 110/70 mmHg.');
    expect(f.values.spo2).toBe('94');
  });
});
