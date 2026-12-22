import { describe, expect, it } from 'vitest';
import { drugs } from '../data';
import { resolveFast } from './fastResolver';

const weightBased = drugs.find(d => d.doseUnit.includes('/kg/'));
const name = (weightBased?.name ?? '').toLowerCase();

describe('FAST resolver (routing only)', () => {
  it('returns an empty resolution for blank input', () => {
    expect(resolveFast('   ')).toMatchObject({ empty: true, destinations: [] });
  });

  it('detects drug, weight and age and routes an infusion to the calculator without a dose', () => {
    const r = resolveFast(`80 años, 80 kg, perfusión de ${name}`);
    expect(r.drug?.id).toBe(weightBased?.id);
    expect(r.weightKg).toBe(80);
    expect(r.ageYears).toBe(80);
    expect(r.missing).toEqual([]);
    expect(r.destinations[0]).toMatchObject({ kind: 'infusion' });
    expect(r.destinations[0]?.to).toContain(`drug=${weightBased?.id}`);
    expect(r.destinations[0]?.to).toBe('/calculator?drug=norepinephrine');
    expect(r.destinations[0]?.to).not.toContain('weight');
    expect(r.destinations[0]?.handoff).toEqual({ target: 'calculator', drug: 'norepinephrine', weightKg: 80, numericEntries:{weight:{schema:'clinical-decimal/v1',whole:'80',fraction:'',unit:'kg',origin:{kind:'validated_text',raw:'80'}},age:{schema:'clinical-decimal/v1',whole:'80',fraction:'',unit:'years',origin:{kind:'validated_text',raw:'80'}}} });
    expect(r.destinations[0]?.to).not.toContain('dose=');
  });

  it('asks for the weight and applies none when it is missing', () => {
    const r = resolveFast(`perfusión de ${name}`);
    expect(r.missing).toEqual(['weight']);
    expect(r.destinations[0]?.to).not.toContain('weight=');
  });

  it('does not take a negated or conflicting number as input', () => {
    const negated = resolveFast(`sin 70 kg, perfusión de ${name}`);
    expect(negated.weightKg).toBeNull();
    expect(negated.negated).toContain('weight');
    const conflict = resolveFast(`70 kg y 80 kg, perfusión de ${name}`);
    expect(conflict.weightKg).toBeNull();
    expect(conflict.ambiguities).toContain('weight');
    expect(conflict.missing).toEqual(['weight']);
  });

  it('shows a written dose but never applies it', () => {
    const r = resolveFast(`${name} 5 mcg/kg/min 70 kg perfusión`);
    expect(r.doseMentioned).toBe(true);
    expect(r.destinations.every(d => !d.to.includes('dose='))).toBe(true);
    expect(resolveFast(`${name} 5 mg`).doseMentioned).toBe(true);
  });

  it('does not confuse the decimal separator or lookalike units with the weight', () => {
    expect(resolveFast(`7.5 kg ${name} perfusión`).weightKg).toBe(7.5);
    expect(resolveFast(`70 kgs ${name} perfusión`).weightKg).toBeNull();
  });

  it('routes the anion gap to the tests tab and a recognised condition to the therapy flow', () => {
    expect(resolveFast('calcular anion gap').destinations[0]).toMatchObject({ kind: 'tests', to: '/clinical-note?tab=mcdt' });
    const therapy = resolveFast('perfusión de isoprenalina en bav completo').destinations.find(d => d.kind === 'therapy');
    expect(therapy?.to).toBe('/clinical-note?tab=plan');
    expect(therapy?.handoff?.target).toBe('note');
    expect(resolveFast('no bav completo').destinations.some(d => d.kind === 'therapy')).toBe(false);
  });

  it('lists procedure matches as options and falls back to the drug search', () => {
    expect(resolveFast('cardioversión').destinations.some(d => d.kind === 'procedure')).toBe(true);
    expect(resolveFast('zzzzzz').destinations).toEqual([{ kind: 'search', to: '/drugs', label: 'zzzzzz', handoff: { target: 'drugs', query: 'zzzzzz' } }]);
  });

  it('flags two different drugs as ambiguous and applies neither', () => {
    const other = drugs.find(d => d.id !== weightBased?.id && d.name.length > 4)!;
    const r = resolveFast(`${name} y ${other.name.toLowerCase()} perfusión`);
    expect(r.ambiguities).toContain('drug');
    expect(r.drug).toBeNull();
  });
});
