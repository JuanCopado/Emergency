import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { TherapeuticFlowRequest } from '../clinical-note/types';
import { renderAt } from './render';
import { syntheticTherapeuticPlan, syntheticTherapeuticReview } from './fixtures/therapeuticPlan';

const c = THERAPY_COPY.es;
const FINAL_PLAN = 'SYNTHETIC_DECISION_REVISADA\nConservar literalmente: NO ejecutar opción ficticia.';

function change(label: string, value: string) {
  fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } });
}
function tab(id: string) { fireEvent.click(screen.getByTestId(`note-tab-${id}`)); }
function generated(request: TherapeuticFlowRequest) {
  const diagnosis = request.intent.diagnosis;
  return {
    blocked: false, issues: [], context_note: request.note,
    plan: syntheticTherapeuticPlan(request.note, {
      label: diagnosis?.label ?? '', module_id: diagnosis?.module_id ?? null, selection: 'manual',
    }, request.context),
    flow: { completeness: 'partial_coverage' as const, recognized: { query: '', drug: null, age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false } },
  };
}

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [] });
  vi.spyOn(api, 'generateTherapeuticFlow').mockImplementation(async request => generated(request));
  vi.spyOn(api, 'validateTherapeuticPlan').mockResolvedValue({ blocked: false, issues: [], review: syntheticTherapeuticReview() });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function reviewedPlan() {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
  tab('history');
  change('Edad', '44');
  change('Motivo de consulta', 'SYNTHETIC_CASE');
  tab('plan');
  change(c.diagnosis, 'SYNTHETIC_DIAGNOSIS');
  change(c.weight, '70');
  for (const label of [c.allergies, c.privacy]) fireEvent.click(screen.getByRole('checkbox', { name: label }));
  fireEvent.click(screen.getByRole('button', { name: c.suggest }));
  await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
  for (const label of [c.individualized, c.safety]) fireEvent.click(screen.getByRole('checkbox', { name: label }));
  fireEvent.click(screen.getByRole('button', { name: c.validate }));
  await screen.findByRole('button', { name: c.validated });
  tab('text');
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: `Plan:\n${FINAL_PLAN}` } });
  tab('plan');
  expect(screen.getByTestId('therapy-review-state')).toHaveTextContent(c.reviewed);
}

function transfer(field = 'medications') {
  fireEvent.change(screen.getByTestId('final-plan-target'), { target: { value: field } });
  fireEvent.click(screen.getByTestId('final-plan-apply'));
}

function expectExportNeedsReview() {
  tab('export');
  expect(screen.getByRole('checkbox', { name: /El médico ha revisado y valida/ })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  tab('plan');
  expect(screen.getByRole('checkbox', { name: c.individualized })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: c.safety })).not.toBeChecked();
}

describe('independent final-plan transfer regressions', () => {
  it('requires a chosen destination, preserves the full text and invalidates the old review even after undo', async () => {
    await reviewedPlan();
    expect(screen.getByTestId('final-plan-apply')).toBeDisabled();
    transfer();
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue(FINAL_PLAN);
    expect(screen.getByRole('textbox', { name: c.disposition })).toHaveValue('SYNTHETIC_DISPOSITION');
    // A repeated click must not replace the original undo snapshot with a no-op.
    fireEvent.click(screen.getByTestId('final-plan-apply'));
    expectExportNeedsReview();
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
    expectExportNeedsReview();
    expect(api.validateTherapeuticPlan).toHaveBeenCalledTimes(1);
  });

  it.each(['SYNTHETIC_CORRECTION_AFTER_TRANSFER', ''])('preserves a later destination edit on undo, including an intentional deletion: %j', async correction => {
    await reviewedPlan();
    transfer('disposition');
    const edit = screen.getByRole('button', { name: c.edit });
    if (!edit.hasAttribute('disabled')) fireEvent.click(edit);
    change(c.disposition, correction);
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByRole('textbox', { name: c.disposition })).toHaveValue(correction);
    tab('export');
    expect(screen.getByTestId('final-text-export-notice')).toHaveTextContent('Plan');
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  });

  it('keeps the previous transferred text when the source changes and makes that difference visible again', async () => {
    await reviewedPlan();
    transfer();
    tab('text');
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Plan:\nSYNTHETIC_NEW_FINAL_DECISION' } });
    tab('export');
    expect(screen.getByTestId('final-text-export-notice')).toHaveTextContent('Plan');
    tab('plan');
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue(FINAL_PLAN);
    expect(screen.getByTestId('final-plan-source')).toHaveTextContent('SYNTHETIC_NEW_FINAL_DECISION');
    expect(screen.getByTestId('final-plan-apply')).toBeDisabled();
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
    transfer();
    await waitFor(() => expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue('SYNTHETIC_NEW_FINAL_DECISION'));
    expectExportNeedsReview();
  });

  it('requires undo before a second destination so the first transfer is neither duplicated nor forgotten', async () => {
    await reviewedPlan();
    transfer('medications');
    transfer('disposition');
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue(FINAL_PLAN);
    expect(screen.getByRole('textbox', { name: c.disposition })).toHaveValue('SYNTHETIC_DISPOSITION');
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
    transfer('disposition');
    expect(screen.getByRole('textbox', { name: c.disposition })).toHaveValue(FINAL_PLAN);
    expect(screen.getByRole('textbox', { name: c.medications })).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
  });
});
