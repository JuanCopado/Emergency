import { afterEach, describe, expect, it } from 'vitest';
import { buildNoteHandoff } from './fastHandoff';
import { clearCaseHandoff, peekCaseHandoff, setCaseHandoff } from './caseMemory';
import { resolveFast } from './fastResolver';

const handoffFor = (text: string, confirmed?: string) => {
  const read = resolveFast(text, confirmed);
  return { read, handoff: buildNoteHandoff(text, { ageYears: read.ageYears, ageMonths: read.ageMonths, weightKg: read.weightKg, allergens: read.allergyMentions, ambiguities: read.ambiguities, negated: read.negated }) };
};

describe('FAST to note hand-off (memory only)', () => {
  afterEach(() => clearCaseHandoff());
  it('carries age, the confirmed weight and the allergen the physician wrote, nothing else', () => {
    expect(handoffFor('paciente de 82 años 70 kg alérgico a penicilina noradrenalina').handoff).not.toHaveProperty('weightKg');
    const { handoff } = handoffFor('paciente de 82 años 70 kg alérgico a penicilina noradrenalina', '70');
    expect(handoff).toEqual({ target: 'note', query: 'paciente de 82 años 70 kg alérgico a penicilina noradrenalina', age: { value: 82, unit: 'years' }, weightKg: 70, allergens: ['penicilina'] });
  });
  it('keeps months as months and never converts years to months', () => {
    expect(handoffFor('niño de 18 meses 11 kg').handoff.age).toEqual({ value: 18, unit: 'months' });
    expect(handoffFor('niño de 8 años').handoff.age).toEqual({ value: 8, unit: 'years' });
  });
  it('drops a conflicting weight and a negated allergy', () => {
    expect(handoffFor('70 kg o 80 kg noradrenalina').handoff.weightKg).toBeUndefined();
    expect(handoffFor('no alérgico a penicilina').handoff.allergens).toEqual([]);
  });
  it('no destination puts the query, age, weight or allergen in the address', () => {
    const text = 'paciente de 82 años 70 kg alérgico a penicilina perfusión de noradrenalina bloqueo av completo';
    for (const destination of resolveFast(text).destinations) {
      for (const secret of ['82', '70', 'penicilina', 'noradrenalina%20', 'bloqueo']) expect(destination.to).not.toContain(secret);
      expect(destination.to).not.toMatch(/[?&](q|fast|weight|age|dose|allergy)=/);
    }
    expect(resolveFast('zzzzzz alérgico a latex').destinations.every(d => !d.to.includes('zzzzzz') && !d.to.includes('latex'))).toBe(true);
  });
  it('the memory is read without consuming and only for its own target', () => {
    setCaseHandoff({ target: 'drugs', query: 'x' });
    expect(peekCaseHandoff('note')).toBeNull();
    expect(peekCaseHandoff('drugs')?.query).toBe('x');
    expect(peekCaseHandoff('drugs')?.query).toBe('x');
    clearCaseHandoff();
    expect(peekCaseHandoff('drugs')).toBeNull();
  });
});
