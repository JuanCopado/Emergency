import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readPdf } from '../../lib/score-pdf';
import { ingestFile, MAX_PDF_BYTES } from './ingest';

vi.mock('../../lib/score-pdf', () => ({ readPdf: vi.fn() }));
const signal = () => new AbortController().signal;
const file = (name: string, type: string, content = 'x', size?: number) => {
  const made = new File([content], name, { type });
  if (size !== undefined) Object.defineProperty(made, 'size', { value: size });
  return made;
};

describe('local ingestion', () => {
  beforeEach(() => { vi.mocked(readPdf).mockReset(); });

  it('reads the text layer of a PDF locally and keeps page numbers', async () => {
    vi.mocked(readPdf).mockResolvedValue([
      { label: 'p1', lines: ['Fecha: 12/11/2026', 'Hb 12,1 g/dL'], blockNumber: 1, pageNumber: 1 },
      { label: 'p2', lines: ['K 5,6 mmol/L'], blockNumber: 1, pageNumber: 2 },
    ]);
    const result = await ingestFile(file('lab.pdf', 'application/pdf'), signal());
    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.doc).toMatchObject({ kind: 'pdf', pages: 2, scanned: false, docDate: '2026-11-12' });
      expect(result.doc.text).toContain('Hb 12,1 g/dL');
    }
  });

  it('registers a PDF without a text layer as scanned and does not invent text', async () => {
    vi.mocked(readPdf).mockResolvedValue([]);
    const result = await ingestFile(file('scan.pdf', 'application/pdf'), signal());
    expect(result.status).toBe('scanned');
    if (result.status === 'scanned') expect(result.doc).toMatchObject({ text: '', scanned: true });
  });

  it('registers images as scanned and never calls a reader or a service', async () => {
    const result = await ingestFile(file('ecg.png', 'image/png'), signal());
    expect(result.status).toBe('scanned');
    expect(readPdf).not.toHaveBeenCalled();
  });

  it('reads plain text and rejects unsupported or oversized files', async () => {
    const text = await ingestFile(file('hc.txt', 'text/plain', 'Motivo de consulta: disnea\r\nPlan: ingreso'), signal());
    expect(text.status === 'ok' && text.doc.text).toBe('Motivo de consulta: disnea\nPlan: ingreso');
    expect(await ingestFile(file('informe.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), signal()))
      .toMatchObject({ status: 'error', reason: 'unsupported' });
    expect(await ingestFile(file('big.pdf', 'application/pdf', 'x', MAX_PDF_BYTES + 1), signal())).toMatchObject({ status: 'error', reason: 'too_large' });
  });

  it('reports an unreadable PDF as an error without a partial document', async () => {
    vi.mocked(readPdf).mockImplementation(async () => { throw new Error('boom'); });
    expect(await ingestFile(file('bad.pdf', 'application/pdf'), signal())).toMatchObject({ status: 'error', reason: 'unreadable' });
  });
});
