/**
 * OCR backend contract and the Node sidecar implementation. The sidecar runs Tesseract and RapidOCR on this device only; the file
 * path never leaves it and no network call is made. A browser (WASM) backend is NOT implemented here: tesseract.js and
 * onnxruntime-web would need their language data and models bundled with the app — No verificado.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readPage, type OcrEngineRun, type PageReading } from './agreement';

export type RawPage = { page: number; imageSha256: string; tesseract: OcrEngineRun; rapidocr: OcrEngineRun };
export type OcrBackend = { id: string; local: true; recognize(path: string, language: string, signal?: AbortSignal): Promise<{ engines: Record<string, string>; pages: RawPage[] }> };

/** Document-level result: every page decided by the agreement rule. Nothing here is a note fact yet; see review.ts. */
export type OcrDocumentReading = { name: string; language: string; engines: Record<string, string>; pages: PageReading[]; seconds: number };

const run = promisify(execFile);

export function sidecarBackend(scriptPath: string, python = 'python3'): OcrBackend {
  return {
    id: 'local-sidecar', local: true,
    async recognize(path, language, signal) {
      const { stdout } = await run(python, [scriptPath, path, '--lang', language], { maxBuffer: 64 * 1024 * 1024, signal });
      const parsed = JSON.parse(stdout) as { error?: string; engines: Record<string, string>; pages: { page: number; image_sha256: string; tesseract: { text: string; line_conf: number[] }; rapidocr: { text: string; line_conf: number[] } }[] };
      if (parsed.error) throw new Error(parsed.error);
      const tess = parsed.engines.tesseract ?? '';
      const rapid = parsed.engines.rapidocr ?? '';
      return {
        engines: parsed.engines,
        pages: parsed.pages.map(entry => ({
          page: entry.page, imageSha256: entry.image_sha256,
          tesseract: { id: 'tesseract', version: tess, text: entry.tesseract.text, lineConf: entry.tesseract.line_conf },
          rapidocr: { id: 'rapidocr', version: rapid, text: entry.rapidocr.text, lineConf: entry.rapidocr.line_conf },
        })),
      };
    },
  };
}

export async function ocrDocument(backend: OcrBackend, path: string, name: string, language: string, signal?: AbortSignal): Promise<OcrDocumentReading> {
  const started = performance.now();
  const { engines, pages } = await backend.recognize(path, language, signal);
  return { name, language, engines, seconds: (performance.now() - started) / 1000, pages: pages.map(page => readPage({ language, page: page.page, imageSha256: page.imageSha256, labelEngine: page.tesseract, otherEngine: page.rapidocr })) };
}
