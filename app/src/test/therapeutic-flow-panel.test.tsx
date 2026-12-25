import { readFileSync } from 'node:fs';
import {wireValues} from './numeric-transport-oracle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import TherapeuticFlowPanel, { DoseConfirmation, EMPTY_FLOW_PREP, FlowAlertList, FlowTests, InfusionProposal, PlanDiff, ReconciliationRules, mergeInfusionPatch, alertAffectsSection, alertStateText, completenessText, flowPrepCheck, sortAlerts, type FlowResult } from '../clinical-note/TherapeuticFlowPanel';
import { alertKindText, type InfusionPatch } from '../clinical-note/TherapeuticFlowPanel';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { FlowAlert, TherapeuticFlow, TherapeuticFlowResponse, TherapeuticPlan } from '../clinical-note/types';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';

const c = THERAPY_COPY.es;
const alert = (state: FlowAlert['state'], code: string, affected = 'plan', refs: FlowAlert['source_refs'] = []): FlowAlert =>
  ({ code, state, severity: 'REVIEW', affected, message: `msg ${code}`, action: `act ${code}`, source_refs: refs });
// Exact app-owned wording emitted by therapeutic_flow.evaluate_alerts.
const allergyCoverage = Object.freeze({
  ...alert('not_evaluable', 'ALLERGY_COVERAGE'),
  kind: 'insufficient_data',
  message: 'No automatic class/cross-reactivity allergy rule is implemented for this selected regimen.',
  action: 'Review known allergies and each proposed medicine; empty history is not a negative finding.',
} satisfies FlowAlert);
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

  it('keeps the detected REVIEW hazard styling when stale but removes the checkmark from a stale clear', () => {
    const alerts = [alert('detected', 'D'), alert('clear_within_coverage', 'C')];
    const { rerender } = render(<FlowAlertList alerts={alerts} c={c} compact/>);
    const [detected, clear] = screen.getAllByTestId('flow-alert');
    const hazardIcon = detected!.querySelector('svg')!.innerHTML;
    const checkmarkIcon = clear!.querySelector('svg')!.innerHTML;
    expect(hazardIcon).not.toBe(checkmarkIcon);

    rerender(<FlowAlertList alerts={alerts} c={c} compact stale/>);
    expect(within(detected!).getByTestId('flow-alert-status')).toHaveTextContent(c.alertReevaluate);
    expect(detected).toHaveClass('border-danger', 'text-danger');
    expect(detected!.querySelector('svg')!.innerHTML).toBe(hazardIcon);
    expect(within(detected!).getByText('act D')).toBeVisible();
    expect(within(clear!).getByTestId('flow-alert-status')).toHaveTextContent(c.alertReevaluate);
    expect(clear).toHaveClass('text-warn');
    expect(clear!.querySelector('svg')!.innerHTML).not.toBe(checkmarkIcon);
  });

  it.each([
    ['es', 'Cobertura de alergias', 'Una historia vacía no descarta alergias.'],
    ['en', 'Allergy coverage', 'empty history is not a negative finding.'],
    ['pt', 'Cobertura de alergias', 'Uma história sem registos não exclui alergias.'],
    ['zh', '过敏评估范围', '过敏史留空不能排除过敏。'],
  ] as const)('shows readable coverage and its action in %s, with the original traceable', async (language, heading, limitation) => {
    const user = userEvent.setup();
    const copy = THERAPY_COPY[language];
    render(<FlowAlertList alerts={[allergyCoverage]} c={copy}/>);
    const item = screen.getByTestId('flow-alert');
    expect(within(item).getByRole('heading', { name: heading })).toBeVisible();
    expect(within(item).getByTestId('flow-alert-status')).toHaveTextContent(copy.alertNotEvaluable);
    expect(within(item).getByTestId('flow-alert-severity')).toBeVisible();
    expect(within(item).getByText(content => content.includes(limitation))).toBeVisible();
    expect(item).toHaveAttribute('data-code', 'ALLERGY_COVERAGE');
    expect(item).toHaveAttribute('data-severity', 'REVIEW');
    const details = within(item).getByTestId('flow-alert-details');
    expect(within(details).getByText('ALLERGY_COVERAGE')).not.toBeVisible();
    const summary = within(details).getByLabelText(`${copy.alertTechnicalDetails} — ${heading}`);
    await user.tab();
    expect(summary).toHaveFocus();
    await user.click(summary);
    expect(details).toHaveAttribute('open');
    expect(within(details).getByText('ALLERGY_COVERAGE')).toBeVisible();
    if (language === 'en') {
      expect(within(item).getByText(allergyCoverage.message)).toBeVisible();
    } else {
      expect(within(details).getByText(allergyCoverage.message)).toBeVisible();
      expect(within(details).getByText(allergyCoverage.action)).toBeVisible();
    }
  });

  it('keeps both original strings visible for a changed server message or action and for unknown codes', () => {
    const unknownMessage = 'ملاحظة اختبار رقم 12.';
    const unknownAction = 'راجع المرجع رقم 45.';
    const responses = [
      { ...allergyCoverage, message: 'New server coverage condition: SYNTHETIC_PARAMETER.' },
      { ...allergyCoverage, action: 'Independent check required: SYNTHETIC_NEW_ACTION.' },
      { ...alert('not_evaluable', 'NEW_COVERAGE_CODE'), severity: 'NEW_SEVERITY', affected: 'SYNTHETIC_SECTION',
        message: unknownMessage, action: unknownAction },
      { ...alert('detected', 'EXACT_MEDICATION_DUPLICATE'), message: 'Repeated exact medication names in the documented list: synthetic-drug',
        action: 'Reconcile duplicate records; do not stop medicines automatically.' },
    ];
    render(<FlowAlertList alerts={responses} c={c}/>);
    const items = screen.getAllByTestId('flow-alert');
    for (const response of responses) {
      const item = items.find(candidate => candidate.getAttribute('data-code') === response.code && candidate.textContent?.includes(response.message) && candidate.textContent?.includes(response.action));
      expect(item).toBeDefined();
      expect(within(item!).getByText(response.message)).toBeVisible();
      expect(within(item!).getByText(response.action)).toBeVisible();
    }
    expect(screen.getByText('NEW_SEVERITY', { selector: 'bdi[data-testid="flow-alert-severity"]' })).toBeVisible();
    expect(screen.getByText('SYNTHETIC_SECTION')).toBeVisible();
    expect(screen.getByText(unknownMessage)).toHaveAttribute('dir', 'auto');
    expect(screen.getByText(unknownAction)).toHaveAttribute('dir', 'auto');
    expect(screen.queryByText(c.alertAllergyCoverageMessage)).not.toBeInTheDocument();
  });

  it('keeps STOP and its original instructions visible when the case changes', () => {
    const stop = { ...allergyCoverage, severity: 'STOP', state: 'detected' as const, kind: 'contraindication' as const };
    const alerts = [alert('clear_within_coverage', 'CLEAR'), stop];
    const { rerender } = render(<FlowAlertList alerts={alerts} c={c}/>);
    const [first] = screen.getAllByTestId('flow-alert');
    expect(first).toHaveAttribute('data-severity', 'STOP');
    expect(within(first!).getByText('STOP · Bloqueo')).toBeVisible();
    expect(within(first!).getByText(stop.action)).toBeVisible();
    rerender(<FlowAlertList alerts={alerts} c={c} stale/>);
    expect(within(first!).getByText('STOP · Bloqueo')).toBeVisible();
    expect(within(first!).getByTestId('flow-alert-status')).toHaveTextContent(c.alertReevaluate);
    expect(within(first!).getByText(stop.action)).toBeVisible();
    expect(first).toHaveClass('text-danger');
  });

  it('explains the generic reconciliation action only for the exact canonical clear duplicate alert', () => {
    const copy = THERAPY_COPY.en;
    const canonical = { ...alert('clear_within_coverage', 'EXACT_MEDICATION_DUPLICATE'),
      message: copy.alertExactMedicationDuplicateMessage, action: copy.alertExactMedicationDuplicateAction };
    const alerts: FlowAlert[] = [
      canonical,
      { ...canonical, state: 'detected' },
      { ...canonical, severity: 'STOP' },
      { ...canonical, code: 'NEW_DUPLICATE_CODE' },
      { ...canonical, message: 'A new server duplicate-coverage condition.' },
      { ...canonical, action: 'A new server reconciliation action.' },
    ];
    render(<FlowAlertList alerts={alerts} c={copy}/>);
    const explanation = screen.getByText(copy.alertDuplicateClearActionContext);
    expect(explanation).toBeVisible();
    const explained = within(explanation.closest('li')!);
    expect(explained.getByText(copy.alertGeneralAction, { exact: false })).toBeVisible();
    expect(explained.getByText(canonical.message)).toBeVisible();
    expect(explained.getByText(canonical.action)).toBeVisible();
    for (const item of screen.getAllByTestId('flow-alert').filter(item => item !== explanation.closest('li'))) {
      expect(within(item).getByText(`${copy.alertAction}:`)).toBeVisible();
    }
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
    expect(wireValues(full.facts?.infusion_preparation)).toMatchObject({ drug: 'isoprenaline', amount_mg: 1, final_volume_ml: 100, product_verified: false });
  });
});

const INITIAL = (JSON.parse(readFileSync('../clinical/tests/fixtures/narrative-measurement-cases.json', 'utf8')) as { dose_initial: string[] }).dose_initial;
const recognized: TherapeuticFlow['recognized'] = {
  query: '', drug: null, age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false,
};

async function renderFlowResult(response: TherapeuticFlowResponse, language: keyof typeof THERAPY_COPY, weight_kg: number | null = null, years: number | null = null, onInfusion: (patch: InfusionPatch) => void = () => {}) {
  await i18n.changeLanguage(language);
  const result: FlowResult = {
    query: '', queryInput: '', response,
    request: { note: { encounter: { age: { years, months: null } } } as FlowResult['request']['note'], intent: {}, context: { weight_kg, allergies_reviewed: false } },
    snapshot: 'synthetic', selection: { label: '', module_id: null, selection: 'manual' },
  };
  const noop = () => {};
  render(<SettingsProvider><TherapeuticFlowPanel query="" onQuery={noop} canRun busy={false} onRun={noop}
    diagnosisStatus="established" onDiagnosisStatus={noop} prep={EMPTY_FLOW_PREP} onPrep={noop} prepVisible={false}
    onInfusion={onInfusion} result={result} stale={false} currentPlan={null} canApply applyReplaces={false} onApply={noop}/></SettingsProvider>);
  return within(screen.getByTestId('flow-result'));
}

describe('therapeutic flow result', () => {
  it.each(['es', 'en', 'pt', 'zh'] as const)('says in %s that a weight read from the text is not used until it is entered', async language => {
    const response: TherapeuticFlowResponse = { blocked: false, issues: [], plan: null, flow: { completeness: 'missing_data', recognized: { ...recognized, weight_kg: 72 } } };
    const read = await renderFlowResult(response, language);
    expect(read.getByTestId('flow-recognized')).toHaveTextContent(`72 (${THERAPY_COPY[language].flowWeightNotUsed})`);
    cleanup();
    const entered = await renderFlowResult(response, language, 72);
    expect(entered.getByTestId('flow-recognized')).not.toHaveTextContent(THERAPY_COPY[language].flowWeightNotUsed);
  });

  it.each(['es', 'en', 'pt', 'zh'] as const)('says in %s that an age read from the text is not used until it is entered', async language => {
    const response: TherapeuticFlowResponse = { blocked: false, issues: [], plan: null, flow: { completeness: 'missing_data', recognized: { ...recognized, age_years: 80 } } };
    const read = await renderFlowResult(response, language);
    expect(read.getByTestId('flow-recognized')).toHaveTextContent(THERAPY_COPY[language].flowAgeNotUsed);
    cleanup();
    const entered = await renderFlowResult(response, language, null, 80);
    expect(entered.getByTestId('flow-recognized')).not.toHaveTextContent(THERAPY_COPY[language].flowAgeNotUsed);
  });

  it.each(['es', 'en', 'pt', 'zh'] as const)('offers in %s the dose read from the text and sends it only when the physician confirms it', async language => {
    const onInfusion = vi.fn();
    const refused: TherapeuticFlowResponse = { blocked: true, issues: [{ code: 'FLOW_DOSE_CONFIRMATION_REQUIRED', severity: 'REVIEW', message: 'SYNTHETIC' }], plan: null, flow: { completeness: 'missing_data', recognized: { ...recognized, drug: 'isoprenaline', requested_dose_mcg_min: 10 }, dose_to_confirm: { value: 10, unit: 'microgram/min', origin: 'request_text' } } };
    const read = await renderFlowResult(refused, language, null, null, onInfusion);
    const box = within(read.getByTestId('flow-dose-confirm'));
    expect(box.getByText(THERAPY_COPY[language].flowDoseNotUsed)).toBeVisible();
    expect(onInfusion).not.toHaveBeenCalled();
    fireEvent.click(box.getByRole('button', { name: THERAPY_COPY[language].flowDoseConfirm.replace('{dose}', '10') }));
    expect(onInfusion).toHaveBeenCalledExactlyOnceWith({ dose_mcg_min: 10 });
    cleanup();
    // A dose that is written and not understood is asked for in the language of the screen, and none is offered.
    const unread = await renderFlowResult({ ...refused, issues: [{ code: 'FLOW_DOSE_REWRITE_REQUIRED', severity: 'REVIEW', message: 'SYNTHETIC' }], flow: { ...refused.flow, dose_to_confirm: undefined, recognized: { ...recognized, drug: 'isoprenaline' } } }, language);
    expect(unread.getByText(THERAPY_COPY[language].flowDoseRewrite)).toBeVisible();
    expect(unread.queryByTestId('flow-dose-confirm')).toBeNull();
    cleanup();
    // Any other refusal offers no dose, even with one recognised.
    const other = await renderFlowResult({ ...refused, issues: [{ code: 'OTHER', severity: 'STOP', message: 'SYNTHETIC' }] }, language);
    expect(other.queryByTestId('flow-dose-confirm')).toBeNull();
  });

  it.each(['es', 'en', 'pt', 'zh'] as const)('offers in %s the initial dose beside the whole request and says that it was not read from it', async language => {
    const c = THERAPY_COPY[language];
    for (const query of INITIAL) {
      const onInfusion = vi.fn();
      render(<DoseConfirmation dose={{ value: 5, unit: 'microgram/min', origin: 'emergency_initial' }} query={`${query},\n  BAV completo`} c={c} locale={language} disabled={false} onConfirm={onInfusion}/>);
      expect(screen.getByTestId('flow-dose-quote').textContent).toBe(`«${query}, BAV completo»`);
      const box = within(screen.getByTestId('flow-dose-confirm'));
      expect(box.getByText(c.flowDoseInitial.replace('{dose}', '5'))).toBeVisible();
      expect(box.queryByText(c.flowDoseNotUsed)).toBeNull();
      expect(onInfusion).not.toHaveBeenCalled();
      fireEvent.click(box.getByRole('button', { name: c.flowDoseConfirm.replace('{dose}', '5') }));
      expect(onInfusion).toHaveBeenCalledExactlyOnceWith(5);
      cleanup();
    }
  });

  it('announces a blocked result once and retains the original issues with their direction', async () => {
    const messages = ['ملاحظة اختبار رقم 12.\nراجع المرجع رقم 45.', 'Synthetic server issue: X-45.'];
    const flow = await renderFlowResult({
      blocked: true, issues: messages.map(message => ({ code: 'SYNTHETIC_ISSUE', severity: 'REVIEW', message })),
      plan: plan('x'), flow: { completeness: 'partial_coverage', recognized: { ...recognized, unknown_drug_request: true } },
    }, 'es');
    const block = flow.getByTestId('flow-blocking-issues');
    expect(flow.getAllByRole('alert')).toEqual([block]);
    expect(block).toHaveAttribute('aria-atomic', 'true');
    expect(within(block).getByRole('heading', { name: c.flowBlockingIssuesTitle })).toBeVisible();
    const issues = within(block).getAllByRole('listitem');
    expect(issues.map(issue => issue.textContent)).toEqual(messages);
    issues.forEach(issue => expect(issue).toHaveAttribute('dir', 'auto'));
    expect(flow.getByText(c.flowUnknownDrug)).toBeVisible();
    expect(flow.queryByRole('button', { name: c.flowApply })).not.toBeInTheDocument();
  });

  it.each([
    ['es', '1.234567 mg en 123.456789 mL de'],
    ['pt', '1.234567 mg em 123.456789 mL de'],
    ['en', '1.234567 mg in 123.456789 mL of'],
    ['zh', '1.234567 mg，123.456789 mL'],
  ] as const)('shows the returned preparation recipe and its full precision in %s', async (language, recipe) => {
    const copy = THERAPY_COPY[language];
    const diluent = 'محلول اصطناعي 12';
    const reference = 'منتج اصطناعي 45';
    const flow = await renderFlowResult({
      blocked: false, issues: [], plan: null,
      flow: { completeness: 'partial_coverage', recognized, infusion: {
        drug: 'isoprenaline', dose_mcg_min: 5, concentration_mcg_ml: 6, rate_ml_h: 7, weight_required: false, scope: 'SYNTHETIC_SCOPE',
        preparation: { drug: 'isoprenaline', amount_mg: 1.234567, final_volume_ml: 123.456789, diluent,
          product_reference: reference, product_verified: true, compatibility_verified: false },
      } },
    }, language);
    const infusion = within(flow.getByTestId('flow-infusion'));
    const preparation = infusion.getByText(text => text.startsWith(copy.infusionPreparation));
    expect(preparation).toHaveTextContent(`${recipe} ${diluent} · ${reference}`);
    for (const rawValue of [diluent, reference]) {
      const field = infusion.getByText(rawValue, { selector: 'span' });
      expect(field).toBeVisible();
      expect(field).toHaveAttribute('dir', 'auto');
      expect(field).toHaveClass('[unicode-bidi:isolate]');
    }
    expect(preparation).toHaveTextContent(copy.prepVerifiedYes);
    expect(preparation).toHaveTextContent(copy.prepCompatNo);
    expect(flow.queryByTestId('flow-blocking-issues')).not.toBeInTheDocument();
  });
});

const proposal = {
  drug: 'isoprenaline', dose_unit: 'microgram/min', initial_dose_mcg_min: 5, dose_mcg_min: 5, amount_mg: 1, base_amount_mg: 1, concentration_multiplier: 1, selected_final_volume_ml: null,
  options: [{ final_volume_ml: 100, rate_ml_h: 30, concentration_mcg_ml: 10 }, { final_volume_ml: 250, rate_ml_h: 75, concentration_mcg_ml: 4 }],
  ampoule_message: 'synthetic ampoule message', owner_decision: { id: 'OD-SYN', version: '1' }, operational_preparation_confirmed: false,
} as unknown as NonNullable<TherapeuticFlow['infusion_proposal']>;

describe('infusion proposal and recorded tests', () => {
  it('N6: explicit zero dose reaches the unchanged nonnegative server contract, while negative remains blocked',()=>{
    const changes:unknown[]=[];render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch=>changes.push(patch)}/>);
    fireEvent.change(screen.getByLabelText(c.infusionDoseInput),{target:{value:'0'}});expect(screen.getByRole('button',{name:c.infusionApplyInputs})).toBeEnabled();fireEvent.click(screen.getByRole('button',{name:c.infusionApplyInputs}));expect(wireValues(changes)[0]).toMatchObject({dose_mcg_min:0});
    fireEvent.change(screen.getByLabelText(c.infusionDoseInput),{target:{value:'-1'}});expect(screen.getByRole('button',{name:c.infusionApplyInputs})).toBeDisabled();
  });

  it('shows the service values without computing a rate and asks for a volume', () => {
    const changes: unknown[] = [];
    render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch => changes.push(patch)} />);
    expect(screen.getByTestId('flow-infusion-proposal').textContent).toContain('30 mL/h');
    expect(screen.getByTestId('flow-infusion-not-evaluable')).toBeTruthy();
    expect(screen.getByText(c.infusionChooseVolume)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^100 mL/ }));
    expect(wireValues(changes)).toEqual([{ final_volume_ml: 100 }]);
  });

  it('offers x1, x2 and x4 from an explicit base amount and never sends a computed amount', () => {
    const changes: unknown[] = [];
    render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch => changes.push(patch)} />);
    const group = screen.getByTestId('flow-infusion-multiplier');
    expect(within(group).getAllByRole('button').map(b => b.textContent)).toEqual(['×1', '×2', '×4']);
    fireEvent.click(within(group).getByRole('button', { name: '×4' }));
    expect(wireValues(changes)).toEqual([{ base_amount_mg: 1, concentration_multiplier: 4 }]);
  });

  it('merges multiplier and explicit amount patches without conflicting fields', () => {
    expect(mergeInfusionPatch({ amount_mg: 2, dose_mcg_min: 5 }, { base_amount_mg: 1, concentration_multiplier: 2 })).toEqual({ base_amount_mg: 1, concentration_multiplier: 2, dose_mcg_min: 5 });
    expect(mergeInfusionPatch({ base_amount_mg: 1, concentration_multiplier: 4 }, { amount_mg: 3 })).toEqual({ amount_mg: 3 });
    expect(mergeInfusionPatch({ final_volume_ml: 100, base_amount_mg: 1, concentration_multiplier: 2 }, { dose_mcg_min: 6 })).toEqual({ final_volume_ml: 100, base_amount_mg: 1, concentration_multiplier: 2, dose_mcg_min: 6 });
  });

  it('blocks a negative or non-numeric dose, amount or custom volume', () => {
    const changes: unknown[] = [];
    render(<InfusionProposal proposal={proposal} c={c} locale="es" busy={false} onChange={patch => changes.push(patch)} />);
    const [dose, amount, custom] = screen.getAllByRole('textbox') as HTMLInputElement[];
    fireEvent.change(dose as HTMLInputElement, { target: { value: '-1' } });
    fireEvent.change(amount as HTMLInputElement, { target: { value: 'x' } });
    fireEvent.change(custom as HTMLInputElement, { target: { value: '-3' } });
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('button', { name: c.infusionUseCustom }).hasAttribute('disabled')).toBe(true);
    expect(wireValues(changes)).toEqual([]);
    fireEvent.change(custom as HTMLInputElement, { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: c.infusionUseCustom }));
    expect(wireValues(changes)).toEqual([{ final_volume_ml: 150 }]);
  });

  it('renders registered tests as recorded, without reinterpretation', () => {
    const { container, rerender } = render(<FlowTests tests={[]} c={c} />);
    expect(container.firstChild).toBeNull();
    rerender(<FlowTests c={c} tests={[{ bucket: 'ecg', index: 0, kind: 'ECG', time_label: '10:00', provenance: 'manual', source_reference: 'doc-1', review_state: 'recorded_acceptance',
      content: { official_report: 'official', ai_interpretation: 'ai', findings: 'findings', impression: 'impression', limitations: ['limit one'] } } as unknown as NonNullable<TherapeuticFlow['tests']>[number]]} />);
    const item = screen.getByTestId('flow-test');
    expect(item.getAttribute('data-review-state')).toBe('recorded_acceptance');
    for (const original of ['ECG', 'manual', 'doc-1', 'official', 'ai', 'findings', 'impression', 'limit one']) {
      expect(within(item).getByText(original)).toBeVisible();
    }
    for (const original of ['official', 'ai', 'findings', 'impression', 'limit one']) {
      expect(within(item).getByText(original)).toHaveAttribute('dir', 'auto');
    }
    expect(within(item).getByText(c.testsRecordedAcceptance)).toBeVisible();
    expect(item).toHaveTextContent(c.testsNumericNotPerformed);
    expect(item).toHaveTextContent(c.testsNotFinalAttestation);
  });

  it('labels known test metadata while showing the actual review state and raw report fields', () => {
    const original = 'Informe sintético en el idioma de origen.';
    const aiText = 'AI text left as received.';
    const registeredTest = {
      bucket: 'other', index: 0, kind: 'other_image', provenance: 'clinician_entry',
      source_reference: 'reference-' + 'a'.repeat(160), time_label: '10:00',
      review_state: 'pending_review', numeric_extraction: 'not_performed', final_note_attestation: false,
      content: { official_report: original, ai_interpretation: aiText, findings: null, impression: null, limitations: [] },
    } satisfies NonNullable<TherapeuticFlow['tests']>[number];
    const { rerender } = render(<FlowTests c={c} tests={[registeredTest]}/>);
    const item = screen.getByTestId('flow-test');
    expect(item).toHaveAttribute('data-kind', 'other_image');
    expect(item).toHaveAttribute('data-provenance', 'clinician_entry');
    for (const text of ['Otra imagen', 'Anotado por el médico', registeredTest.source_reference, original, aiText, c.testsPendingReview]) {
      expect(within(item).getByText(text)).toBeVisible();
    }
    rerender(<FlowTests c={c} tests={[{ ...registeredTest, kind: 'calculated_result', review_state: 'recorded_calculation' }]}/>);
    expect(within(item).getByText('Resultado calculado')).toBeVisible();
    expect(within(item).getByText('Cálculo registrado')).toBeVisible();
    expect(within(item).queryByText(c.testsPendingReview)).not.toBeInTheDocument();
    expect(item).toHaveTextContent(c.testsNumericNotPerformed);
    expect(item).toHaveTextContent(c.testsNotFinalAttestation);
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
