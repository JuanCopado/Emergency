import { act, render, screen, waitFor } from '@testing-library/react';
import { rememberFastText } from '../lib/caseMemory';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import Fast from '../pages/Fast';
import * as api from '../clinical-note/api';
import type { TherapeuticFlowResponse } from '../clinical-note/types';

// A plain function, not vi.fn: the spy would report a deliberately rejected promise as an unhandled rejection.
type Flow = typeof api.generateTherapeuticFlow;
const calls: Parameters<Flow>[0][] = [];
let behaviour: () => Promise<TherapeuticFlowResponse> = () => Promise.reject(new Error('unset'));
vi.mock('../clinical-note/api', async importOriginal => ({ ...(await importOriginal<typeof api>()), generateTherapeuticFlow: (request: Parameters<Flow>[0]) => { calls.push(request); return behaviour(); } }));
const generate = { resolves: (value: TherapeuticFlowResponse) => { behaviour = () => Promise.resolve(value); }, fails: () => { behaviour = () => Promise.reject(new Error('offline')); } };

const proposal = {
  drug: 'isoprenaline', dose_unit: 'microgram/min', initial_dose_mcg_min: 5, dose_mcg_min: 5, amount_mg: 1, base_amount_mg: 1, concentration_multiplier: 1, selected_final_volume_ml: null,
  options: [{ final_volume_ml: 100, concentration_mcg_ml: 10, rate_ml_h: 30, base_concentration_mcg_ml: 10, base_rate_ml_h: 30 }],
  ampoule_message: 'SYNTHETIC_AMPOULE', owner_decision: { id: 'OD', version: 1 },
};
const ok = { blocked: false, issues: [], plan: null, flow: { completeness: 'missing_data', missing: [{ code: 'M', field: 'allergies', message: 'SYNTHETIC_MISSING' }], alerts: [{ code: 'ALLERGY_COVERAGE', state: 'not_evaluable', severity: 'WARN', affected: 'x', message: 'SYNTHETIC_ALERT', action: 'act', source_refs: [] }], infusion_proposal: proposal } } as unknown as TherapeuticFlowResponse;
const blocked = { blocked: true, issues: [{ severity: 'STOP', code: 'FLOW_DIAGNOSIS_REQUIRED', message: 'SYNTHETIC_BLOCK' }], plan: null, flow: { completeness: 'missing_data' } } as unknown as TherapeuticFlowResponse;

async function open(q: string) {
  await i18n.changeLanguage('es');
  rememberFastText(q);
  render(<MemoryRouter initialEntries={['/fast']}><Routes><Route path="/fast" element={<Fast />} /><Route path="*" element={<div />} /></Routes></MemoryRouter>);
}

describe('FAST direct engine response', () => {
  beforeEach(() => { calls.length = 0; rememberFastText(''); });

  it('does not query the engine until privacy is confirmed, and sends no dose, weight or diagnosis of its own', async () => {
    generate.resolves(ok);
    const user = userEvent.setup();
    await open('perfusión de isoprenalina, BAV completo, 80 años');
    const run = screen.getByTestId('fast-engine-run') as HTMLButtonElement;
    expect(run.disabled).toBe(true);
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(run);
    await waitFor(() => expect(screen.getByTestId('fast-engine-result')).toBeTruthy());
    const request = calls[0]!;
    expect(request.intent).toEqual({ query: 'perfusión de isoprenalina, BAV completo, 80 años' });
    // Neither the age: it is offered and waits for its own confirmation.
    expect(request.note.encounter.age.years).toBeNull();
    expect(request.context).toEqual({ weight_kg: null, allergies_reviewed: false });
    expect(request.facts).toEqual({ allergy_status: 'unknown', medication_status: 'unknown' });
    const proposalView = screen.getByTestId('fast-engine-proposal');
    expect(proposalView.textContent).toContain('30');
    expect(proposalView.textContent).toContain('SYNTHETIC_AMPOULE');
    expect(screen.getByText('SYNTHETIC_MISSING')).toBeTruthy();
    expect(screen.getByText('SYNTHETIC_ALERT')).toBeTruthy();
    expect((screen.getByTestId('fast-engine-continue') as HTMLAnchorElement).getAttribute('href')).toBe('/clinical-note?tab=plan');
  });

  it('shows the coded block and no proposal when the service refuses', async () => {
    generate.resolves(blocked);
    const user = userEvent.setup();
    await open('perfusión de isoprenalina');
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-engine-run'));
    await waitFor(() => expect(screen.getByTestId('fast-engine-blocked')).toBeTruthy());
    expect(screen.getByTestId('fast-engine-blocked').textContent).toContain('FLOW_DIAGNOSIS_REQUIRED');
    expect(screen.queryByTestId('fast-engine-proposal')).toBeNull();
    expect(screen.queryByTestId('fast-engine-continue')).toBeNull();
    // The age, weight and allergies read from the text are not lost when the engine refuses: the note opens with them, without a proposal.
    expect((screen.getByTestId('fast-engine-open-note') as HTMLAnchorElement).getAttribute('href')).toBe('/clinical-note?tab=plan');
  });

  const WITH_WEIGHT = 'perfusión de isoprenalina, BAV completo, 80 años, 72 kg';
  it('withdraws the answer requested with a weight as soon as that weight is withdrawn', async () => {
    generate.resolves(ok);
    const user = userEvent.setup();
    await open(WITH_WEIGHT);
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    await user.click(screen.getByTestId('fast-engine-run'));
    await waitFor(() => expect(screen.getByTestId('fast-engine-result')).toBeTruthy());
    expect(calls[0]!.context.weight_kg).toBe(72);
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
    await user.click(screen.getByTestId('fast-engine-run'));
    await waitFor(() => expect(screen.getByTestId('fast-engine-result')).toBeTruthy());
    expect(calls[1]!.context.weight_kg).toBeNull();
    // Confirming one afterwards does not present the answer obtained without it as its own.
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
  });

  it('discards an answer that arrives after its weight was withdrawn, or after a change of language', async () => {
    let deliver: (value: TherapeuticFlowResponse) => void = () => undefined;
    behaviour = () => new Promise(resolve => { deliver = resolve; });
    const user = userEvent.setup();
    await open(WITH_WEIGHT);
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    await user.click(screen.getByTestId('fast-engine-run'));
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    await act(async () => { deliver(ok); });
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    await user.click(screen.getByTestId('fast-engine-run'));
    await act(async () => { deliver(ok); });
    expect(screen.getByTestId('fast-engine-result')).toBeTruthy();
    await act(async () => { await i18n.changeLanguage('pt'); });
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
  });

  it('sends the age only while it is confirmed and withdraws the answer when that changes', async () => {
    generate.resolves(ok);
    const user = userEvent.setup();
    await open('perfusión de isoprenalina, BAV completo, 80 años');
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-age-confirm'));
    await user.click(screen.getByTestId('fast-engine-run'));
    await waitFor(() => expect(screen.getByTestId('fast-engine-result')).toBeTruthy());
    expect(calls[0]!.note.encounter.age.years).toBe(80);
    await user.click(screen.getByTestId('fast-age-confirm'));
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
    await user.click(screen.getByTestId('fast-age-confirm'));
    await user.click(screen.getByTestId('fast-engine-run'));
    await waitFor(() => expect(screen.getByTestId('fast-engine-result')).toBeTruthy());
    await act(async () => { await i18n.changeLanguage('pt'); });
    expect((screen.getByTestId('fast-age-confirm') as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
  });

  it('a dose read by the engine is sent only after its button, and is dropped by an edit or a change of language', async () => {
    const asks = { blocked: true, issues: [{ severity: 'REVIEW', code: 'FLOW_DOSE_CONFIRMATION_REQUIRED', message: 'SYNTHETIC_DOSE' }], plan: null, flow: { completeness: 'missing_data', recognized: { requested_dose_mcg_min: 10 }, dose_to_confirm: { value: 10, unit: 'microgram/min', origin: 'request_text' } } } as unknown as TherapeuticFlowResponse;
    generate.resolves(asks);
    const user = userEvent.setup();
    await open('isoprenalina 10 mcg/min, BAV completo');
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-engine-run'));
    const confirm = await screen.findByRole('button', { name: 'Confirmo isoprenalina 10 mcg/min' });
    expect(calls[0]!.facts).not.toHaveProperty('infusion_proposal');
    expect(screen.getByTestId('flow-dose-quote').textContent).toBe('«isoprenalina 10 mcg/min, BAV completo»');
    expect(screen.queryByTestId('fast-engine-proposal')).toBeNull();
    generate.resolves(ok);
    await user.click(confirm);
    await waitFor(() => expect(screen.getByTestId('fast-engine-proposal')).toBeTruthy());
    expect(calls[1]!.facts).toMatchObject({ infusion_proposal: { dose_mcg_min: 10 } });
    await act(async () => { await i18n.changeLanguage('en'); });
    expect(screen.queryByTestId('fast-engine-result')).toBeNull();
    await user.click(screen.getByTestId('fast-engine-run'));
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]!.facts).not.toHaveProperty('infusion_proposal');
  });

  it.each(['isoprenalina por kg, BAV completo', 'isoprenalina según peso, BAV completo', 'isoprenalina una ampolla, BAV completo'])('the initial dose is offered for «%s» and sent only after its button', async text => {
    generate.resolves({ blocked: true, issues: [{ severity: 'REVIEW', code: 'FLOW_DOSE_CONFIRMATION_REQUIRED', message: 'SYNTHETIC_DOSE' }], plan: null, flow: { completeness: 'missing_data', recognized: { requested_dose_mcg_min: null }, dose_to_confirm: { value: 5, unit: 'microgram/min', origin: 'emergency_initial' } } } as unknown as TherapeuticFlowResponse);
    const user = userEvent.setup();
    await open(text);
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-engine-run'));
    const confirm = await screen.findByRole('button', { name: 'Confirmo isoprenalina 5 mcg/min' });
    expect(screen.getByTestId('flow-dose-quote').textContent).toBe(`«${text}»`);
    expect(screen.getByTestId('flow-dose-confirm').textContent).toMatch(/5 mcg\/min es la dosis inicial fija de Emergency, no leída del texto/);
    expect(screen.queryByTestId('fast-engine-proposal')).toBeNull();
    expect(calls[0]!.facts).not.toHaveProperty('infusion_proposal');
    generate.resolves(ok);
    await user.click(confirm);
    await waitFor(() => expect(screen.getByTestId('fast-engine-proposal')).toBeTruthy());
    expect(calls[1]!.facts).toMatchObject({ infusion_proposal: { dose_mcg_min: 5 } });
  });

  it('asks in the language of the screen for a dose that the engine does not understand', async () => {
    generate.resolves({ blocked: true, issues: [{ severity: 'REVIEW', code: 'FLOW_DOSE_REWRITE_REQUIRED', message: 'SYNTHETIC_REWRITE' }], plan: null, flow: { completeness: 'missing_data' } } as unknown as TherapeuticFlowResponse);
    const user = userEvent.setup();
    await open('isoprenalina diez mcg/min, BAV completo');
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-engine-run'));
    expect((await screen.findByTestId('fast-engine-blocked')).textContent).toMatch(/Escribe la dosis/);
    expect(screen.queryByTestId('flow-dose-confirm')).toBeNull();
    expect(screen.queryByTestId('fast-engine-proposal')).toBeNull();
  });

  it('asks to write a weight that is not read, offers none, and says it in the language of the screen', async () => {
    generate.resolves({ blocked: true, issues: [{ severity: 'REVIEW', code: 'FLOW_WEIGHT_REWRITE_REQUIRED', message: 'SYNTHETIC_REWRITE' }], plan: null, flow: { completeness: 'missing_data' } } as unknown as TherapeuticFlowResponse);
    const user = userEvent.setup();
    await open('EAP. Peso 72; 5 kg');
    expect(screen.getByTestId('fast-weight-rewrite').textContent).toMatch(/Escríbelo completo/);
    expect(screen.queryByTestId('fast-weight')).toBeNull();
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-engine-run'));
    expect((await screen.findByTestId('fast-engine-blocked')).textContent).toMatch(/Escríbelo completo/);
  });

  it('shows no proposal when the service cannot be reached', async () => {
    generate.fails();
    const user = userEvent.setup();
    await open('perfusión de isoprenalina, BAV completo, 80 años');
    await user.click(screen.getByTestId('fast-privacy'));
    await user.click(screen.getByTestId('fast-engine-run'));
    expect(await screen.findByText(/No se pudo consultar al motor/)).toBeTruthy();
    expect(screen.queryByTestId('fast-engine-proposal')).toBeNull();
  });
});
