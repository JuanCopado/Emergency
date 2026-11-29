import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EMPTY_FLOW_PREP, FlowAlertList, FlowTests, InfusionProposal, PlanDiff, ReconciliationRules, mergeInfusionPatch, alertAffectsSection, alertStateText, completenessText, flowPrepCheck, sortAlerts } from '../clinical-note/TherapeuticFlowPanel';
import { alertKindText } from '../clinical-note/TherapeuticFlowPanel';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { FlowAlert, TherapeuticFlow, TherapeuticPlan } from '../clinical-note/types';

const c = THERAPY_COPY.es;
const alert = (state: FlowAlert['state'], code: string, affected = 'plan', refs: FlowAlert['source_refs'] = []): FlowAlert =>
  ({ code, state, severity: 'REVIEW', affected, message: `msg ${code}`, action: `act ${code}`, source_refs: refs });
const plan = (medications: string, label = 'Dx', module = 'm1'): TherapeuticPlan => ({
  schema_version: '1.0', plan_id: 'p', diagnosis: { label, module_id: module, status: 'established', origin: 'direct' },
  population: 'adult', context: {} as TherapeuticPlan['context'],
  sections: { initial_actions: 'a', medications, monitoring: 'm', reassessment: 'r', disposition: 'd' },
  source_refs: [],
} as unknown as TherapeuticPlan);

describe('therapeutic flow panel helpers', () => {
  it('orders alerts detected, not evaluable, clear and never mutates the input', () => {
    const input = [alert('clear_within_coverage', 'C'), alert('not_evaluable', 'N'), alert('detected', 'D')];
    expect(sortAlerts(input).map(a => a.state)).toEqual(['detected', 'not_evaluable', 'clear_within_coverage']);
    expect(input[0]?.code).toBe('C');
  });

  it('names every alert state and every completeness level', () => {
    expect(new Set(['detected', 'not_evaluable', 'clear_within_coverage'].map(s => alertStateText(s as FlowAlert['state'], c))).size).toBe(3);
    const levels = ['complete_for_scope', 'missing_data', 'partial_coverage', 'reference'] as const;
    const texts = levels.map(level => completenessText({ completeness: level } as TherapeuticFlow, c));
    expect(new Set([...texts, completenessText(undefined, c)]).size).toBe(5);
  });

  it('matches a section alert case-insensitively', () => {
    expect(alertAffectsSection(alert('detected', 'X', 'Medications section'), 'medications')).toBe(true);
    expect(alertAffectsSection(alert('detected', 'X', 'plan'), 'monitoring')).toBe(false);
  });

  it('renders nothing for no alerts and marks every alert for re-evaluation when stale', () => {
    const { container, rerender } = render(<FlowAlertList alerts={[]} c={c} />);
    expect(container.firstChild).toBeNull();
    rerender(<FlowAlertList alerts={[alert('clear_within_coverage', 'C', 'plan', [{ module_id: 'acute-heart-failure' } as FlowAlert['source_refs'][number]]), alert('detected', 'D')]} c={c} stale compact />);
    const items = screen.getAllByTestId('flow-alert');
    expect(items).toHaveLength(2);
    expect(items.every(item => item.getAttribute('data-stale') === 'true')).toBe(true);
    expect(within(items[1] as HTMLElement).getByText(/acute-heart-failure/)).toBeTruthy();
  });

  it('keeps a clear alert neutral and a detected alert as danger when current', () => {
    render(<FlowAlertList alerts={[alert('clear_within_coverage', 'C'), alert('not_evaluable', 'N'), alert('detected', 'D')]} c={c} />);
    const [detected, notEvaluable, clear] = screen.getAllByTestId('flow-alert');
    expect(detected?.className).toContain('text-danger');
    expect(notEvaluable?.className).toContain('text-warn');
    expect(clear?.className).not.toContain('text-danger');
    expect(clear?.className).not.toMatch(/green|success/);
  });

  it('shows only changed sections and a diagnosis change in the diff', () => {
    const { rerender } = render(<PlanDiff current={plan('x')} proposed={plan('x')} c={c} />);
    expect(screen.getByTestId('flow-diff-none')).toBeTruthy();
    rerender(<PlanDiff current={plan('x', 'Old', 'm1')} proposed={plan('y', 'New', 'm2')} c={c} />);
    const diff = screen.getByTestId('flow-diff');
    expect(within(diff).getAllByRole('listitem')).toHaveLength(1);
    expect(diff.textContent).toContain('Old');
    expect(diff.textContent).toContain('New');
  });

  it('sends facts only when every preparation field is complete and valid', () => {
    expect(flowPrepCheck(EMPTY_FLOW_PREP).facts).toBeUndefined();
    expect(flowPrepCheck({ ...EMPTY_FLOW_PREP, amount_mg: 'abc' }).invalid.amount).toBe(true);
    expect(flowPrepCheck({ ...EMPTY_FLOW_PREP, final_volume_ml: '0' }).invalid.volume).toBe(true);
    const partial = flowPrepCheck({ ...EMPTY_FLOW_PREP, amount_mg: '1', final_volume_ml: '100' });
    expect(partial.facts).toBeUndefined();
    expect(partial.invalid).toEqual({ amount: false, volume: false });
    const full = flowPrepCheck({ ...EMPTY_FLOW_PREP, amount_mg: '1', final_volume_ml: '100', diluent: 'glucose 5%', product_reference: 'synthetic product' });
    expect(full.facts?.infusion_preparation).toMatchObject({ drug: 'isoprenaline', amount_mg: 1, final_volume_ml: 100, product_verified: false });
  });
});

const proposal = {
  drug: 'isoprenaline', dose_unit: 'microgram/min', initial_dose_mcg_min: 5, dose_mcg_min: 5, amount_mg: 1, base_amount_mg: 1, concentration_multiplier: 1, selected_final_volume_ml: null,
  options: [{ final_volume_ml: 100, rate_ml_h: 30, concentration_mcg_ml: 10 }, { final_volume_ml: 250, rate_ml_h: 75, concentration_mcg_ml: 4 }],
  ampoule_message: 'synthetic ampoule message', owner_decision: { id: 'OD-SYN', version: '1' }, operational_preparation_confirmed: false,
} as unknown as NonNullable<TherapeuticFlow['infusion_proposal']>;

describe('infusion proposal and recorded tests', () => {
  it('shows the service values without computing a rate and asks for a volume', () => {
    const changes: unknown[] = [];
    render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch => changes.push(patch)} />);
    expect(screen.getByTestId('flow-infusion-proposal').textContent).toContain('30 mL/h');
    expect(screen.getByTestId('flow-infusion-not-evaluable')).toBeTruthy();
    expect(screen.getByText(c.infusionChooseVolume)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^100 mL/ }));
    expect(changes).toEqual([{ final_volume_ml: 100 }]);
  });

  it('offers x1, x2 and x4 from an explicit base amount and never sends a computed amount', () => {
    const changes: unknown[] = [];
    render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch => changes.push(patch)} />);
    const group = screen.getByTestId('flow-infusion-multiplier');
    expect(within(group).getAllByRole('button').map(b => b.textContent)).toEqual(['×1', '×2', '×4']);
    fireEvent.click(within(group).getByRole('button', { name: '×4' }));
    expect(changes).toEqual([{ base_amount_mg: 1, concentration_multiplier: 4 }]);
  });

  it('merges multiplier and explicit amount patches without conflicting fields', () => {
    expect(mergeInfusionPatch({ amount_mg: 2, dose_mcg_min: 5 }, { base_amount_mg: 1, concentration_multiplier: 2 })).toEqual({ base_amount_mg: 1, concentration_multiplier: 2, dose_mcg_min: 5 });
    expect(mergeInfusionPatch({ base_amount_mg: 1, concentration_multiplier: 4 }, { amount_mg: 3 })).toEqual({ amount_mg: 3 });
    expect(mergeInfusionPatch({ final_volume_ml: 100, base_amount_mg: 1, concentration_multiplier: 2 }, { dose_mcg_min: 6 })).toEqual({ final_volume_ml: 100, base_amount_mg: 1, concentration_multiplier: 2, dose_mcg_min: 6 });
  });

  it('blocks a non-positive or non-numeric dose, amount or custom volume', () => {
    const changes: unknown[] = [];
    render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch => changes.push(patch)} />);
    const [dose, amount, custom] = screen.getAllByRole('textbox') as HTMLInputElement[];
    fireEvent.change(dose as HTMLInputElement, { target: { value: '0' } });
    fireEvent.change(amount as HTMLInputElement, { target: { value: 'x' } });
    fireEvent.change(custom as HTMLInputElement, { target: { value: '-3' } });
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('button', { name: c.infusionUseCustom }).hasAttribute('disabled')).toBe(true);
    expect(changes).toEqual([]);
    fireEvent.change(custom as HTMLInputElement, { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: c.infusionUseCustom }));
    expect(changes).toEqual([{ final_volume_ml: 150 }]);
  });

  it('renders registered tests as recorded, without reinterpretation', () => {
    const { container, rerender } = render(<FlowTests tests={[]} c={c} />);
    expect(container.firstChild).toBeNull();
    rerender(<FlowTests c={c} tests={[{ bucket: 'ecg', index: 0, kind: 'ECG', time_label: '10:00', provenance: 'manual', source_reference: 'doc-1', review_state: 'recorded_acceptance',
      content: { official_report: 'official', ai_interpretation: 'ai', findings: 'findings', impression: 'impression', limitations: ['limit one'] } } as unknown as NonNullable<TherapeuticFlow['tests']>[number]]} />);
    const item = screen.getByTestId('flow-test');
    expect(item.getAttribute('data-review-state')).toBe('recorded_acceptance');
    expect(item.textContent).toContain(c.testsNumericNotPerformed);
    expect(item.textContent).toContain('limit one');
  });
});

describe('coexistence rules block', () => {
  const rule = (conflict_id: string, activation: 'active_in_acute_calculator' | 'isolated' | 'isolated_draft_not_admitted') => ({
    conflict_id, severity: 'critical', activation, reason: `SYNTHETIC_REASON_${conflict_id}`, coexisting_pair: ['a', 'b'], clinical_conflict_es: 'x', required_action_es: 'y', evidence_paths: [], evidence_checked_here: false,
  });
  it('labels active, isolated and draft rules and never presents the data as evaluated', () => {
    render(<ReconciliationRules c={c} reconciliation={{ policy: {}, confirmed_coexisting: ['SYNTHETIC'], differential_hypotheses_merged: false, evaluation_state: 'not_evaluable_missing_data',
      rules: [rule('CONF-05', 'active_in_acute_calculator'), rule('CONF-04', 'isolated'), rule('CONF-01', 'isolated_draft_not_admitted')] }} />);
    const items = screen.getAllByTestId('flow-reconciliation-rule');
    expect(items.map(item => item.getAttribute('data-activation'))).toEqual(['active_in_acute_calculator', 'isolated', 'isolated_draft_not_admitted']);
    expect(items[0]!.textContent).toContain(c.reconActive);
    expect(items[1]!.textContent).toContain(c.reconIsolated);
    expect(items[2]!.textContent).toContain(c.reconDraft);
    expect(items[1]!.textContent).toContain('SYNTHETIC_REASON_CONF-04');
    expect(screen.getByRole('status').textContent).toBe(c.reconNotEvaluable);
  });
});

describe('alert kinds', () => {
  const kinded = (kind: NonNullable<FlowAlert['kind']>, state: FlowAlert['state'], code: string): FlowAlert => ({ ...alert(state, code), kind });

  it('names the four kinds distinctly in every language and gives a clear result no kind', () => {
    for (const language of ['es', 'en', 'pt', 'zh'] as const) {
      const copy = THERAPY_COPY[language];
      const names = (['contraindication', 'precaution', 'interaction', 'insufficient_data'] as const).map(kind => alertKindText(kinded(kind, 'detected', 'K'), copy));
      expect(new Set(names).size).toBe(4);
      expect(names.every(Boolean)).toBe(true);
    }
    expect(alertKindText(kinded('none', 'clear_within_coverage', 'C'), c)).toBeNull();
    expect(alertKindText(alert('not_evaluable', 'LEGACY'), c)).toBe(c.alertKindInsufficient);
  });

  it('shows the kind next to the state and orders contraindications before interactions and precautions', () => {
    const input = [kinded('precaution', 'detected', 'P'), kinded('insufficient_data', 'not_evaluable', 'N'), kinded('contraindication', 'detected', 'X'), kinded('interaction', 'detected', 'I')];
    expect(sortAlerts(input).map(a => a.code)).toEqual(['X', 'I', 'P', 'N']);
    render(<FlowAlertList alerts={input} c={c} />);
    const items = screen.getAllByTestId('flow-alert');
    expect(items.map(item => item.getAttribute('data-kind'))).toEqual(['contraindication', 'interaction', 'precaution', 'insufficient_data']);
    expect(within(items[0] as HTMLElement).getByTestId('flow-alert-kind')).toHaveTextContent('Contraindicación');
    expect(within(items[3] as HTMLElement).getByTestId('flow-alert-kind')).toHaveTextContent('Datos insuficientes');
  });
});
