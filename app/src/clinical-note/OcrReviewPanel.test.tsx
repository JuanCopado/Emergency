import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { ClinicalNoteDraftProvider } from './draft';
import IntegrationPanel from './IntegrationPanel';
import { hasLocalIdentifierLabel } from './privacy';
import type { NoteField } from './textStructuring';
import { sha256Hex } from './ocr/sidecarJson';

vi.mock('../lib/score-pdf', () => ({ readPdf: vi.fn(async () => []) }));
const empty: Record<NoteField, string> = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
const IMAGE = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);
let SHA = '';
const LAB = 'Paciente: JUAN PRUEBA\nNHC: SX0001\nAnalitica:\nFecha extraccion: 2026-11-29 08:15\nPotasio 5,1 mmol/L\nCreatinina 1,62 mg/dL';
const run = (text: string) => ({ text, line_conf: text.split('\n').map(() => 0.95) });
const sidecar = (a: string, b: string) => JSON.stringify({ engines: { tesseract: '5.3', rapidocr: '1.2' }, pages: [{ page: 1, image_sha256: SHA, tesseract: run(a), rapidocr: run(b) }] });
const fileOf = (name: string, content: BlobPart, type: string) => {
  const file = new File([content], name, { type });
  Object.defineProperty(file, 'text', { value: async () => (typeof content === 'string' ? content : '') });
  Object.defineProperty(file, 'arrayBuffer', { value: async () => (content instanceof Uint8Array ? content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) : new ArrayBuffer(0)) });
  return file;
};

beforeAll(async () => { SHA = await sha256Hex(IMAGE.buffer.slice(0) as ArrayBuffer); URL.createObjectURL = vi.fn(() => 'blob:image'); URL.revokeObjectURL = vi.fn(); });

function setup(language = 'es') {
  render(<ClinicalNoteDraftProvider><IntegrationPanel current={empty} onApply={vi.fn()} onUseAsReport={() => 'added'} hasIdentifier={hasLocalIdentifierLabel} /></ClinicalNoteDraftProvider>);
  fireEvent.change(screen.getByTestId('integration-input-language'), { target: { value: language } });
}
const loadSidecar = async (a = LAB, b = LAB) => { fireEvent.change(screen.getByTestId('ocr-sidecar'), { target: { files: [fileOf('lab.json', sidecar(a, b), 'application/json')] } }); await screen.findByTestId('ocr-page'); };
const loadImage = async () => { fireEvent.change(screen.getByTestId('ocr-images'), { target: { files: [fileOf('p1.png', IMAGE, 'image/png')] } }); await screen.findByTestId('ocr-image'); };

describe('OCR review panel', () => {
  it('asks for the document language first', () => {
    render(<ClinicalNoteDraftProvider><IntegrationPanel current={empty} onApply={vi.fn()} onUseAsReport={() => 'added'} hasIdentifier={hasLocalIdentifierLabel} /></ClinicalNoteDraftProvider>);
    expect(screen.getByTestId('ocr-language-needed')).toBeTruthy();
    expect((screen.getByTestId('ocr-sidecar') as HTMLInputElement).disabled).toBe(true);
  });
  it('refuses unsupported languages', () => {
    setup('ar');
    expect(screen.getByTestId('ocr-unsupported')).toBeTruthy();
    expect((screen.getByTestId('ocr-sidecar') as HTMLInputElement).disabled).toBe(true);
  });
  it('rejects a malformed engine file without building a partial reading', async () => {
    setup();
    fireEvent.change(screen.getByTestId('ocr-sidecar'), { target: { files: [fileOf('bad.json', '{"pages":[{"page":1}]}', 'application/json')] } });
    await waitFor(() => expect(screen.getByTestId('ocr-message').textContent).toMatch(/válido/));
    expect(screen.queryByTestId('ocr-page')).toBeNull();
  });
  it('cannot confirm identity or fields without the original image', async () => {
    setup(); await loadSidecar();
    expect(screen.getByTestId('ocr-image-missing')).toBeTruthy();
    expect((screen.getByTestId('ocr-identity-confirm') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByTestId('ocr-apply') as HTMLButtonElement).disabled).toBe(true);
  });
  it('an image whose SHA-256 differs from the one the engines read is not accepted', async () => {
    setup(); await loadSidecar();
    const digest = vi.spyOn(crypto.subtle, 'digest');
    await act(async () => {
      fireEvent.change(screen.getByTestId('ocr-images'), { target: { files: [fileOf('other.png', new Uint8Array([9, 9, 9]), 'image/png')] } });
      await waitFor(() => expect(digest).toHaveBeenCalled());
      await Promise.all(digest.mock.results.map(result => result.value));
    });
    digest.mockRestore();
    expect(screen.queryByTestId('ocr-image')).toBeNull();
    expect((screen.getByTestId('ocr-identity-confirm') as HTMLInputElement).disabled).toBe(true);
  });
  it('nothing reaches the integration until identity and every field are confirmed, one by one', async () => {
    setup(); await loadSidecar(); await loadImage();
    const apply = screen.getByTestId('ocr-apply') as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    fireEvent.click(screen.getByTestId('ocr-identity-confirm'));
    expect(apply.disabled).toBe(true);
    for (const field of screen.getAllByTestId('ocr-field')) fireEvent.click(within(field).getByTestId('ocr-field-confirm'));
    await waitFor(() => expect(apply.disabled).toBe(false));
    fireEvent.click(apply);
    await waitFor(() => expect(screen.getByTestId('integration-docs').textContent).toMatch(/lab/));
    expect(screen.queryByTestId('integration-blocked')).toBeNull();
  });
  it('a field where the engines disagree is illegible and never carries a value', async () => {
    setup(); await loadSidecar(LAB, LAB.replace('1,62', '1,82')); await loadImage();
    const illegible = screen.getAllByTestId('ocr-field').filter(field => within(field).queryByTestId('ocr-field-confirm') === null);
    expect(illegible.length).toBeGreaterThan(0);
    expect(illegible[0]?.textContent).toMatch(/Ilegible/);
    expect(within(illegible[0] as HTMLElement).queryByTestId('ocr-field-value')).toBeNull();
  });
  it('an OCR document in quarantine offers no generic «same patient» button', async () => {
    setup(); await loadSidecar(); await loadImage();
    fireEvent.click(screen.getByTestId('ocr-identity-confirm'));
    for (const field of screen.getAllByTestId('ocr-field')) fireEvent.click(within(field).getByTestId('ocr-field-confirm'));
    fireEvent.click(screen.getByTestId('ocr-apply'));
    await waitFor(() => expect(screen.getByTestId('integration-docs')).toBeTruthy());
    expect(screen.queryByTestId('integration-ocr-reconfirm')).toBeNull();
  });
});
