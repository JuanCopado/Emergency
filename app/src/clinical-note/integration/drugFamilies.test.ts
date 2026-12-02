import { describe, expect, it } from 'vitest';
import { DRUG_FAMILIES, familyOfAllergen } from './drugFamilies';
import { emptyState, integrate, makeDoc, upsertDoc } from './engine';

const stateOf = (...texts: string[]) => texts.reduce((state, text, index) =>
  upsertDoc(state, makeDoc({ id: `d${index + 1}`, name: `doc ${index + 1}`, kind: 'text', text })), emptyState());
const contradictions = (...texts: string[]) => integrate(stateOf(...texts)).flags.filter(flag => flag.code === 'allergy_contradiction');

describe('drug families (WHO ATC J01C, flag only)', () => {
  it('expands only a family label, never a drug name', () => {
    expect(familyOfAllergen('penicilinas')?.members).toContain('amoxicilina');
    expect(familyOfAllergen('amoxicilina')).toBeNull();
  });

  it('keeps cephalosporins out of the penicillin family', () => {
    const members: readonly string[] = DRUG_FAMILIES.find(family => family.id === 'penicillins')!.members;
    expect(members.some(name => name.startsWith('cef'))).toBe(false);
  });

  it('flags a family allergy against a completed course of a member without reaction', () => {
    const flags = contradictions('Alergias: penicilinas (exantema)', 'Cumpriu ciclo de amoxicilina 5 dias por amigdalite, sem reaccoes.');
    expect(flags).toHaveLength(1);
    expect(flags[0]?.severity).toBe('alert');
    expect(flags[0]?.params.allergen).toBe('penicilinas');
  });

  it('does not flag when the tolerated drug is a cephalosporin', () => {
    expect(contradictions('Alergias: penicilinas (exantema)', 'Cumpriu ciclo de cefuroxima 5 dias por amigdalite, sem reaccoes.')).toHaveLength(0);
  });

  it('does not use a tolerated drug to expand into its family (reverse direction)', () => {
    expect(contradictions('Alergias: amoxicilina (exantema)', 'Cumpriu ciclo de ampicilina 5 dias, sem reaccoes.')).toHaveLength(0);
  });
});

describe('family table applied to prescriptions (owner SÍ 2026-12-01)', () => {
  it('flags a class allergy against a member prescription, but not a cephalosporin', () => {
    expect(integrate(stateOf('Alergias: penicilina\nPlan: iniciar amoxicilina 500 mg c/8h')).flags.some(flag => flag.code === 'allergy_vs_med')).toBe(true);
    expect(integrate(stateOf('Alergias: penicilina\nPlan: iniciar cefuroxima 500 mg c/12h')).flags.some(flag => flag.code === 'allergy_vs_med')).toBe(false);
  });
});
