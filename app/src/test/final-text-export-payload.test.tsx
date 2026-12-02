import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fixture from '../../../clinical/qa/final-text-export-cases.json';
import App from '../App';
import * as api from '../clinical-note/api';
import { FINAL_EVOLUTION_SOURCE, FINAL_TESTS_SOURCE } from '../clinical-note/finalDocument';
import type { ClinicalNotePayload } from '../clinical-note/types';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import { writeFinalTextEvidence } from './final-text-export-evidence.mjs';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const response = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } });
const tab = (id: string) => fireEvent.click(screen.getByTestId(`note-tab-${id}`));

it('captures the actual App export payload after replacing final tests/course while preserving an independent reviewed report', async () => {
  const requests: { path: string; note: ClinicalNotePayload }[] = [];
  // Mock HTTP and browser download I/O only. App, its draft, section parser,
  // field application, buildNote and exportClinicalNote all execute normally.
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input);
    if (path.endsWith('/therapy/catalog')) return response({ modules: [] });
    const body = JSON.parse(String(init?.body)) as { note: ClinicalNotePayload; format?: string };
    requests.push({ path, note: body.note });
    if (path.endsWith('/preflight')) return response({ blocked: false, findings: [] });
    expect(path).toMatch(/\/api\/clinical-note\/export$/);
    expect(body.format).toBe('json');
    return response({ filename: 'synthetic.json', mime_type: 'application/json', content_base64: btoa('SYNTHETIC_TRANSPORT_ONLY') });
  });
  const exported = vi.spyOn(api, 'exportClinicalNote');
  const download = vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await i18n.changeLanguage('es');
  render(<MemoryRouter initialEntries={['/clinical-note']}><SettingsProvider><App /></SettingsProvider></MemoryRouter>);
  const user = userEvent.setup();
  await screen.findByTestId('note-tab-history');
  fireEvent.change(screen.getByLabelText('Edad'), { target: { value: '40' } });
  fireEvent.change(screen.getByLabelText('Motivo de consulta'), { target: { value: 'F09 caso sintético, sin paciente real.' } });

  tab('mcdt');
  fireEvent.change(screen.getByLabelText('Nombre de la prueba'), { target: { value: fixture.unrelated_evolution } });
  fireEvent.change(screen.getByLabelText('Informe oficial / datos extraídos'), { target: { value: fixture.unrelated_tests } });
  await user.click(screen.getByRole('button', { name: 'Crear tarjeta para revisión' }));
  await user.click(screen.getByRole('button', { name: 'Aceptar' }));

  tab('text');
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Pruebas:\nF09_OLD_TESTS\n\nEvolución:\nF09_OLD_EVOLUTION' } });
  await user.click(screen.getByTestId('free-text-use-final'));
  const finalText = `Pruebas:\n${fixture.tests}\n\nEvolución:\n${fixture.evolution}`;
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: finalText } });
  await user.click(screen.getByTestId('free-text-use-final'));
  expect(screen.getByTestId('free-text-use-final')).toBeDisabled();

  tab('export');
  expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
  await user.click(screen.getByRole('checkbox', { name: /Identificadores directos eliminados/ }));
  await user.click(screen.getByRole('checkbox', { name: /El médico ha revisado y valida/ }));
  await user.click(screen.getByRole('button', { name: 'JSON' }));
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
  expect(exported).toHaveBeenCalledTimes(1);
  const note = exported.mock.calls[0]![0];
  expect(requests.map(request => request.path)).toEqual(['/api/clinical-note/preflight', '/api/clinical-note/export']);
  expect(requests[0]!.note).toEqual(note);
  expect(requests[1]!.note).toEqual(note);
  const reports = Object.values(note.complementary_tests).flat();
  expect(reports.filter(report => report.source_reference === FINAL_TESTS_SOURCE)).toEqual([
    expect.objectContaining({ official_report: fixture.tests, provenance: 'clinician_entry', kind: 'clinical_note_text' }),
  ]);
  expect(reports.filter(report => report.official_report === fixture.unrelated_tests)).toHaveLength(1);
  expect(note.timeline.filter(event => event.source === FINAL_EVOLUTION_SOURCE)).toEqual([
    { time_label: '', event: fixture.evolution, source: FINAL_EVOLUTION_SOURCE },
  ]);
  expect(note.timeline.filter(event => event.event.includes(fixture.unrelated_evolution))).toHaveLength(1);
  expect(JSON.stringify(note)).not.toContain('F09_OLD_');
  expect(note.clinician_validation.reviewed).toBe(true);
  expect(note.privacy.export_allowed).toBe(true);

  // Optional evidence output for the canonical Python exporter. Normal npm test
  // neither writes a payload nor requires Python or a local backend.
  await writeFinalTextEvidence({
    synthetic_only: true, fixture: 'final-text-export-cases.json',
    source: 'App in JSDOM; HTTP and download I/O mocked; actual buildNote payload captured',
    browser_test: false, final_text: finalText, note,
  });

  tab('text');
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: finalText + '\nCorrección posterior sintética.' } });
  await user.click(screen.getByTestId('free-text-use-final'));
  tab('export');
  expect(screen.getByRole('checkbox', { name: /El médico ha revisado y valida/ })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
  expect(exported).toHaveBeenCalledTimes(1);
});
