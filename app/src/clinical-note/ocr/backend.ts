/**
 * OCR backend contract and the Node sidecar implementation. The sidecar runs Tesseract and RapidOCR on this device only; the file
 * path never leaves it and no network call is made. A browser (WASM) backend is NOT implemented here: tesseract.js and
 * onnxruntime-web would need their language data and models bundled with the app — No verificado.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readPage, type PageReading } from './agreement';
import { parseSidecar, type RawPage } from './sidecarJson';

export type { RawPage };
export type OcrBackend = { id: string; local: true; recognize(path: string, language: string, signal?: AbortSignal): Promise<{ engines: Record<string, string>; pages: RawPage[] }> };

/** Document-level result: every page decided by the agreement rule. Nothing here is a note fact yet; see review.ts. */
export type OcrDocumentReading = { name: string; language: string; engines: Record<string, string>; pages: PageReading[]; seconds: number };

const run = promisify(execFile);

export function sidecarBackend(scriptPath: string, python = 'python3'): OcrBackend {
  return {
    id: 'local-sidecar', local: true,
    async recognize(path, language, signal) {
      const { stdout } = await run(python, [scriptPath, path, '--lang', language], { maxBuffer: 64 * 1024 * 1024, signal });
      return parseSidecar(stdout);
    },
  };
}

export async function ocrDocument(backend: OcrBackend, path: string, name: string, language: string, signal?: AbortSignal): Promise<OcrDocumentReading> {
  const started = performance.now();
  const { engines, pages } = await backend.recognize(path, language, signal);
  return { name, language, engines, seconds: (performance.now() - started) / 1000, pages: pages.map(page => readPage({ language, page: page.page, imageSha256: page.imageSha256, labelEngine: page.tesseract, otherEngine: page.rapidocr })) };
}
