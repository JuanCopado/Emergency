// @vitest-environment-options {"url":"http://127.0.0.1:49157"}
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { ClinicalNoteDraftProvider } from './draft';
import IntegrationPanel from './IntegrationPanel';
import { hasLocalIdentifierLabel } from './privacy';
import type { NoteField } from './textStructuring';
import { sha256Hex } from './ocr/sidecarJson';

vi.mock('../lib/score-pdf', () => ({ readPdf: vi.fn(async () => []) }));
const empty: Record<NoteField, string> = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
const IMAGE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 7, 7, 7]);
const LAB = 'Paciente: JUAN PRUEBA\nNHC: SX0001\nAnalitica:\nFecha extraccion: 2026-11-29 08:15\nPotasio 5,1 mmol/L\nCreatinina 1,62 mg/dL';
const run = (text: string) => ({ text, line_conf: text.split('\n').map(() => 0.95) });
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
let SHA = '';

type Mode = 'ok' | 'down' | 'mismatch' | 'fail';
function mockService(mode: Mode, a = LAB, b = LAB) {
  const calls: string[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input); calls.push(url);
    if (mode === 'down') throw new TypeError('network');
    if (url.endsWith('/health')) return new Response(JSON.stringify({ service: 'emergency-ocr-local', ready: true, languages: ['es', 'pt', 'en'], engines: { tesseract: '5' } }), { status: 200 });
    if (mode === 'fail') return new Response(JSON.stringify({ error: 'recognition_failed' }), { status: 500 });
    const sha = mode === 'mismatch' ? 'f'.repeat(64) : SHA;
    return new Response(JSON.stringify({ engines: { tesseract: '5', rapidocr: '1' }, seconds: 2, pages: [{ page: 1, image_sha256: sha, image_mime: 'image/png', image_b64: b64(IMAGE), tesseract: run(a), rapidocr: run(b) }] }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetcher);
  return calls;
}
beforeAll(async () => { SHA = await sha256Hex(IMAGE.buffer.slice(0) as ArrayBuffer); URL.createObjectURL = vi.fn(() => 'blob:image'); URL.revokeObjectURL = vi.fn(); });
beforeEach(() => { vi.stubEnv('VITE_INDIVIDUAL_INSTALLATION', '1'); vi.stubEnv('VITE_BUILD_REVISION', '1'.repeat(40)); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function setup(language = 'es') {
  render(<ClinicalNoteDraftProvider><IntegrationPanel current={empty} onApply={vi.fn()} onUseAsReport={() => 'added'} hasIdentifier={hasLocalIdentifierLabel} /></ClinicalNoteDraftProvider>);
  fireEvent.change(screen.getByTestId('integration-input-language'), { target: { value: language } });
}
async function choose(name = 'analitica.pdf', type = 'application/pdf') {
  const data = new Uint8Array([37, 80, 68, 70, 45]);
  const file = new File([data], name, { type });
  Object.defineProperty(file, 'arrayBuffer', { value: async () => data.buffer });
  await screen.findByTestId('ocr-service-ready');
  fireEvent.change(screen.getByTestId('ocr-document'), { target: { files: [file] } });
}

describe('OCR direct upload (PDF or image, local service, review on the same screen)', () => {
  it('a PDF is read by the local service and its original page appears with no JSON handled by the user', async () => {
    const calls = mockService('ok'); setup(); await choose();
    expect(await screen.findByTestId('ocr-page')).toBeTruthy();
    expect(screen.getByTestId('ocr-image')).toBeTruthy();
    expect(screen.queryByTestId('ocr-image-missing')).toBeNull();
    expect(calls).toEqual(['/api/clinical-note/ocr/health', '/api/clinical-note/ocr/recognize']);
    expect((screen.getByTestId('ocr-advanced') as HTMLDetailsElement).open).toBe(false);
  });
  it('safeguards are unchanged: nothing reaches the integration until identity and each field are confirmed', async () => {
    mockService('ok'); setup(); await choose(); await screen.findByTestId('ocr-page');
    const apply = screen.getByTestId('ocr-apply') as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    fireEvent.click(screen.getByTestId('ocr-identity-confirm'));
    expect(apply.disabled).toBe(true);
    for (const field of screen.getAllByTestId('ocr-field')) fireEvent.click(within(field).getByTestId('ocr-field-confirm'));
    await waitFor(() => expect(apply.disabled).toBe(false));
    fireEvent.click(apply);
    await waitFor(() => expect(screen.getByTestId('integration-docs').textContent).toMatch(/analitica/));
    expect(screen.queryByTestId('integration-ocr-reconfirm')).toBeNull();
  });
  it('engines that disagree leave the field illegible also on the direct path', async () => {
    mockService('ok', LAB, LAB.replace('1,62', '1,82')); setup(); await choose(); await screen.findByTestId('ocr-page');
    const illegible = screen.getAllByTestId('ocr-field').filter(field => within(field).queryByTestId('ocr-field-confirm') === null);
    expect(illegible.length).toBeGreaterThan(0);
  });
  it('removes a reviewed source and its original without restoring old confirmations', async () => {
    mockService('ok'); setup(); await choose(); await screen.findByTestId('ocr-image');
    fireEvent.click(screen.getByTestId('ocr-identity-confirm'));
    for (const field of screen.getAllByTestId('ocr-field')) fireEvent.click(within(field).getByTestId('ocr-field-confirm'));
    fireEvent.click(screen.getByTestId('ocr-apply'));
    expect(screen.getByTestId('ocr-reviewed-originals')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar documento' }));
    expect(screen.queryByTestId('ocr-reviewed-originals')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ocr-page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ocr-apply')).not.toBeInTheDocument();
    await choose(); await screen.findByTestId('ocr-image');
    expect(screen.getByTestId('ocr-identity-confirm')).not.toBeChecked();
    expect(screen.getByTestId('ocr-apply')).toBeDisabled();
  });
  it('accepts a manually reviewed transcript only after identity and keeps the verified original across remount', async () => {
    const a = 'Historia: niega dolor torácico.';
    const b = 'Historia: niega dolor toracico.';
    mockService('ok', a, b);
    const onApply = vi.fn();
    const tree = (open: boolean) => <ClinicalNoteDraftProvider>{open && <IntegrationPanel current={empty} onApply={onApply}
      onUseAsReport={() => 'added'} hasIdentifier={hasLocalIdentifierLabel} />}</ClinicalNoteDraftProvider>;
    const { rerender } = render(tree(true));
    fireEvent.change(screen.getByTestId('integration-input-language'), { target: { value: 'es' } });
    await choose();
    await screen.findByTestId('ocr-image');
    const narrative = within(screen.getByTestId('ocr-transcript'));
    fireEvent.click(narrative.getByText('Transcripción revisada', { selector: 'summary' }));
    expect(narrative.getByText(a)).toBeVisible();
    expect(narrative.getByText(b)).toBeVisible();
    const edit = narrative.getByRole('textbox');
    const textCheck = narrative.getByRole('checkbox');
    const accept = narrative.getByRole('button');
    expect(edit).toHaveValue('');
    fireEvent.change(edit, { target: { value: a } });
    expect(textCheck).toBeDisabled();
    expect(accept).toBeDisabled();
    fireEvent.click(screen.getByTestId('ocr-identity-confirm'));
    fireEvent.click(textCheck);
    // C47 FID06-v2: the rows each engine read on this rejected page must be reviewed on the image first
    expect(accept).toBeDisabled();
    expect(narrative.getByTestId('ocr-transcript-pending-first')).toBeVisible();
    expect(screen.getAllByTestId('ocr-pending-row').map(row => row.getAttribute('data-engine'))).toEqual(['tesseract', 'rapidocr']);
    screen.getAllByTestId('ocr-pending-reviewed').forEach(box => fireEvent.click(box));
    expect(accept).toBeEnabled();
    fireEvent.change(edit, { target: { value: `${a} No se registran datos personales.` } });
    expect(textCheck).not.toBeChecked();
    expect(accept).toBeDisabled();
    fireEvent.click(textCheck);
    fireEvent.click(accept);
    expect(screen.getByTestId('integration-docs')).toHaveTextContent('analitica.pdf');
    expect(onApply).not.toHaveBeenCalled(); // The transcript becomes a source, not an unreviewed clinical-note edit.
    rerender(tree(false));
    rerender(tree(true));
    const originals = screen.getByTestId('ocr-reviewed-originals');
    fireEvent.click(within(originals).getByText('Imágenes originales de las páginas'));
    expect(within(originals).getByRole('img')).toHaveAttribute('src', 'blob:image');
  });
  it('without the document language chosen the direct input is disabled', () => {
    mockService('ok');
    render(<ClinicalNoteDraftProvider><IntegrationPanel current={empty} onApply={vi.fn()} onUseAsReport={() => 'added'} hasIdentifier={hasLocalIdentifierLabel} /></ClinicalNoteDraftProvider>);
    expect((screen.getByTestId('ocr-document') as HTMLInputElement).disabled).toBe(true);
  });
  it('unsupported OCR languages (Arabic, Hindi) never reach the service', () => {
    const calls = mockService('ok'); setup('ar');
    expect((screen.getByTestId('ocr-document') as HTMLInputElement).disabled).toBe(true);
    expect(calls.filter(url => url.includes('/recognize'))).toHaveLength(0);
  });
  it('a service that is not running is explained and nothing is incorporated', async () => {
    const calls = mockService('down'); setup();
    fireEvent.click(await screen.findByTestId('ocr-service-down'));
    expect(screen.getByTestId('integration-extra-text')).toHaveFocus();
    expect(screen.getByTestId('ocr-document')).toBeDisabled();
    expect(screen.getByText(/OCR no disponible en esta instalación/)).toBeVisible();
    expect(calls).toEqual(['/api/clinical-note/ocr/health']);
    expect(screen.queryByTestId('ocr-page')).toBeNull();
  });
  it('a page image whose SHA-256 differs from the declared one is refused', async () => {
    mockService('mismatch'); setup(); await choose();
    await waitFor(() => expect(screen.getByTestId('ocr-message').textContent).toMatch(/SHA-256/));
    expect(screen.queryByTestId('ocr-page')).toBeNull();
  });
  it('a recognition failure and an unsupported file type are reported without a partial reading', async () => {
    mockService('fail'); setup(); await choose();
    await waitFor(() => expect(screen.getByTestId('ocr-message').textContent).toMatch(/No se pudo leer/));
    expect(screen.queryByTestId('ocr-page')).toBeNull();
    await choose('notas.txt', 'text/plain');
    await waitFor(() => expect(screen.getByTestId('ocr-message').textContent).toMatch(/Formato no admitido/));
  });
  it('the interface translation is declared apart from the OCR evidence of the document language', () => {
    mockService('ok'); setup('es');
    expect(screen.getByTestId('ocr-evidence').textContent).toMatch(/20 documentos sintéticos/);
    expect(screen.getByTestId('ocr-evidence').textContent).toMatch(/no implica/);
  });
});
