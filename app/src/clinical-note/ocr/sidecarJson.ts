/**
 * Browser-safe reading of the JSON printed by sidecar/ocr_engines.py. The UI never runs an OCR engine: the physician loads the
 * sidecar output and the page images it hashed; the agreement rule (agreement.ts) then runs here, on this device only.
 */
import type { OcrEngineRun } from './agreement';

export type RawPage = { page: number; imageSha256: string; tesseract: OcrEngineRun; rapidocr: OcrEngineRun };
export type SidecarOutput = { engines: Record<string, string>; pages: RawPage[] };

type JsonRun = { text: string; line_conf: number[] };
type JsonOutput = { error?: string; engines: Record<string, string>; pages: { page: number; image_sha256: string; tesseract: JsonRun; rapidocr: JsonRun }[] };

const isRun = (value: unknown): value is JsonRun => typeof value === 'object' && value !== null && typeof (value as JsonRun).text === 'string' && Array.isArray((value as JsonRun).line_conf);

/** Throws on anything that is not exactly the documented shape: a malformed file must never become a partial reading. */
export function parseSidecar(json: string): SidecarOutput {
  const parsed = JSON.parse(json) as JsonOutput;
  if (parsed.error) throw new Error(parsed.error);
  if (!parsed.engines || typeof parsed.engines !== 'object' || !Array.isArray(parsed.pages) || parsed.pages.length === 0) throw new Error('invalid_sidecar_output');
  const tess = parsed.engines.tesseract ?? ''; const rapid = parsed.engines.rapidocr ?? '';
  return {
    engines: parsed.engines,
    pages: parsed.pages.map(entry => {
      if (typeof entry.page !== 'number' || !/^[0-9a-f]{64}$/.test(entry.image_sha256 ?? '') || !isRun(entry.tesseract) || !isRun(entry.rapidocr)) throw new Error('invalid_sidecar_output');
      return {
        page: entry.page, imageSha256: entry.image_sha256,
        tesseract: { id: 'tesseract', version: tess, text: entry.tesseract.text, lineConf: entry.tesseract.line_conf },
        rapidocr: { id: 'rapidocr', version: rapid, text: entry.rapidocr.text, lineConf: entry.rapidocr.line_conf },
      };
    }),
  };
}

export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
