import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import { clearCalculations, rememberCalculation } from '../lib/caseMemory';
import type { TherapeuticFlowRequest, TherapeuticFlowResponse, TherapySelection } from '../clinical-note/types';
import { renderAt } from './render';
import { syntheticTherapeuticPlan } from './fixtures/therapeuticPlan';

function flowResponse(request: TherapeuticFlowRequest): TherapeuticFlowResponse {
  const diagnosis = request.intent.diagnosis;
  const selection: TherapySelection = { label: diagnosis?.label ?? '', module_id: diagnosis?.module_id ?? null, selection: 'manual' };
  return {
    blocked: false, issues: [], plan: syntheticTherapeuticPlan(request.note, selection, request.context),
    flow: { completeness: 'partial_coverage', recognized: { query: '', drug: null, age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false } },
    context_note: request.note,
  };
}
beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); clearCalculations();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [{ id: 'synthetic-module', title: 'SYNTHETIC_REFERENCE', populations: ['adult', 'pediatric'], source_language: 'original' }] });
  vi.spyOn(api, 'generateTherapeuticFlow').mockImplementation(async request => flowResponse(request));
  vi.spyOn(api, 'preflightClinicalNote').mockResolvedValue({ blocked: false, findings: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); clearCalculations(); });

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tab = (name: string) => fireEvent.click(screen.getByTestId(`note-tab-${name}`));
const carry = () => rememberCalculation({ source: 'formula', id: 'cockcroft-gault', name: 'Cockcroft-Gault CrCl', value: 64.8, unit: 'mL/min', inputs: { Scr: 1.2, age: 70, weight_kg: 80, sex: 'male' }, revision: 'rev-synthetic' });

async function prepare() {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
  tab('history');
  change('Edad', '70'); change('Motivo de consulta', 'SYNTHETIC_CASE');
  tab('plan');
  await screen.findByRole('option', { name: 'SYNTHETIC_REFERENCE' });
  change('Diagnóstico o patología', 'SYNTHETIC_DIAGNOSIS'); change('Referencia clínica', 'synthetic-module'); change('Peso (kg)', '80');
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.allergies }));
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.privacy }));
}

it('sends a calculation carried from FAST to the treatment flow as a sourced parameter, apart from TESTS', async () => {
  carry();
  await prepare();
  fireEvent.click(screen.getByRole('button', { name: 'Preparar pauta' }));
  await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
  const parameters = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0].facts?.parameters;
  expect(Object.keys(parameters ?? {})).toEqual(['fast_cockcroft_gault']);
  expect(parameters?.['fast_cockcroft_gault']).toMatchObject({ state: 'confirmed', value: 64.8, unit: 'mL/min' });
  expect(parameters?.['fast_cockcroft_gault']?.source).toContain('rev-synthetic');
});

it('sends no parameter when nothing was carried', async () => {
  await prepare();
  fireEvent.click(screen.getByRole('button', { name: 'Preparar pauta' }));
  await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
  expect(vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0].facts?.parameters).toBeUndefined();
});

it('lists the carried calculation in TESTS and stops sending it once removed', async () => {
  carry();
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
  tab('mcdt');
  const panel = await screen.findByTestId('fast-calculations');
  expect(within(panel).getByTestId('fast-calculation-cockcroft-gault').textContent).toContain('Cockcroft-Gault CrCl');
  fireEvent.click(within(panel).getByRole('button', { name: 'Quitar' }));
  expect(screen.queryByTestId('fast-calculations')).toBeNull();
});
