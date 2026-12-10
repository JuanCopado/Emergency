// @vitest-environment-options {"url":"http://127.0.0.1:49157"}
/**
 * C47 FID06-v2 · páginas ACEPTADAS del control de Codex en la interfaz: presentación, bloqueo, transferencia, almacenamiento en el
 * borrador y reapertura. Lecturas reales de los dos motores (`ocr/__fixtures__/fid06-v2/readings_control_5cf3ac03_codex.json`);
 * las imágenes son bytes sintéticos cuyos SHA-256 sustituyen a los del control (el servicio exige que coincidan).
 * Datos ficticios. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { ClinicalNoteDraftProvider, useNoteDraftField } from './draft';
import IntegrationPanel from './IntegrationPanel';
import { hasLocalIdentifierLabel } from './privacy';
import type { NoteField } from './textStructuring';
import { sha256Hex } from './ocr/sidecarJson';
import control from './ocr/__fixtures__/fid06-v2/readings_control_5cf3ac03_codex.json';

vi.mock('../lib/score-pdf', () => ({ readPdf: vi.fn(async () => []) }));
const empty: Record<NoteField, string> = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };
const IMAGES = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 1]), new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 2, 2])];
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
let SHAS: string[] = [];

function mockService() {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/health')) return new Response(JSON.stringify({ service: 'emergency-ocr-local', ready: true, languages: ['es'], engines: control.engines }), { status: 200 });
    const pages = control.pages.map((page, index) => ({ ...page, image_sha256: SHAS[index], image_b64: b64(IMAGES[index] as Uint8Array) }));
    return new Response(JSON.stringify({ ...control, seconds: 2, pages }), { status: 200 });
  }));
}
beforeAll(async () => {
  SHAS = await Promise.all(IMAGES.map(bytes => sha256Hex(bytes.buffer.slice(0) as ArrayBuffer)));
  URL.createObjectURL = vi.fn(() => 'blob:image'); URL.revokeObjectURL = vi.fn();
});
beforeEach(() => { vi.stubEnv('VITE_INDIVIDUAL_INSTALLATION', '1'); vi.stubEnv('VITE_BUILD_REVISION', '1'.repeat(40)); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

/** What the draft actually stores for the integration (the episode's in-memory store). */
function StoredDocs() {
  const [state] = useNoteDraftField('integration');
  return <pre data-testid="stored-docs">{JSON.stringify(state.docs.filter(doc => doc.ocr))}</pre>;
}
const stored = () => JSON.parse(screen.getByTestId('stored-docs').textContent ?? '[]') as { id: string; text: string; ocrEvidence?: { pages: { page: number; imageSha256: string }[]; links: { label: string; pages: number[]; imageSha256: string[]; fragments: { page: number; engine: string; fragment: string }[] }[]; reviewedRows: { page: number; imageSha256: string; engine: string; fragment: string; valueMissing: boolean; continuation: boolean; reviewer: string | null; reviewedAt: string | null }[] } }[];

describe('FID06-v2 control · páginas aceptadas en la interfaz', () => {
  it('Beta y Gamma se muestran, bloquean, se transfieren, se guardan y siguen tras reabrir', async () => {
    mockService();
    const tree = (open: boolean) => <ClinicalNoteDraftProvider>{open && <IntegrationPanel current={empty} onApply={vi.fn()} onUseAsReport={() => 'added'} hasIdentifier={hasLocalIdentifierLabel} />}<StoredDocs /></ClinicalNoteDraftProvider>;
    const { rerender } = render(tree(true));
    fireEvent.change(screen.getByTestId('integration-input-language'), { target: { value: 'es' } });
    await screen.findByTestId('ocr-service-ready');
    const file = new File([new Uint8Array([37, 80, 68, 70])], 'control.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'arrayBuffer', { value: async () => new Uint8Array([37, 80, 68, 70]).buffer });
    fireEvent.change(screen.getByTestId('ocr-document'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getAllByTestId('ocr-image')).toHaveLength(2));
    const [p1, p2] = screen.getAllByTestId('ocr-page').map(element => within(element));

    // presentación: la relación de Beta en ambas páginas, Gamma sin cifra, cada fila con su motor
    expect(p1!.queryByTestId('ocr-page-rejected')).toBeNull();
    expect(p2!.queryByTestId('ocr-page-rejected')).toBeNull();
    expect(p1!.getByTestId('ocr-field-continuation')).toHaveTextContent('1–2');
    expect(p1!.queryByTestId('ocr-pending-rows')).toBeNull(); // todas sus filas son campos
    expect(p2!.getByTestId('ocr-pending-rows')).toHaveTextContent('Filas leídas que no son campos');
    expect(p2!.getByTestId('ocr-pending-rows')).not.toHaveTextContent('rechazada');
    const rows = p2!.getAllByTestId('ocr-pending-row');
    expect(rows.map(row => row.getAttribute('data-engine'))).toEqual(['tesseract', 'tesseract', 'tesseract', 'rapidocr', 'rapidocr', 'rapidocr']);
    expect(rows.filter(row => within(row).queryByTestId('ocr-pending-continuation')).map(row => row.textContent)).toEqual([expect.stringContaining('Repetido en muestra nueva'), expect.stringContaining('Repetido en muestra nueva')]);
    expect(rows.filter(row => within(row).queryByTestId('ocr-pending-value-missing')).map(row => row.textContent)).toEqual([expect.stringContaining('Gamma EE mg/dL'), expect.stringContaining('Gamma mg/dL')]);
    expect(p2!.getAllByTestId('ocr-field-confirm')).toHaveLength(1); // solo Epsilon; Gamma nunca es un campo con valor

    // confirmar identidad y los tres valores ya no basta para la página 2
    for (const page of [p1!, p2!]) { fireEvent.click(page.getByTestId('ocr-identity-confirm')); page.getAllByTestId('ocr-field-confirm').forEach(button => fireEvent.click(button)); }
    expect(p2!.getByTestId('ocr-blockers')).toHaveTextContent('filas');
    expect(screen.getByTestId('ocr-pending')).toBeTruthy();
    const boxes = p2!.getAllByTestId('ocr-pending-reviewed');
    boxes.forEach(box => fireEvent.click(box));
    expect(p2!.queryByTestId('ocr-blockers')).toBeNull();
    fireEvent.click(boxes[1]!); // desmarcar Gamma invalida de nuevo la página
    expect(p2!.getByTestId('ocr-blockers')).toBeTruthy();
    fireEvent.click(boxes[1]!);
    expect(screen.queryByTestId('ocr-pending')).toBeNull();

    // transferencia: un documento con las dos páginas, su texto y su procedencia
    fireEvent.click(screen.getByTestId('ocr-apply'));
    const docs = stored();
    expect(docs).toHaveLength(1);
    const lines = docs[0]!.text.split('\n');
    expect(lines).toEqual([
      'Muestra: 2026-12-02 08:00', 'alpha 12,4 mg/L', 'beta 4,2 mmol/L (continúa en pág. 2)',
      'Muestra: 2026-12-02 08:00', 'epsilon 15 mg/L', 'Beta (cont.) Repetido en muestra nueva [pág. 1–2]',
      'gamma ILEGIBLE - verificar original [pág. 2]', 'delta - fila no transcrita, verificar original [pág. 2]',
    ]);
    const evidence = docs[0]!.ocrEvidence!;
    expect(evidence.pages).toEqual([{ page: 1, imageSha256: SHAS[0] }, { page: 2, imageSha256: SHAS[1] }]);
    expect(evidence.links).toEqual([{ label: 'beta', pages: [1, 2], imageSha256: SHAS, previousNotFound: false, fragments: [
      { page: 1, engine: 'tesseract', fragment: 'Beta 4,2 mmol/L' },
      { page: 2, engine: 'tesseract', fragment: 'Beta (cont.) Repetido en muestra nueva' },
      { page: 2, engine: 'rapidocr', fragment: 'Beta (cont.) Repetido en muestra nueva' }] }]);
    expect(evidence.reviewedRows).toHaveLength(6);
    expect(evidence.reviewedRows.every(row => row.imageSha256 === SHAS[1] && row.reviewer === 'physician' && !!row.reviewedAt)).toBe(true);
    expect(evidence.reviewedRows.filter(row => row.valueMissing).map(row => row.fragment)).toEqual(['Gamma EE mg/dL', 'Gamma mg/dL']);
    expect(screen.queryAllByTestId('ocr-page')).toHaveLength(0);

    // reapertura: se cierra y se vuelve a abrir la integración; el borrador conserva texto, procedencia y originales
    rerender(tree(false));
    expect(stored()).toEqual(docs);
    rerender(tree(true));
    expect(stored()).toEqual(docs);
    expect(screen.getByTestId('integration-docs')).toHaveTextContent('control');
    const originals = screen.getByTestId('ocr-reviewed-originals');
    fireEvent.click(within(originals).getByText('Imágenes originales de las páginas'));
    expect(within(originals).getAllByRole('img')).toHaveLength(2);
    expect(screen.queryAllByTestId('ocr-page')).toHaveLength(0); // nada revisado reaparece como pendiente ni se re-confirma
  });
});
