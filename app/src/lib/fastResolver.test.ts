import { describe, expect, it } from 'vitest';
import { drugs } from '../data';
import { resolveFast } from './fastResolver';

const weightBased = drugs.find(d => d.doseUnit.includes('/kg/'));
const name = (weightBased?.name ?? '').toLowerCase();

describe('FAST resolver (routing only)', () => {
  it('returns an empty resolution for blank input', () => {
    expect(resolveFast('   ')).toMatchObject({ empty: true, destinations: [] });
  });

  it.each([['CURB-65 72 años', 72], ['curb65: 72 años', 72], ['curb 65, 72 años', 72], ['CURB-65 60 o 65 años', null]] as [string, number | null][])('the figure of a score name is not an age: %s', (text, years) => {
    const read = resolveFast(text, null, true);
    expect([read.ageConfirmed ? read.ageYears : null, read.ambiguities.includes('age')]).toEqual([years, years === null]);
  });
  it('detects drug, weight and age and routes an infusion to the calculator without a dose', () => {
    const read = resolveFast(`80 años, 80 kg, perfusión de ${name}`);
    // Until it is confirmed the weight is only offered: it is still missing and the calculator does not receive it.
    expect(read).toMatchObject({ weightKg: null, weightOptions: ['80'], missing: ['weight'] });
    expect(read.destinations[0]?.handoff).toEqual({ target: 'calculator', drug: 'norepinephrine' });
    const r = resolveFast(`80 años, 80 kg, perfusión de ${name}`, '80');
    expect(r.drug?.id).toBe(weightBased?.id);
    expect(r.weightKg).toBe(80);
    expect(r.ageYears).toBe(80);
    expect(r.ageConfirmed).toBe(false);
    expect(r.missing).toEqual([]);
    expect(r.destinations[0]).toMatchObject({ kind: 'infusion' });
    expect(r.destinations[0]?.to).toContain(`drug=${weightBased?.id}`);
    expect(r.destinations[0]?.to).toBe('/calculator?drug=norepinephrine');
    expect(r.destinations[0]?.to).not.toContain('weight');
    expect(r.destinations[0]?.handoff).toEqual({ target: 'calculator', drug: 'norepinephrine', weightKg: 80, numericEntries:{weight:{schema:'clinical-decimal/v1',whole:'80',fraction:'',unit:'kg',origin:{kind:'validated_text',raw:'80'}}} });
    const age = resolveFast(`80 años, 80 kg, perfusión de ${name}`, '80', true);
    expect(age.ageConfirmed).toBe(true);
    expect(age.destinations[0]?.handoff).toMatchObject({ numericEntries: { age: { whole: '80', unit: 'years' }, weight: { whole: '80' } } });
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

  it('uses the written weight the physician chooses and ignores any other value', () => {
    const text = `Peso 70 kg. Peso 80 kg, perfusión de ${name}`;
    expect(resolveFast(text)).toMatchObject({ weightKg: null, weightOptions: ['70', '80'], ambiguities: ['weight'] });
    expect(resolveFast(text, '80')).toMatchObject({ weightKg: 80, ambiguities: [], missing: [] });
    for (const other of ['75', '80.0', '', '7']) expect(resolveFast(text, other).weightKg).toBeNull();
    // Nothing is offered by elimination: one unreadable figure withdraws the rest.
    expect(resolveFast('peso 72, 5 kg y 80 kg').weightOptions).toEqual([]);
    expect(resolveFast('187 kg')).toMatchObject({ weightKg: null, weightOptions: [], weightOutOfRange: true });
    expect(resolveFast('187 kg', '187').weightKg).toBeNull();
  });

  it('shows a written dose but never applies it', () => {
    const r = resolveFast(`${name} 5 mcg/kg/min 70 kg perfusión`);
    expect(r.doseMentioned).toBe(true);
    expect(r.destinations.every(d => !d.to.includes('dose='))).toBe(true);
    expect(resolveFast(`${name} 5 mg`).doseMentioned).toBe(true);
  });

  it('does not confuse the decimal separator or lookalike units with the weight', () => {
    expect(resolveFast(`7.5 kg ${name} perfusión`).weightOptions).toEqual(['7.5']);
    expect(resolveFast(`70 kgs ${name} perfusión`).weightOptions).toEqual([]);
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

  it('quotes the written words around each weight offered', () => {
    const quotes = (text: string) => resolveFast(text).weightQuotes;
    expect(quotes('TA 120/80, 72 kg')).toEqual({ '72': 'TA 120/80, 72 kg' });
    expect(quotes('Peso 78 kg en 2019')).toEqual({ '78': 'Peso 78 kg en 2019' });
    expect(quotes('Ingreso, peso 41 kg')['41']).toContain('Ingreso');
    expect(quotes('Sobrino, peso 41 kg')).toEqual({});
    const long = `${'Dolor torácico. '.repeat(8)}Ingreso, peso 63 kg. ${'Sin fiebre. '.repeat(8)}`;
    expect(quotes(long)['63']).toMatch(/^….*Ingreso, peso 63 kg.*…$/);
    expect(quotes('Bajó 3 kg, peso actual 70 kg'.normalize('NFD'))['70']).toBe('Bajó 3 kg, peso actual 70 kg');
    expect(quotes('Peso 72.5 kg')).toEqual({ '72.5': 'Peso 72.5 kg' });
  });
});
