import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Link, MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import App from '../App';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import Home from '../pages/Home';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import { THERAPEUTIC_SECTION_KEYS } from '../clinical-note/therapeuticReview';
import type { TherapeuticFlowRequest, TherapeuticFlowResponse, TherapySelection } from '../clinical-note/types';
import { syntheticTherapeuticPlan, syntheticTherapeuticReview } from './fixtures/therapeuticPlan';
import { renderAt } from './render';

const routes = [
  { path: '/', element: <Home/> },
  { path: '/clinical-note', element: <><Link to="/">SYNTHETIC_HOME</Link><ClinicalNote/></> },
];
function tab(name: string) { fireEvent.click(screen.getByTestId(`note-tab-${name}`)); }
function change(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
function RouteObserver() {
  const navigate = useNavigate();
  const location = useLocation();
  return <button type="button" data-testid="reference-route" onClick={() => navigate(-1)}>{location.pathname}</button>;
}
async function preparePlan() {
  const c = THERAPY_COPY.es;
  await screen.findByRole('option', { name: 'SYNTHETIC_REFERENCE' });
  change('Edad', '44'); change(c.diagnosis, 'SYNTHETIC_ESTABLISHED');
  change(c.module, 'synthetic-module'); change(c.weight, '70');
  fireEvent.click(screen.getByRole('radio', { name: c.statusEstablished }));
  fireEvent.click(screen.getByRole('checkbox', { name: c.privacy }));
  fireEvent.click(screen.getByRole('button', { name: c.suggest }));
  await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
}
/** Synthetic backend answer for the flow endpoint: the plan from the request, and the normalised note it was built on. */
function flowResponse(request: TherapeuticFlowRequest): TherapeuticFlowResponse {
  const diagnosis = request.intent.diagnosis;
  const selection: TherapySelection = { label: diagnosis?.label ?? '', module_id: diagnosis?.module_id ?? null, selection: diagnosis?.origin === 'episode' ? 'diagnostic' : 'manual' };
  return {
    blocked: false, issues: [], plan: syntheticTherapeuticPlan(request.note, selection, request.context),
    flow: { completeness: 'partial_coverage', recognized: { query: '', drug: null, age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false } },
    context_note: request.note,
  };
}

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [{ id: 'synthetic-module', title: 'SYNTHETIC_REFERENCE', populations: ['adult'], source_language: 'original' }] });
  vi.spyOn(api, 'generateTherapeuticFlow').mockImplementation(async request => flowResponse(request));
  vi.spyOn(api, 'validateTherapeuticPlan').mockResolvedValue({ blocked: false, issues: [], review: syntheticTherapeuticReview() });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Existing TREATMENT panel entry and scope', () => {
  it('keeps discharge edits in the episode and offers the existing export', async () => {
    await renderAt('/clinical-note', routes, 'es');
    tab('history');
    change('Motivo de consulta', 'SYNTHETIC_COMPLAINT');
    tab('discharge');
    expect(screen.getByRole('button', { name: 'Copiar datos revisados de la nota' })).toBeDisabled();
    change('Informe de alta', 'SYNTHETIC_COMPLAINT');
    change('Instrucciones para el paciente', 'SYNTHETIC_PATIENT_TEXT');
    tab('history');
    tab('discharge');
    expect(screen.getByLabelText('Instrucciones para el paciente')).toHaveValue('SYNTHETIC_PATIENT_TEXT');
    fireEvent.click(screen.getByRole('button', { name: 'Revisar y exportar' }));
    expect(screen.getByTestId('note-tab-export')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  });
  it('prepares the professional report from reviewed data without carrying episode treatment or touching the patient instructions', async () => {
    await renderAt('/clinical-note', routes, 'es');
    tab('history');
    change('Motivo de consulta', 'SYNTHETIC_COMPLAINT');
    change('Historia de la enfermedad actual', 'SYNTHETIC_HPI');
    tab('export');
    fireEvent.click(screen.getByLabelText('El médico ha revisado y valida el contenido clínico actual.'));
    tab('discharge');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar datos revisados de la nota' }));
    const report = screen.getByLabelText('Informe de alta') as HTMLTextAreaElement;
    expect(report.value).toBe('Motivo de consulta\nSYNTHETIC_COMPLAINT\n\nEnfermedad actual\nSYNTHETIC_HPI');
    expect((screen.getByLabelText('Instrucciones para el paciente') as HTMLTextAreaElement).value).toBe('');
    expect((screen.getByLabelText('Tratamiento al alta') as HTMLTextAreaElement).value).toBe('');
    // A report the physician already wrote is never overwritten.
    change('Informe de alta', 'SYNTHETIC_OWN_REPORT');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar datos revisados de la nota' }));
    expect(report.value).toBe('SYNTHETIC_OWN_REPORT');
  });
  it.each(['es', 'pt', 'en', 'zh'] as const)('opens the single existing panel from Home in %s without generating a plan', async language => {
    await renderAt('/', routes, language);
    const copy = THERAPY_COPY[language];
    const link = screen.getByRole('link', { name: copy.navigationTreatment });
    expect(link).toHaveAttribute('href', '/clinical-note#treatment');
    fireEvent.click(link);
    expect(await screen.findByTestId('therapeutic-plan-panel')).toBeInTheDocument();
    expect(screen.getAllByTestId('therapeutic-plan-panel')).toHaveLength(1);
    expect(screen.getByTestId('note-tab-plan')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(copy.summaryReference);
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(copy.summarySelection);
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent(copy.pending);
    expect(api.generateTherapeuticFlow).not.toHaveBeenCalled();
    expect(api.validateTherapeuticPlan).not.toHaveBeenCalled();
  });

  it('preserves original, proposal, final copy and episode through NOTE, Home and TREATMENT', async () => {
    await i18n.changeLanguage('es');
    render(<MemoryRouter initialEntries={['/clinical-note']}><SettingsProvider><App/></SettingsProvider></MemoryRouter>);
    await screen.findByTestId('note-tab-text');
    const encounter = screen.getByTestId('note-encounter').textContent;
    tab('text');
    fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: 'Antecedentes: SYNTHETIC_ORIGINAL' } });
    fireEvent.click(screen.getByTestId('free-text-structure'));
    fireEvent.click(screen.getByTestId('free-text-generate'));
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'SYNTHETIC_EDITED_COPY' } });
    fireEvent.click(screen.getByRole('link', { name: /— Inicio$/ }));
    fireEvent.click(screen.getByRole('link', { name: THERAPY_COPY.es.navigationTreatment }));
    await screen.findByTestId('therapeutic-plan-panel');
    expect(screen.getByTestId('note-encounter')).toHaveTextContent(encounter!);
    expect(api.generateTherapeuticFlow).not.toHaveBeenCalled();
    tab('text');
    expect(screen.getByTestId('free-text-original')).toHaveValue('Antecedentes: SYNTHETIC_ORIGINAL');
    expect(screen.getByTestId('free-text-sections')).toHaveTextContent('Antecedentes');
    expect(screen.getByTestId('free-text-final')).toHaveValue('SYNTHETIC_EDITED_COPY');
  });

  it('keeps completeness, case review and source version distinct and revokes review after a context edit', async () => {
    vi.mocked(api.generateTherapeuticFlow).mockImplementation(async request => {
      const response = flowResponse(request);
      response.plan!.sections.monitoring = '';
      return response;
    });
    await renderAt('/clinical-note#treatment', routes, 'es');
    await preparePlan();
    expect(screen.getByTestId('therapy-section-progress')).toHaveTextContent('4/5');
    const scope = screen.getByTestId('therapy-scope-summary');
    const source = within(scope).getByTestId('therapy-source-revision');
    const revision = within(source).getByText('b'.repeat(40), { selector: 'code' });
    expect(revision).not.toBeVisible();
    expect(within(scope).getByText(THERAPY_COPY.es.summaryPlan)).toBeVisible();
    expect(within(scope).getByText(THERAPY_COPY.es.summarySafety)).toBeVisible();
    fireEvent.click(within(source).getByText(THERAPY_COPY.es.sourceRevision));
    expect(revision).toBeVisible();
    expect(screen.getByRole('button', { name: THERAPY_COPY.es.validate })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: THERAPY_COPY.es.edit }));
    change(THERAPY_COPY.es.monitoring, 'SYNTHETIC_COMPLETED_SECTION');
    expect(screen.getByTestId('therapy-section-progress')).toHaveTextContent('5/5');
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.individualized }));
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.safety }));
    const privacy=screen.getByRole('checkbox',{name:THERAPY_COPY.es.privacy});
    expect(privacy).not.toBeChecked();
    expect(screen.getByRole('button',{name:THERAPY_COPY.es.validateChanges})).toBeDisabled();
    fireEvent.click(privacy);
    // Editing does not validate: after an edit the action is «Validar cambios».
    fireEvent.click(screen.getByRole('button', { name: THERAPY_COPY.es.validateChanges }));
    await screen.findByRole('button', { name: THERAPY_COPY.es.validated });
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(THERAPY_COPY.es.summarySafety);
    change('Peso (kg)', '71');
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent(THERAPY_COPY.es.pending);
    expect(screen.getByText(THERAPY_COPY.es.alertsStaleBanner)).toBeInTheDocument();
    tab('export');
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  });

  it('jumps to each plan section or to medical review and places keyboard focus at the target', async () => {
    const c = THERAPY_COPY.es;
    const user = userEvent.setup();
    await renderAt('/clinical-note#treatment', routes, 'es');
    await preparePlan();
    const sectionNav = within(screen.getByRole('navigation', { name: c.sectionNavigation }));
    for (const name of [...THERAPEUTIC_SECTION_KEYS.map(key => c[key]), c.reviewSection]) {
      const jump = sectionNav.getByRole('button', { name });
      const target = screen.getByRole('heading', { name });
      jump.focus();
      await user.keyboard('{Enter}');
      expect(target).toHaveFocus();
      expect(jump).toHaveAttribute('aria-controls', target.id);
    }
    await user.tab();
    expect(screen.getByRole('button', { name: c.edit })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: c.initial_actions })).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(c.initial_actions)).toHaveFocus();
    expect(screen.getByLabelText(c.initial_actions)).not.toHaveAttribute('readonly');
  });

  it('preserves the edited plan and selective undo after same-app reference visits', async () => {
    const c = THERAPY_COPY.es;
    await i18n.changeLanguage('es');
    render(<MemoryRouter initialEntries={['/clinical-note#treatment']}><SettingsProvider><RouteObserver/><App/></SettingsProvider></MemoryRouter>);
    await preparePlan();
    const encounter = screen.getByTestId('note-encounter').textContent;
    fireEvent.click(screen.getByRole('button', { name: c.edit }));
    change(c.medications, 'SYNTHETIC_PRESERVED_EDIT');
    tab('text');
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Plan:\nSYNTHETIC_TRANSFERRED_TEXT' } });
    fireEvent.click(screen.getByTestId('free-text-review-plan'));
    fireEvent.change(screen.getByTestId('final-plan-target'), { target: { value: 'disposition' } });
    const originalDisposition = screen.getByLabelText<HTMLTextAreaElement>(c.disposition).value;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByTestId('final-plan-apply'));
    const references = [[c.safetyLink, '/clinical/medication-selection-safety'], [c.pharmacology, '/acute-medications']] as const;
    for (const [label, path] of references) {
      fireEvent.click(screen.getByRole('link', { name: label }));
      await waitFor(() => expect(screen.getByTestId('reference-route')).toHaveTextContent(path));
      fireEvent.click(screen.getByTestId('reference-route'));
      expect(await screen.findByLabelText(c.medications)).toHaveValue('SYNTHETIC_PRESERVED_EDIT');
      expect(screen.getByLabelText(c.disposition)).toHaveValue('SYNTHETIC_TRANSFERRED_TEXT');
      expect(screen.getByTestId('note-encounter')).toHaveTextContent(encounter!);
    }
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByLabelText(c.disposition)).toHaveValue(originalDisposition);
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_PRESERVED_EDIT');
    expect(api.generateTherapeuticFlow).toHaveBeenCalledOnce();
  });

  it('retains the note when the reference catalogue fails and does not invent a treatment', async () => {
    vi.mocked(api.getTherapyCatalog).mockRejectedValueOnce(new Error('SYNTHETIC_OFFLINE'));
    await renderAt('/clinical-note', routes, 'es');
    tab('history');
    change('Motivo de consulta', 'SYNTHETIC_PRESERVED_NOTE');
    tab('plan');
    expect(await screen.findByText(THERAPY_COPY.es.errorCatalog)).toBeInTheDocument();
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(THERAPY_COPY.es.summaryReference);
    expect(api.generateTherapeuticFlow).not.toHaveBeenCalled();
    tab('history');
    expect(screen.getByLabelText('Motivo de consulta')).toHaveValue('SYNTHETIC_PRESERVED_NOTE');
  });
});
