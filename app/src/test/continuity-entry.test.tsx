import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Link } from 'react-router-dom';
import ClinicalNote from '../pages/ClinicalNote';
import ClinicalScores from '../pages/ClinicalScores';
import * as api from '../clinical-note/api';
import { renderAt } from './render';

const scoreCatalog = { revision: 'synthetic-v1', total_scales: 1, total_formulas: 0, evidence: { status: 'yellow' }, scores: [{
  id: 'news2', name: 'NEWS2', use: 'Uso canónico sin traducir', measures: 'Medida canónica', version: '2017', source_url: 'https://example.org/source',
  fields: [{ key: 'value', label: 'Valor canónico', type: 'number', unit: 'mmol/L', minimum: 0, optional: false }],
}] };

const routes = [
  { path: '/clinical-note', element: <><Link to="/">SYNTHETIC_HOME</Link><ClinicalNote/></> },
  { path: '/scores', element: <ClinicalScores/> },
];

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Contextual continuity from the clinical note (TESTS and DISCHARGE)', () => {
  it('links the note MCDT tab to the existing document entry in Scores', async () => {
    await renderAt('/clinical-note', routes, 'es');
    fireEvent.click(screen.getByTestId('note-tab-mcdt'));
    const link = screen.getByRole('link', { name: 'Abrir entrada de documento' });
    expect(link).toHaveAttribute('href', '/scores?mode=document');
  });

  it('opens Scores directly in document mode when requested from the note', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(scoreCatalog), { headers: { 'Content-Type': 'application/json' } }));
    await renderAt('/scores?mode=document', routes, 'es');
    await screen.findByText('Uso canónico sin traducir');
    expect(screen.getByRole('radio', { name: 'Importar PDF o analítica' })).toBeChecked();
  });

  it('keeps the manual mode by default when no mode parameter is given', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(scoreCatalog), { headers: { 'Content-Type': 'application/json' } }));
    await renderAt('/scores', routes, 'es');
    await screen.findByText('Uso canónico sin traducir');
    expect(screen.getByRole('radio', { name: 'Importar PDF o analítica' })).not.toBeChecked();
  });

  it('shows a link to the existing pediatric module in the discharge tab without generating content', async () => {
    await renderAt('/clinical-note', routes, 'es');
    fireEvent.click(screen.getByTestId('note-tab-discharge'));
    expect(screen.getByRole('link', { name: 'Abrir módulo pediátrico ambulatorio' })).toHaveAttribute('href', '/pediatrics');
    expect(screen.getByLabelText('Informe de alta')).toHaveValue('');
  });
});
