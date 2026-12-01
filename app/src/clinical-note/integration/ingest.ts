/**
 * Reads a user-selected file into a SourceDoc entirely in the browser. PDFs use the text layer through the existing
 * `readPdf` (pdf.js); nothing is uploaded. Files with no readable text (scans, images) are registered as such and are
 * NEVER sent to any service from here: transcribe them, or use the MCDT upload, which needs explicit authorisation.
 */
import { readPdf } from '../../lib/score-pdf';
import { makeDoc, type SourceDoc } from './engine';

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_BYTES = 12 * 1024 * 1024;
export const MAX_DOC_CHARACTERS = 400_000;
const TEXT_EXT = /\.(txt|md|csv|json|xml)$/i;
const IMAGE_EXT = /\.(png|jpe?g|webp|tiff?|bmp|gif|heic)$/i;

export type IngestOutcome =
  | { status: 'ok'; doc: SourceDoc }
  | { status: 'scanned'; doc: SourceDoc }
  | { status: 'error'; reason: 'too_large' | 'unsupported' | 'unreadable' | 'too_long'; name: string };

let sequence = 0;
export const newDocId = () => globalThis.crypto?.randomUUID?.() ?? `doc-${Date.now().toString(36)}-${++sequence}`;

export async function ingestFile(file: File, signal: AbortSignal): Promise<IngestOutcome> {
  const name = file.name;
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(name);
  const isText = file.type.startsWith('text/') || file.type === 'application/json' || file.type === 'application/xml' || TEXT_EXT.test(name);
  const isImage = file.type.startsWith('image/') || IMAGE_EXT.test(name);
  if (isImage || (!isPdf && !isText)) {
    if (!isImage) return { status: 'error', reason: 'unsupported', name };
    return { status: 'scanned', doc: makeDoc({ id: newDocId(), name, kind: 'pdf', text: '', scanned: true, docDate: null }) };
  }
  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) return { status: 'error', reason: 'too_large', name };
    try {
      const blocks = await readPdf(file, signal);
      const text = blocks.map(block => block.lines.join('\n')).join('\n\n').trim();
      const pages = blocks.reduce((max, block) => Math.max(max, block.pageNumber ?? 0), 0) || null;
      if (!text) return { status: 'scanned', doc: makeDoc({ id: newDocId(), name, kind: 'pdf', text: '', scanned: true, pages, docDate: null }) };
      if (text.length > MAX_DOC_CHARACTERS) return { status: 'error', reason: 'too_long', name };
      return { status: 'ok', doc: makeDoc({ id: newDocId(), name, kind: 'pdf', text, pages }) };
    } catch {
      return { status: 'error', reason: 'unreadable', name };
    }
  }
  if (file.size > MAX_TEXT_BYTES) return { status: 'error', reason: 'too_large', name };
  try {
    const text = (await file.text()).replace(/\r\n?/g, '\n');
    if (text.length > MAX_DOC_CHARACTERS) return { status: 'error', reason: 'too_long', name };
    return { status: 'ok', doc: makeDoc({ id: newDocId(), name, kind: 'text', text }) };
  } catch {
    return { status: 'error', reason: 'unreadable', name };
  }
}
