import { expect, it } from 'vitest';
import { reviewNoteMedication } from './medicationReview';

it('flags allergy vs habitual medication, dose conflicts and habitual drugs absent from the plan', () => {
  const out = reviewNoteMedication({
    allergies: 'penicilina (exantema)',
    meds: 'amoxicilina 500 mg cada 8 h\nenalapril 10 mg cada 24 h\nenalapril 20 mg cada 24 h\nmetformina 850 mg cada 12 h',
    plan: 'se suspende enalapril; se pauta paracetamol 1 g cada 8 h',
  });
  const codes = out.map(f => `${f.code}:${f.drug}`);
  expect(codes).toContain('allergy_vs_med:amoxicilina');
  expect(codes).toContain('med_dose_discrepancy:enalapril');
  expect(codes).toContain('habitual_not_in_plan:metformina');
  expect(codes.some(c => c === 'habitual_not_in_plan:enalapril')).toBe(false);
  expect(out[0]?.severity).toBe('alert');
});

it('reports nothing without habitual medication, without a plan to compare or when everything is addressed', () => {
  expect(reviewNoteMedication({ allergies: 'penicilina', meds: '', plan: 'se pauta paracetamol 1 g cada 8 h' })).toEqual([]);
  expect(reviewNoteMedication({ allergies: '', meds: 'metformina 850 mg cada 12 h', plan: '' })).toEqual([]);
  expect(reviewNoteMedication({ allergies: '', meds: 'metformina 850 mg cada 12 h', plan: 'continuar metformina' })).toEqual([]);
});

it.each([
  'Reevaluación: completar control\ncontinuar enalapril',
  'Reevaluación: continuar enalapril',
  'Reevaluación: valorar tolerancia previa a enalapril',
])('keeps medication mentions in the effective plan despite embedded headings: %s', plan => {
  const findings = reviewNoteMedication({ allergies: '', meds: 'enalapril\nmetformina', plan });
  expect(findings.filter(finding => finding.code === 'habitual_not_in_plan').map(finding => finding.drug)).toEqual(['metformina']);
});

it('does not count a drug-name substring in another word as a mention', () => {
  const findings = reviewNoteMedication({ allergies: '', meds: 'enalapril', plan: 'Reevaluación: texto sintético enalaprilato' });
  expect(findings.map(finding => finding.code)).toContain('habitual_not_in_plan');
});

it.each([
  ['enalapril', 'Reevaluación: enalapril10mg'],
  ['二甲双胍', 'Reevaluación: 继续二甲双胍治疗'],
])('preserves written mentions with adjacent doses or unspaced script: %s', (meds, plan) => {
  expect(reviewNoteMedication({ allergies: '', meds, plan }).some(finding => finding.code === 'habitual_not_in_plan')).toBe(false);
});
