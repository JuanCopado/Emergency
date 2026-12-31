import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import { renderAt } from './render';
import { LANGUAGES } from '../i18n';
import { useState } from 'react';
import { ClinicalNoteDraftProvider } from '../clinical-note/draft';
import { syntheticExport } from './syntheticExport';

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
const note = {} as Parameters<typeof api.preflightClinicalNote>[0];
const reviewed = { reviewed_text: 'Synthetic', report: 'Synthetic', version: '1', hash: 'a'.repeat(64) };
const stop = { severity: 'STOP', code: 'SYNTHETIC', message: 'Synthetic' };
const token = { attestation: 'b'.repeat(64) };
const pdf = () => screen.getByTestId('export-professional-pdf');
const tab = (name: string) => fireEvent.click(screen.getByTestId('note-tab-' + name));
function review() {
  tab('export');
  for (const label of ['Identificadores directos eliminados; texto libre, metadatos y privacidad revisados.', 'El médico ha revisado y valida el contenido clínico actual.']) {
    const box = screen.getByLabelText(label) as HTMLInputElement;
    if (!box.checked) fireEvent.click(box);
  }
}
function RecoverableEpisode() {
  const [version, setVersion] = useState(0);
  return <ClinicalNoteDraftProvider>
    <button data-testid="recover" onClick={() => setVersion(version+1)}>Reopen editor</button>
    <ClinicalNote key={version}/>
  </ClinicalNoteDraftProvider>;
}
async function openHistory(language: string = 'es', element = <ClinicalNote />) {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element }], language);
  fireEvent.change(screen.getByTestId('hc-input'), { target: { value: 'Paciente de 64 años. Caso simulado.' } });
  fireEvent.click(screen.getByTestId('hc-add'));
  fireEvent.click(screen.getByTestId('hc-reviewed'));
  fireEvent.click(screen.getByTestId('hc-use-report'));
  if (language==='es') review();
  else {
    tab('export');
    for (const box of screen.getAllByRole('checkbox')) if (!(box as HTMLInputElement).checked) fireEvent.click(box);
  }
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('CD01 synthetic history review and export', () => {
  it.each([
    null, {}, {blocked: 'false', findings: []}, {blocked:false}, {blocked:false, findings:[null]},
    {blocked:false, findings:[stop]}, {blocked:true, findings:[]},
    {blocked:false, findings:[{...stop, severity:'unknown'}]},
    {blocked:true, findings:[{...stop, code:3}]}, {blocked:true, findings:[{...stop, message:' '}]},
    {blocked:false, findings:[], error:'unexpected'},
  ])('rejects invalid preflight #%#', async body => {
    vi.spyOn(globalThis,'fetch').mockResolvedValue(json(body));
    await expect(api.preflightClinicalNote(note)).rejects.toThrow('Invalid backend response');
  });
  it.each(['STOP','ALERT','CAUTION'])('preserves %s', async severity => {
    const result = { blocked: severity==='STOP', findings: [{...stop, severity, path: 'field'}] };
    vi.spyOn(globalThis,'fetch').mockResolvedValue(json(result));
    await expect(api.preflightClinicalNote(note)).resolves.toEqual(result);
  });
  it.each([{}, {attestation:true}, {attestation:'bad'}, {attestation:'g'.repeat(64)}, {...token,error:'unexpected'}])('rejects invalid receipt #%#', async body => {
    vi.spyOn(globalThis,'fetch').mockResolvedValue(json(body));
    await expect(api.attestHistoryReview(reviewed)).rejects.toThrow('Invalid backend response');
  });
  it.each(LANGUAGES)('$code rejects malformed attestation in reviewed history', async ({code}) => {
    vi.spyOn(globalThis,'fetch').mockImplementation(async input => json(String(input).endsWith('/attest') ? {attestation:'bad'} : {modules:[]}));
    await openHistory(code);
    expect(await screen.findByTestId('hc-attestation-error')).toBeInTheDocument();
    expect(pdf()).toBeDisabled();
  });
  it('never sends an export after HTTP 200 with an empty preflight object', async () => {
    const exported = vi.spyOn(api,'exportClinicalNote').mockResolvedValue({filename:'test.pdf',blob:new Blob()});
    const download = vi.spyOn(api,'downloadBlob').mockImplementation(() => {});
    vi.spyOn(globalThis,'fetch').mockImplementation(async input => json(String(input).endsWith('/attest') ? token : String(input).endsWith('/preflight') ? {} : {modules:[]}));
    await openHistory();
    await waitFor(() => expect(pdf()).toBeEnabled());
    await act(async () => { fireEvent.click(pdf()); });
    expect(exported).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
    expect(screen.getByText('Invalid backend response')).toBeInTheDocument();
  });
  it('recovers after HTTP 503 by explicitly withdrawing and renewing review without editing the report', async () => {
    const requests: string[] = [];
    const download = vi.spyOn(api,'downloadBlob').mockImplementation(() => {});
    vi.spyOn(globalThis,'fetch').mockImplementation(async (input,init) => {
      const path = String(input);
      if (path.endsWith('/attest')) {
        requests.push(String(init?.body));
        return requests.length===1 ? new Response('{}',{status:503}) : json(token);
      }
      if (path.endsWith('/preflight')) return json({blocked:false,findings:[]});
      if (path.endsWith('/export')) return json(await syntheticExport(String(init?.body)));
      return json({modules:[]});
    });
    await openHistory();
    expect(await screen.findByTestId('hc-attestation-error')).toBeInTheDocument();
    expect(pdf()).toBeDisabled();
    expect(requests).toHaveLength(1);
    tab('text');
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    expect(screen.getByTestId('hc-use-report')).toBeDisabled();
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    review();
    await waitFor(() => expect(pdf()).toBeEnabled());
    expect(requests).toHaveLength(2);
    expect(requests[1]).toBe(requests[0]);
    expect(screen.queryByTestId('hc-attestation-error')).toBeNull();
    fireEvent.click(pdf());
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
  });
  it('discards a delayed download when a new history source supersedes the report', async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const exported = vi.spyOn(api,'exportClinicalNote');
    const download = vi.spyOn(api,'downloadBlob').mockImplementation(() => {});
    vi.spyOn(globalThis,'fetch').mockImplementation(async (input,init) => {
      const path = String(input);
      if (path.endsWith('/export')) {
        await pending;
        return json(await syntheticExport(String(init?.body)));
      }
      return json(path.endsWith('/attest') ? token : path.endsWith('/preflight') ? {blocked:false,findings:[]} : {modules:[]});
    });
    await openHistory();
    await waitFor(() => expect(pdf()).toBeEnabled());
    fireEvent.click(pdf());
    await waitFor(() => expect(exported).toHaveBeenCalledOnce());
    tab('text');
    fireEvent.change(screen.getByTestId('hc-input'), {target:{value:'Nuevo dato simulado.'}});
    fireEvent.click(screen.getByTestId('hc-add'));
    await act(async () => { release(); await exported.mock.results[0]!.value; });
    tab('export');
    expect(screen.getByTestId('hc-report-stale')).toBeInTheDocument();
    expect(pdf()).toBeDisabled();
    expect(download).not.toHaveBeenCalled();
  });
  it('requires the latest review after an edit and revert, ignoring an intervening delayed response', async () => {
    const pending: (() => void)[] = [];
    let requests = 0;
    vi.spyOn(globalThis,'fetch').mockImplementation(async input => {
      if (!String(input).endsWith('/attest')) return json({modules:[]});
      if (++requests>1) await new Promise<void>(resolve => { pending.push(resolve); });
      return json(token);
    });
    await openHistory();
    await waitFor(() => expect(pdf()).toBeEnabled());
    tab('discharge');
    const report = screen.getByLabelText('Informe de alta') as HTMLTextAreaElement;
    const original = report.value;
    fireEvent.change(report,{target:{value:original+'\nComentario: estable.'}});
    fireEvent.change(report,{target:{value:original}});
    review();
    expect(pending).toHaveLength(2);
    expect(pdf()).toBeDisabled();
    await act(async () => { pending[0]!(); });
    expect(pdf()).toBeDisabled();
    await act(async () => { pending[1]!(); });
    expect(pdf()).toBeEnabled();
  });
  it('requires a new attestation when reopening an episode and ignores a prior editor response', async () => {
    const pending: (() => void)[] = [];
    vi.spyOn(globalThis,'fetch').mockImplementation(async input => {
      if (!String(input).endsWith('/attest')) return json({modules:[]});
      await new Promise<void>(resolve => { pending.push(resolve); });
      return json(token);
    });
    await openHistory('es', <RecoverableEpisode/>);
    expect(pdf()).toBeDisabled();
    fireEvent.click(screen.getByTestId('recover'));
    review();
    expect(pending).toHaveLength(2);
    await act(async () => { pending[0]!(); });
    expect(pdf()).toBeDisabled();
    await act(async () => { pending[1]!(); });
    expect(pdf()).toBeEnabled();
  });
});
