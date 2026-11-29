import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Link, MemoryRouter } from 'react-router-dom';
import App from '../App';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import Home from '../pages/Home';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import { syntheticTherapeuticPlan, syntheticTherapeuticReview } from './fixtures/therapeuticPlan';
import { renderAt } from './render';

const routes = [
  { path: '/', element: <Home/> },
  { path: '/clinical-note', element: <><Link to="/">SYNTHETIC_HOME</Link><ClinicalNote/></> },
];
function tab(name: string) { fireEvent.click(screen.getByTestId(`note-tab-${name}`)); }
function change(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [{ id: 'synthetic-module', title: 'SYNTHETIC_REFERENCE', populations: ['adult'], source_language: 'original' }] });
  vi.spyOn(api, 'suggestTherapeuticPlan').mockImplementation(async (note, selection, context) => ({ blocked: false, issues: [], plan: syntheticTherapeuticPlan(note, selection, context) }));
  vi.spyOn(api, 'validateTherapeuticPlan').mockResolvedValue({ blocked: false, issues: [], review: syntheticTherapeuticReview() });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Existing TREATMENT panel entry and scope', () => {
  it('keeps discharge edits in the episode and offers the existing export', async () => {
    await renderAt('/clinical-note', routes, 'es');
    tab('history');
    change('Motivo de consulta', 'SYNTHETIC_COMPLAINT');
    tab('discharge');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar datos de la nota para revisión' }));
    expect(screen.getByLabelText('Informe de alta')).toHaveValue('SYNTHETIC_COMPLAINT');
    change('Instrucciones para el paciente', 'SYNTHETIC_PATIENT_TEXT');
    tab('history');
    tab('discharge');
    expect(screen.getByLabelText('Instrucciones para el paciente')).toHaveValue('SYNTHETIC_PATIENT_TEXT');
    fireEvent.click(screen.getByRole('button', { name: 'Revisar y exportar' }));
    expect(screen.getByTestId('note-tab-export')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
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
    expect(api.suggestTherapeuticPlan).not.toHaveBeenCalled();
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
    expect(api.suggestTherapeuticPlan).not.toHaveBeenCalled();
    tab('text');
    expect(screen.getByTestId('free-text-original')).toHaveValue('Antecedentes: SYNTHETIC_ORIGINAL');
    expect(screen.getByTestId('free-text-sections')).toHaveTextContent('Antecedentes');
    expect(screen.getByTestId('free-text-final')).toHaveValue('SYNTHETIC_EDITED_COPY');
  });

  it('keeps completeness, case review and source version distinct and revokes review after a context edit', async () => {
    vi.mocked(api.suggestTherapeuticPlan).mockImplementation(async (note, selection, context) => {
      const plan = syntheticTherapeuticPlan(note, selection, context);
      plan.sections.monitoring = '';
      return { blocked: false, issues: [], plan };
    });
    await renderAt('/clinical-note#treatment', routes, 'es');
    await screen.findByRole('option', { name: 'SYNTHETIC_REFERENCE' });
    change('Edad', '44'); change('Diagnóstico o patología', 'SYNTHETIC_HYPOTHESIS');
    change('Referencia clínica', 'synthetic-module'); change('Peso (kg)', '70');
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.privacy }));
    fireEvent.click(screen.getByRole('button', { name: THERAPY_COPY.es.suggest }));
    await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
    expect(screen.getByTestId('therapy-section-progress')).toHaveTextContent('4/5');
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent('b'.repeat(40));
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(THERAPY_COPY.es.summaryPlan);
    expect(screen.getByRole('button', { name: THERAPY_COPY.es.validate })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: THERAPY_COPY.es.edit }));
    change(THERAPY_COPY.es.monitoring, 'SYNTHETIC_COMPLETED_SECTION');
    expect(screen.getByTestId('therapy-section-progress')).toHaveTextContent('5/5');
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.individualized }));
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.safety }));
    fireEvent.click(screen.getByRole('button', { name: THERAPY_COPY.es.validate }));
    await screen.findByRole('button', { name: THERAPY_COPY.es.validated });
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(THERAPY_COPY.es.summarySafety);
    change('Peso (kg)', '71');
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent(THERAPY_COPY.es.pending);
    expect(screen.getByText(THERAPY_COPY.es.sourceChanged)).toBeInTheDocument();
    tab('export');
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  });

  it('retains the note when the reference catalogue fails and does not invent a treatment', async () => {
    vi.mocked(api.getTherapyCatalog).mockRejectedValueOnce(new Error('SYNTHETIC_OFFLINE'));
    await renderAt('/clinical-note', routes, 'es');
    change('Motivo de consulta', 'SYNTHETIC_PRESERVED_NOTE');
    tab('plan');
    expect(await screen.findByText(THERAPY_COPY.es.errorCatalog)).toBeInTheDocument();
    expect(screen.getByTestId('therapy-scope-summary')).toHaveTextContent(THERAPY_COPY.es.summaryReference);
    expect(api.suggestTherapeuticPlan).not.toHaveBeenCalled();
    tab('history');
    expect(screen.getByLabelText('Motivo de consulta')).toHaveValue('SYNTHETIC_PRESERVED_NOTE');
  });
});
