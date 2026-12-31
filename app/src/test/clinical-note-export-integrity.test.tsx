import {syntheticExport,sampleSize} from './syntheticExport';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { LANGUAGES } from '../i18n';
import { renderAt } from './render';
import { syntheticTherapeuticPlan, syntheticTherapeuticReview } from './fixtures/therapeuticPlan';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  vi.spyOn(api,'getTherapyCatalog').mockResolvedValue({modules:[]});
});

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});
async function openExport() {
  const user = userEvent.setup();
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'pt');
  await user.click(screen.getByRole('button', { name: 'Exportar' }));
  await user.click(screen.getByRole('checkbox', { name: /Identificadores diretos removidos/ }));
  await user.click(screen.getByRole('checkbox', { name: /Médico reviu e valida/ }));
  return user;
}

describe('Synthetic note export and privacy contracts', () => {
  it.each([
    ['preflight', 'instructions', false],
    ['preflight', 'follow_up', true],
    ['export', 'treatment', false],
    ['export', 'warning_signs', true],
    ['export', 'report', false],
    ['export', 'reassessment', false],
  ] as const)('drops a pending %s after a document edit to %s, including a revert (%s)', async (stage, field, revert) => {
    vi.spyOn(api, 'getDischargeTemplates').mockResolvedValue({ templates: [] });
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const preflight = vi.spyOn(api, 'preflightClinicalNote').mockImplementation(async () => {
      if (stage === 'preflight') await pending;
      return { blocked: false, findings: [] };
    });
    const exported = vi.spyOn(api, 'exportClinicalNote').mockImplementation(async () => {
      if (stage === 'export') await pending;
      return { filename: 'synthetic.json', blob: new Blob(['{}']) };
    });
    const download = vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
    const user = await openExport();
    const json = () => screen.getByRole('button', { name: 'JSON' });
    await user.click(json());
    await waitFor(() => expect(stage === 'export' ? exported : preflight).toHaveBeenCalledOnce());
    if (field === 'reassessment') {
      await user.click(screen.getByTestId('note-tab-plan'));
      await user.click(screen.getByTestId('reassessment-add'));
      expect(screen.getByTestId('reassessment-list')).toBeVisible();
    } else {
      await user.click(screen.getByTestId('note-tab-discharge'));
      const labels = {
        report: 'Relatório de alta', instructions: 'Instruções para o doente', treatment: 'Tratamento na alta',
        follow_up: 'Seguimento', warning_signs: 'Sinais de alarme',
      };
      const editor = within(screen.getByTestId('discharge-editor')).getByLabelText(labels[field]);
      fireEvent.change(editor, { target: { value: 'Alteração sintética' } });
      if (revert) fireEvent.change(editor, { target: { value: '' } });
    }
    await user.click(screen.getByTestId('note-tab-export'));
    const review = screen.getByRole('checkbox', { name: /Médico reviu e valida/ });
    expect(review).not.toBeChecked();
    await act(async () => { release(); await pending; });
    expect(download).not.toHaveBeenCalled();
    expect(exported).toHaveBeenCalledTimes(stage === 'export' ? 1 : 0);
    expect(json()).toBeDisabled();
    await user.click(review);
    expect(json()).toBeDisabled();
    const privacy = screen.getByRole('checkbox', {name:/Identificadores diretos removidos/});
    expect(privacy).not.toBeChecked();
    await user.click(privacy);
    expect(json()).toBeDisabled();
    expect(review).not.toBeChecked();
    await user.click(review);
    await user.click(json());
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    if (field !== 'reassessment') expect(exported.mock.calls.at(-1)![0].discharge?.[field] ?? '').toBe(revert ? '' : 'Alteração sintética');
  });

  it('SpO2 bounds: keeps an invalid draft for correction without adding it to the episode', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    await userEvent.click(screen.getByTestId('note-tab-exam'));
    const field = screen.getByLabelText(/^SpO/i);
    const add = screen.getByRole('button', {name:/constantes/i});
    for (const value of ['999','-1','100.1']) {
      fireEvent.change(field, {target:{value}});
      expect(add).toBeDisabled();
      fireEvent.click(add);
      expect(field).toHaveValue(value);
      expect(screen.getByRole('alert')).toHaveTextContent(/0.*100/);
    }
    fireEvent.change(field, {target:{value:'100'}});
    expect(add).toBeEnabled();
    fireEvent.click(add);
    expect(field).toHaveValue('');
    expect(screen.queryByText(/SpO.*999%/)).toBeNull();
  });
  it('exports current integrated tests and course exactly once after explicit review', async () => {
    vi.spyOn(api, 'preflightClinicalNote').mockResolvedValue({ blocked: false, findings: [] });
    const exported = vi.spyOn(api, 'exportClinicalNote').mockResolvedValue({ filename: 'synthetic.pdf', blob: new Blob(['PDF']) });
    vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'pt');
    fireEvent.click(screen.getByTestId('note-tab-text'));
    fireEvent.change(screen.getByTestId('free-text-original'), {
      target: { value: 'Analítica: hemoglobina 13 g/dL\nEvolución: observacion sintetica sin incidencias documentadas' },
    });
    fireEvent.click(screen.getByTestId('integration-extract'));
    expect((screen.getByTestId('integration-report') as HTMLTextAreaElement).value).toContain('hemoglobina 13 g/dL');
    fireEvent.click(screen.getByTestId('integration-apply'));
    fireEvent.click(screen.getByTestId('integration-apply'));
    fireEvent.click(screen.getByTestId('note-tab-export'));
    const button = screen.getByRole('button', { name: 'PDF' });
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Identificadores diretos removidos/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Médico reviu e valida/ }));
    fireEvent.click(button);
    await waitFor(() => expect(exported).toHaveBeenCalledOnce());
    const [note, format] = exported.mock.calls[0]!;
    expect(format).toBe('pdf');
    expect(note.complementary_tests.laboratory).toEqual([expect.objectContaining({
      official_report: 'hemoglobina 13 g/dL', source_reference: expect.stringContaining('paste:labs:'),
      provenance: 'external_record', ai_interpretation: null, privacy_checked: false, burned_in_identifiers_checked: false,
    })]);
    expect(note.timeline).toEqual([expect.objectContaining({
      event: 'observacion sintetica sin incidencias documentadas', source: expect.stringContaining('paste:evolution:'),
    })]);
  });

  it('previews changes to applied rows and leaves the whole transfer pending when removal is cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    fireEvent.click(screen.getByTestId('note-tab-text'));
    const paste = (value: string) => fireEvent.change(screen.getByTestId('free-text-original'), { target: { value } });
    paste('Analítica: Hb 13 g/dL');
    fireEvent.click(screen.getByTestId('integration-extract'));
    fireEvent.click(screen.getByTestId('integration-apply'));
    expect(confirm).not.toHaveBeenCalled();

    paste('Motivo de consulta: consulta sintética\nAnalítica: Hb 13 g/dL');
    fireEvent.click(screen.getByTestId('integration-extract'));
    const lab = screen.getAllByTestId('integration-item').find(row => row.querySelector('p')?.textContent === 'Hb 13 g/dL')!;
    fireEvent.click(within(lab).getByText('Editar fragmento'));
    fireEvent.click(within(lab).getByRole('button', { name: 'Quitar' }));
    const apply = screen.getByTestId('integration-apply');
    expect(apply).toHaveAccessibleDescription(/1 se retirarán/);
    fireEvent.click(apply);
    expect(confirm).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByTestId('note-tab-history'));
    expect(screen.getByLabelText('Motivo de consulta')).toHaveValue('');
    fireEvent.click(screen.getByTestId('note-tab-text'));
    const remaining = screen.getByTestId('integration-item');
    fireEvent.click(within(remaining).getByText('Editar fragmento'));
    fireEvent.click(within(remaining).getByRole('button', { name: 'Quitar' }));
    expect(screen.queryByTestId('integration-reports')).not.toBeInTheDocument();
    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByTestId('integration-apply'));
    expect(screen.getByTestId('integration-apply-status')).toHaveTextContent('retiradas de la nota: 1');
    expect(screen.queryByTestId('integration-apply')).not.toBeInTheDocument();
  });

  it.each(['json', 'pdf', 'docx'] as const)('preserves all entered fields through preflight and %s export, then invalidates review after editing', async (format) => {
    vi.spyOn(api,'generateTherapeuticFlow').mockImplementation(async request=>({blocked:false,issues:[],plan:syntheticTherapeuticPlan(request.note,{label:request.intent.diagnosis?.label??'',module_id:request.intent.diagnosis?.module_id??null,selection:request.intent.diagnosis?.origin==='episode'?'diagnostic':'manual'},request.context),flow:{completeness:'partial_coverage',recognized:{query:'',drug:null,age_years:null,weight_kg:null,diagnosis:null,unknown_drug_request:false}},context_note:request.note}));
    vi.spyOn(api,'validateTherapeuticPlan').mockResolvedValue({blocked:false,issues:[],review:syntheticTherapeuticReview('edited')});
    const requests: { path: string; body: Record<string, unknown> }[] = [];
    const mime = { json: 'application/json', pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }[format];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = String(input);
      requests.push({ path, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
      if (path.endsWith('/preflight')) return response({ blocked: false, findings: [] });
      expect(path).toMatch(/\/api\/clinical-note\/export$/);
      return response(await syntheticExport(String(init?.body)));
    });
    const download = vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
    const user = userEvent.setup();
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'pt');
    const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await user.click(screen.getByTestId('note-tab-history'));
    change('Idade', '44'); change('Sexo', 'female'); change('Origem', 'Contexto sintético');
    change('Motivo de consulta', 'Cenário sintético');
    change('História da doença atual', 'Texto sintético\nsem dados reais');
    change('Antecedentes · um por linha', 'Antecedente sintético');
    change('Medicação habitual · um por linha', 'Amostra A\nAmostra B');
    change('Alergias · uma por linha', 'Substância sintética');
    await user.click(screen.getByRole('button', { name: 'Exame' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar constantes' }));
    expect(screen.getByText('Sem eventos aceites ainda.')).toBeInTheDocument();
    change('Hora', 'synthetic-t0'); change('TA', '120/80'); change('FC', '80'); change('T °C', '36.5');
    await user.click(screen.getByRole('button', { name: 'Adicionar constantes' }));
    change('Exploração', 'Exploração sintética');
    await user.click(screen.getByRole('button', { name: THERAPY_COPY.pt.navigationTreatment }));
    change('Plano médico', 'Plano sintético preservado');
    change(THERAPY_COPY.pt.diagnosis,'SYNTHETIC_DIAGNOSIS');
    await user.click(screen.getByRole('checkbox',{name:THERAPY_COPY.pt.privacy}));
    await user.click(screen.getByText(THERAPY_COPY.pt.previous));
    await user.click(screen.getByRole('checkbox',{name:THERAPY_COPY.pt.includePrevious}));
    await user.click(screen.getByRole('button',{name:THERAPY_COPY.pt.suggest}));
    expect(await screen.findByLabelText(THERAPY_COPY.pt.medications)).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN\n\nPlano sintético preservado');
    await user.click(screen.getByRole('checkbox',{name:THERAPY_COPY.pt.individualized}));
    await user.click(screen.getByRole('checkbox',{name:THERAPY_COPY.pt.safety}));
    await user.click(screen.getByRole('button',{name:THERAPY_COPY.pt.validateChanges}));
    await screen.findByRole('button',{name:THERAPY_COPY.pt.validated});
    await user.click(screen.getByRole('button', { name: 'Exportar' }));
    const label = { json: 'JSON', pdf: 'PDF', docx: 'Word (.docx)' }[format];
    expect(screen.getByRole('button', { name: label })).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: /Identificadores diretos removidos/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Médico reviu e valida/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(requests.map(r => r.path)).toEqual(['/api/clinical-note/preflight', '/api/clinical-note/export']);
    const note = requests[0]?.body.note;
    expect(requests[1]?.body.note).toEqual(note);
    expect(requests[1]?.body.format).toBe(format);
    expect(note).toMatchObject({
      encounter: { age: { years: 44 }, sex: 'female', origin: 'Contexto sintético' },
      history: {
        chief_complaint: 'Cenário sintético', present_illness: 'Texto sintético\nsem dados reais',
        past_medical_history: ['Antecedente sintético'],
        chronic_medications: [{ name: 'Amostra A', dose: null }, { name: 'Amostra B', dose: null }],
        allergies: [{ substance: 'Substância sintética' }],
      },
      exam: { general: 'Exploração sintética', vitals: [{ time_label: 'synthetic-t0', bp: '120/80', hr: 80, temperature_c: 36.5 }] },
      assessment: { treatment_suggestions: [] },
      therapeutic_plan: { sections: { medications: 'SYNTHETIC_MEDICATION_REGIMEN\n\nPlano sintético preservado' } },
      therapeutic_review: { status:'validated',mode:'edited' },
      clinician_validation: { reviewed: true, reviewer_role: 'treating_clinician' },
      privacy: { direct_identifiers_removed: true, export_allowed: true },
    });
    expect(download.mock.calls[0]?.[0]).toBe('clinical-note.'+format);
    expect(download.mock.calls[0]?.[1].type).toBe(mime);
    expect(download.mock.calls[0]?.[1].size).toBe(sampleSize(format));
    await user.click(screen.getByRole('button', { name: 'História' }));
    change('Motivo de consulta', 'Cenário sintético alterado');
    await user.click(screen.getByRole('button', { name: 'Exportar' }));
    expect(screen.getByRole('checkbox', { name: /Médico reviu e valida/ })).not.toBeChecked();
    expect(screen.getByRole('button', { name: label })).toBeDisabled();
    expect(requests).toHaveLength(2);
  });

  it.each([
    ['export-professional-docx', 'docx', 'professional', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['export-professional-pdf', 'pdf', 'professional', 'application/pdf'],
    ['export-professional-report-pdf', 'pdf', 'professional-report', 'application/pdf'],
  ] as const)('sends the full note for preflight and the selected document for %s', async (buttonId, format, document, mime) => {
    const requests: { path: string; body: Record<string, unknown> }[] = [];
    vi.spyOn(api, 'getDischargeTemplates').mockResolvedValue({ templates: [] });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = String(input);
      requests.push({ path, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
      if (path === '/api/clinical-note/preflight') return response({ blocked: false, findings: [] });
      expect(path).toBe('/api/clinical-note/export');
      return response(await syntheticExport(String(init?.body)));
    });
    const download = vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
    const user = userEvent.setup();
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'pt');
    await user.click(screen.getByTestId('note-tab-history'));
    fireEvent.change(screen.getByLabelText('Motivo de consulta'), { target: { value: 'Consulta sintética' } });
    await user.click(screen.getByTestId('note-tab-export'));
    expect(screen.queryByRole('button', { name: 'PDF apenas do relatório' })).not.toBeInTheDocument();
    await user.click(screen.getByTestId('note-tab-discharge'));
    fireEvent.change(screen.getByLabelText('Relatório de alta'), { target: { value: 'Relatório sintético' } });
    await user.click(screen.getByTestId('note-tab-export'));
    const button = screen.getByTestId(buttonId);
    expect(button).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /Identificadores diretos removidos/ }));
    await user.click(screen.getByRole('checkbox', { name: /Médico reviu e valida/ }));
    expect(button).toBeEnabled();
    await user.click(button);

    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const note = requests[0]?.body.note;
    expect(note).toMatchObject({
      history: { chief_complaint: 'Consulta sintética' },
      discharge: { report: 'Relatório sintético' },
      clinician_validation: { reviewed: true },
      privacy: { direct_identifiers_removed: true, export_allowed: true },
    });
    expect(requests).toEqual([
      { path: '/api/clinical-note/preflight', body: { note } },
      { path: '/api/clinical-note/export', body: { note, format, document, display_decimal: ',' } },
    ]);
    expect(download.mock.calls[0]?.[0]).toBe('clinical-note-'+document+'.'+format);
    expect(download.mock.calls[0]?.[1].type).toBe(mime);
  });

  it.each(['preflight', 'backend', 'invalid-json', 'network'] as const)('prevents a download when %s fails and restores the export control', async (mode) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/preflight')) return response({ blocked: mode === 'preflight', findings: mode === 'preflight' ? [{ severity: 'STOP', code: 'SYNTHETIC', message: 'SYNTHETIC_STOP' }] : [] });
      if (mode === 'network') throw new Error('SYNTHETIC_NETWORK_ERROR');
      if (mode === 'invalid-json') return new Response('synthetic-invalid-json', { status: 503 });
      return response({ error: 'SYNTHETIC_BACKEND_DENIED' }, 403);
    });
    const download = vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
    const user = await openExport();
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    const expected = { preflight: 'SYNTHETIC_STOP', backend: 'SYNTHETIC_BACKEND_DENIED', 'invalid-json': 'Invalid backend response', network: 'SYNTHETIC_NETWORK_ERROR' }[mode];
    expect(await screen.findByRole('alert')).toHaveTextContent(expected);
    expect(download).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(mode === 'preflight' ? 1 : 2);
    expect(screen.getByRole('button', { name: 'PDF' })).toBeEnabled();
  });
});

it.each(LANGUAGES.map(l=>l.code))('%s requires privacy again even after undoing a discharge edit',async lang=>{
  await renderAt('/clinical-note',[{path:'/clinical-note',element:<ClinicalNote/>}],lang);
  const open=()=>fireEvent.click(screen.getByTestId('note-tab-export'));
  const pdf=()=>screen.getByRole('button',{name:'PDF'});
  open();
  const initial=screen.getAllByRole('checkbox');
  expect(initial).toHaveLength(2);
  initial.forEach(box=>fireEvent.click(box));
  expect(pdf()).toBeEnabled();
  fireEvent.click(screen.getByTestId('note-tab-discharge'));
  const field=within(screen.getByTestId('discharge-editor')).getAllByRole('textbox')[0]!;
  fireEvent.change(field,{target:{value:'SYNTHETIC'}});
  fireEvent.change(field,{target:{value:''}});
  open();
  const [privacy, review]=screen.getAllByRole('checkbox');
  expect(privacy).not.toBeChecked();
  expect(review).not.toBeChecked();
  fireEvent.click(review!);
  expect(pdf()).toBeDisabled();
  fireEvent.click(privacy!);
  expect(review).not.toBeChecked();
  fireEvent.click(review!);
  expect(pdf()).toBeEnabled();
});
