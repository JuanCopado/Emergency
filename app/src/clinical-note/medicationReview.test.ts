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

it('omits findings when there is no conflict or unmentioned habitual medication', () => {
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

it.each([
  'Reevaluación: iniciar amoxicilina 500 mg cada 8 h',
  'Reevaluación:\n- iniciar amoxicilina 500 mg cada 8 h',
  'Control clínico. Reevaluación: iniciar amoxicilina 500 mg cada 8 h',
])('checks the allergy against medication instructions inside the effective plan: %s', plan => {
  const findings = reviewNoteMedication({ allergies: 'amoxicilina', meds: 'metformina', plan });
  expect(findings).toContainEqual({ code: 'allergy_vs_med', severity: 'alert', drug: 'amoxicilina', allergen: 'amoxicilina' });
});

it('checks the allergy against the effective plan without a habitual medication list', () => {
  const findings = reviewNoteMedication({ allergies: 'amoxicilina', meds: '', plan: 'Reevaluación: iniciar amoxicilina 500 mg cada 8 h' });
  expect(findings).toEqual([{ code: 'allergy_vs_med', severity: 'alert', drug: 'amoxicilina', allergen: 'amoxicilina' }]);
});

it('does not merge a negated dose with an identical dose in a separate active subsection', () => {
  const findings = reviewNoteMedication({
    allergies: 'amoxicilina',
    meds: 'metformina',
    plan: 'Reevaluación:\nNo administrar:\n- amoxicilina 500 mg cada 8 h\nDestino:\n- amoxicilina 500 mg cada 8 h',
  });
  expect(findings).toContainEqual({ code: 'allergy_vs_med', severity: 'alert', drug: 'amoxicilina', allergen: 'amoxicilina' });
});

it.each([
  'Metformina 500 mg.\nNo administrar:\n- enalapril 10 mg\n\nIniciar amoxicilina 500 mg cada 8 h',
  'Reevaluación:\nNo consta: evaluación previa\nIniciar amoxicilina 500 mg cada 8 h',
  'Reevaluación:\nNo administrar:\n- enalapril 10 mg\nIniciar amoxicilina 500 mg cada 8 h',
  'Reevaluación:\nNo administrar:\nenalapril 10 mg\nIniciar amoxicilina 500 mg cada 8 h',
  'Reevaluación:\nNo administrar:\n- enalapril 10 mg\namoxicilina 500 mg cada 8 h',
  'Reevaluación:\nNo administrar: enalapril 10 mg; iniciar amoxicilina 500 mg cada 8 h.',
  'Reevaluación:\nNo administrar: enalapril 10 mg. Iniciar amoxicilina 500 mg cada 8 h.',
])('keeps the active medication outside a plan prohibition: %s', plan => {
  const findings = reviewNoteMedication({ allergies: 'enalapril\namoxicilina', meds: 'metformina', plan });
  expect(findings.filter(finding => finding.code === 'allergy_vs_med').map(finding => finding.drug)).toEqual(['amoxicilina']);
});

it.each([
  ['Reevaluación: iniciar enalapril 20 mg cada 24 h', 'med_dose_discrepancy'],
  ['Reevaluación: iniciar enalapril 10 mg cada 24 h', 'med_status_conflict'],
  ['Reevaluación: suspender enalapril 10 mg cada 24 h', 'med_habitual_and_suspended'],
])('retains the canonical dose and status checks inside the effective plan: %s', (plan, code) => {
  const findings = reviewNoteMedication({ allergies: '', meds: 'enalapril 10 mg cada 24 h', plan });
  expect(findings.map(finding => finding.code)).toContain(code);
});

it.each([
  ['amoxicilina', 'Reevaluación: no iniciar amoxicilina 500 mg cada 8 h'],
  ['amoxicilina', 'Reevaluación:\nNo administrar:\n- amoxicilina 500 mg cada 8 h'],
  ['amoxicilina', 'Reevaluación:\nNo administrar: enalapril 10 mg; amoxicilina 500 mg cada 8 h.'],
  ['amoxicilina', 'Reevaluación:\nNo administrar: enalapril 10 mg; no iniciar amoxicilina 500 mg cada 8 h.'],
  ['amoxicilina', 'Reevaluación:\nNo administrar:\n1. enalapril 10 mg\n2. amoxicilina 500 mg cada 8 h'],
  ['amoxicilina', 'Reevaluación:\nNo administrar:\n- interacciones que revisar\n  amoxicilina 500 mg cada 8 h'],
  ['amoxicilina', 'Não prescrever:\n- amoxicilina 500 mg cada 8 h'],
  ['amoxicilina', 'Reevaluación: suspender amoxicilina 500 mg cada 8 h'],
  ['amoxicilina', 'Reevaluación: iniciar amoxicilinato 500 mg cada 8 h'],
  ['Alergias desconocidas', 'Reevaluación: iniciar amoxicilina 500 mg cada 8 h'],
  ['Niega alergia a amoxicilina', 'Reevaluación: iniciar amoxicilina 500 mg cada 8 h'],
])('preserves allergy check boundaries inside the effective plan: %s, %s', (allergies, plan) => {
  const findings = reviewNoteMedication({ allergies, meds: 'metformina', plan });
  expect(findings.some(finding => finding.code === 'allergy_vs_med')).toBe(false);
});
