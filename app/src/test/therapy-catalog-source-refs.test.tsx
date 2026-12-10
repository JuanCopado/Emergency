import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { TherapeuticFlowRequest, TherapySelection } from '../clinical-note/types';
import { renderAt } from './render';
import { syntheticTherapeuticPlan, syntheticTherapeuticReview } from './fixtures/therapeuticPlan';

// Manual (joint) plan: source_refs may carry server-verified catalog citations (not canonical modules). They are shown
// with their catalog path and are never linked as /clinical/<module>. Fictitious data.
const CATALOG = { module_id: 'frequent/atsAbx', path: 'app/src/treatment-plans/frequentEvidence.json', sha256: 'a'.repeat(64), language: 'original' };

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [{ id: 'synthetic-module', title: 'SYNTHETIC_REFERENCE', populations: ['adult','pediatric'], source_language: 'original' }] });
  vi.spyOn(api, 'generateTherapeuticFlow').mockImplementation(async (request: TherapeuticFlowRequest) => {
    const selection: TherapySelection = { label: request.intent.diagnosis?.label ?? '', module_id: request.intent.diagnosis?.module_id ?? null, selection: 'manual' };
    const plan = syntheticTherapeuticPlan(request.note, selection, request.context);
    return { blocked: false, issues: [], plan: { ...plan, source_refs: [...plan.source_refs, CATALOG] },
      flow: { completeness: 'partial_coverage', recognized: { query: '', drug: null, age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false } },
      context_note: request.note };
  });
  vi.spyOn(api, 'validateTherapeuticPlan').mockResolvedValue({ blocked: false, issues: [], review: syntheticTherapeuticReview() });
  vi.spyOn(api, 'preflightClinicalNote').mockResolvedValue({ blocked: false, findings: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('lists a catalog citation with its path and links only the canonical module', async () => {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'es');
  fireEvent.click(screen.getByTestId('note-tab-history'));
  change('Edad', '44'); change('Motivo de consulta', 'SYNTHETIC_CASE');
  fireEvent.click(screen.getByTestId('note-tab-plan'));
  await screen.findByRole('option', { name: 'SYNTHETIC_REFERENCE' });
  change('Diagnóstico o patología', 'SYNTHETIC_DIAGNOSIS'); change('Referencia clínica', 'synthetic-module'); change('Peso (kg)', '70');
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.allergies }));
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.privacy }));
  fireEvent.click(screen.getByRole('button', { name: 'Preparar pauta' }));
  await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
  expect(screen.getByRole('link', { name: 'synthetic-module' }).getAttribute('href')).toBe('/clinical/synthetic-module');
  expect(screen.queryByRole('link', { name: 'frequent/atsAbx' })).toBeNull();
  expect(screen.getAllByText('frequent/atsAbx').length).toBeGreaterThan(0);
  expect(screen.getByText('app/src/treatment-plans/frequentEvidence.json')).toBeTruthy();
});
