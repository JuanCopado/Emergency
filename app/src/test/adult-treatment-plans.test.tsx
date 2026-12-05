import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import { adultSources, adultSourceFor, adultProposal, adultReviewSnapshot, emptyAdultSelection,
  updateAdultSelection, type AdultSelection } from '../treatment-plans/adultPlanModel';

const state = (condition: string, patch: Partial<AdultSelection> = {}): AdultSelection => ({ ...emptyAdultSelection,
  condition, caseText: 'Caso sintético para revisión documental, no prescripción.', ...patch });

describe('adult condition proposals, not clinical runtime', () => {
  it('keeps six indexed sources unadmitted and includes their exact source bindings', () => {
    expect(adultSources).toHaveLength(6);
    for (const source of adultSources) {
      expect(source.runtimeAllowed).toBe(false);
      expect(source.clinicalStatus).toBe('CLINICALLY_PENDING');
      expect(source.source.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(source.requiredInputs.length).toBeGreaterThan(0);
      expect(source.followUp.monitoring).toBeTruthy();
      expect(source.followUp.reassessment).toBeTruthy();
      expect(source.followUp.disposition).toBeTruthy();
      expect(adultProposal(source, state(source.key)).missing.length).toBeGreaterThan(0);
    }
  });
  it('requires an exact selected alternative and never combines both stroke thrombolytics', () => {
    const source = adultSourceFor('ictus-isquemico')!;
    const selected = state(source.key, { branch: 'ais-iv-thrombolysis-eligible' });
    expect(adultProposal(source, selected).missing.some(text => text.includes('alternativa'))).toBe(true);
    const result = adultProposal(source, { ...selected, option: 'tenecteplase_ais_0_25_mg_kg' });
    expect(result.missing).toEqual([]);
    expect(result.medications).toHaveLength(1);
    expect(result.medications[0]?.drug).toBe('tenecteplase_ais_0_25_mg_kg');
    expect(adultProposal(source, { ...selected, option: 'foreign-treatment' }).missing.length).toBeGreaterThan(0);
  });
  it('includes the antimicrobial block with septic shock and requires focus and individualization', () => {
    const source = adultSourceFor('sepsis-shock')!;
    const result = adultProposal(source, state(source.key, { branch: 'septic-shock-vasopressors-and-steroids' }));
    expect(result.medications.map(item => item.drug)).toEqual(expect.arrayContaining([
      'broad_spectrum_beta_lactam_by_source_and_mdr', 'norepinephrine_first_line_vasopressor',
    ]));
    expect(result.missing.some(text => text.includes('foco'))).toBe(true);
    expect(result.missing.some(text => text.includes('antibiótico'))).toBe(true);
  });
  it('keeps the EAP source-version gap explicit and does not mix nitrate and shock defaults', () => {
    const source = adultSourceFor('edema-agudo-pulmon')!;
    const current = adultProposal(source, state(source.key, { sourceVersion: 'esc2026', branch: 'eap-congestion' }));
    expect(current.medications).toEqual([]);
    expect(current.missing.some(text => text.includes('cotejo versionado'))).toBe(true);
    const shock = adultProposal(source, state(source.key, { sourceVersion: 'profile2021', branch: 'eap-shock' }));
    expect(shock.medications.map(item => item.med_id)).not.toContain('eap-nitroglycerin-iv');
    expect(shock.medications.map(item => item.med_id)).toContain('eap-inotrope-vasopressor-shock-only');
    expect(adultProposal(source, state(source.key, { sourceVersion: 'unknown', branch: 'eap-shock' })).missing.length).toBeGreaterThan(0);
  });
  it('separates the bradycardia frameworks and excludes tachycardia medicines', () => {
    const source = adultSourceFor('bradicardia')!;
    const erc = adultProposal(source, state(source.key, { framework: 'erc' }));
    expect(erc.missing).toEqual([]);
    expect(String(erc.medications[0]?.regimen)).toContain('500 micrograms');
    expect(JSON.stringify(erc.medications)).not.toContain('adenosine');
    const aha = adultProposal(source, state(source.key, { framework: 'aha' }));
    expect(aha.missing).toEqual([]);
    expect(String(aha.medications[0]?.regimen)).toContain('`1 mg`');
    expect(String(aha.medications[0]?.regimen)).not.toContain('ERC `0,5 mg`');
  });
  it('invalidates an earlier documentary record even when the edited case is later restored', () => {
    const source = adultSourceFor('bradicardia')!;
    const original = state(source.key, { framework: 'erc' });
    const first = adultReviewSnapshot(source, original);
    const edited = updateAdultSelection(original, { caseText: 'Otro escenario sintético' });
    expect(adultReviewSnapshot(source, edited)).not.toBe(first);
    const restored = updateAdultSelection(edited, { caseText: original.caseText });
    expect(adultReviewSnapshot(source, restored)).not.toBe(first);
    expect(adultProposal(source, { ...original, condition: 'foreign' }).missing.length).toBeGreaterThan(0);
  });
  it('renders the complete source sections, records only document review, and resets it after a case edit', () => {
    render(<AdultTreatmentPlans />);
    fireEvent.change(screen.getByLabelText('Patología del adulto'), { target: { value: 'bradicardia' } });
    const button = screen.getByRole('button', { name: 'Registrar revisión de esta propuesta' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Caso de evaluación · entrada libre'), { target: { value: 'Escenario sintético con bradicardia' } });
    fireEvent.change(screen.getByLabelText('Marco de bradicardia'), { target: { value: 'erc' } });
    expect(button).toBeEnabled();
    expect(screen.getByRole('heading', { name: '1. Acciones iniciales' })).toBeVisible();
    expect(screen.getByRole('heading', { name: '5. Destino y escalada' })).toBeVisible();
    const disposition = screen.getByRole('region', { name: 'Destino y escalada' });
    expect(disposition).not.toHaveTextContent('EXCLUSIVAMENTE TSV');
    expect(disposition).toHaveTextContent('Toda bradicardia sintomática');
    const medicationArea = screen.getByRole('region', { name: 'Medicamentos de la propuesta' });
    expect(within(medicationArea).queryByText(/adenosine/)).toBeNull();
    fireEvent.click(button);
    expect(screen.getByRole('status')).toHaveTextContent('Revisión documental registrada');
    expect(screen.getByRole('status')).toHaveTextContent('No es una autorización clínica');
    fireEvent.change(screen.getByLabelText('Caso de evaluación · entrada libre'), { target: { value: 'Escenario sintético modificado' } });
    expect(screen.getByRole('status')).toHaveTextContent('pendiente');
    expect(button).toBeEnabled();
  });
});
