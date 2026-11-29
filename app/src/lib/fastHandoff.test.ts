import { describe, expect, it } from 'vitest';
import { noteHandoffQuery, readNoteHandoff } from './fastHandoff';
import { resolveFast } from './fastResolver';

const handoff = (text: string) => { const url = new URL(noteHandoffQuery(text, resolveFast(text)), 'http://x'); return { url, read: readNoteHandoff(url.searchParams) }; };

describe('FAST to note hand-off', () => {
  it('carries age, weight and the allergen the physician wrote, nothing else', () => {
    const { url, read } = handoff('paciente de 82 años 70 kg alérgico a penicilina noradrenalina');
    expect(url.pathname).toBe('/clinical-note');
    expect(url.searchParams.get('tab')).toBe('plan');
    expect(read).toEqual({ age: { value: 82, unit: 'years' }, weightKg: 70, allergens: ['penicilina'] });
  });
  it('keeps months as months and never converts years to months', () => {
    expect(handoff('niño de 18 meses 11 kg').read.age).toEqual({ value: 18, unit: 'months' });
    expect(handoff('niño de 8 años').read.age).toEqual({ value: 8, unit: 'years' });
  });
  it('drops a conflicting weight, a negated allergy and any malformed value', () => {
    expect(handoff('70 kg o 80 kg noradrenalina').read.weightKg).toBeUndefined();
    expect(handoff('no alérgico a penicilina').read.allergens).toEqual([]);
    const forged = readNoteHandoff(new URLSearchParams('age=-5&age_unit=years&weight=9999&allergy=<script>&allergy=ok'));
    expect(forged).toEqual({ allergens: [] });
  });
});
