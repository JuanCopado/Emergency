/**
 * Client of the LOCAL OCR service (sidecar/ocr_service.py). The request goes to the loopback address of this computer
 * (`http://127.0.0.1:8768`); the service answers CORS only to a loopback Origin, so no external host is ever involved. The physician picks a PDF or an
 * image; the page images the engines read come back with their SHA-256, which is RE-COMPUTED here: an image whose hash differs
 * from the one the engines declared is rejected, so the identity confirmation is always tied to the bytes that were read.
 */
import { parseSidecar, sha256Hex, type SidecarOutput } from './sidecarJson';

export const OCR_SERVICE_BASE = 'http://127.0.0.1:8768';
export const OCR_MAX_BYTES = 25 * 1024 * 1024;
export const OCR_ACCEPT = 'application/pdf,image/png,image/jpeg,image/tiff,image/webp,.pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp';
const MIME_OK = /^(application\/pdf|image\/(png|jpeg|tiff|webp))$/;
const EXT_OK = /\.(pdf|png|jpe?g|tiff?|webp)$/i;

export type ServiceHealth = { ready: boolean; languages: string[]; engines: Record<string, string> };
export type ServiceReading = { output: SidecarOutput; images: Record<string, Blob>; seconds: number };
export type ServiceErrorCode = 'unavailable' | 'too_large' | 'unsupported_type' | 'unsupported_language' | 'too_many_pages' | 'recognition_failed' | 'invalid_response' | 'image_hash_mismatch' | 'empty';
export class OcrServiceError extends Error { constructor(readonly code: ServiceErrorCode) { super(code); } }

export const isSupportedFile = (file: Pick<File, 'type' | 'name'>): boolean => MIME_OK.test(file.type) || (file.type === '' && EXT_OK.test(file.name));

export async function serviceHealth(signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<ServiceHealth | null> {
  try {
    const response = await fetcher(`${OCR_SERVICE_BASE}/health`, { signal, cache: 'no-store' });
    if (!response.ok) return null;
    const body = await response.json() as Partial<ServiceHealth> & { service?: string };
    if (body.service !== 'emergency-ocr-local' || !Array.isArray(body.languages)) return null;
    return { ready: body.ready === true, languages: body.languages.filter((item): item is string => typeof item === 'string'), engines: body.engines ?? {} };
  } catch { return null; }
}

function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/** Sends one file to the local service and returns the readings plus the verified page images. Never partial: any doubt throws. */
export async function recognizeFile(file: File, language: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<ServiceReading> {
  if (file.size === 0) throw new OcrServiceError('empty');
  if (file.size > OCR_MAX_BYTES) throw new OcrServiceError('too_large');
  if (!isSupportedFile(file)) throw new OcrServiceError('unsupported_type');
  let response: Response;
  try {
    response = await fetcher(`${OCR_SERVICE_BASE}/recognize?lang=${encodeURIComponent(language)}`, { method: 'POST', body: file, signal, cache: 'no-store', headers: { 'Content-Type': 'application/octet-stream' } });
  } catch (error) { if (signal?.aborted) throw error; throw new OcrServiceError('unavailable'); }
  const text = await response.text();
  if (!response.ok) {
    let code = 'recognition_failed';
    try { code = (JSON.parse(text) as { error?: string }).error ?? code; } catch { /* service unreachable behind a proxy error page */ }
    if (response.status === 502 || response.status === 503 || response.status === 504) code = 'unavailable';
    const known: ServiceErrorCode[] = ['too_large', 'unsupported_type', 'unsupported_language', 'too_many_pages', 'unavailable', 'empty'];
    throw new OcrServiceError(known.includes(code as ServiceErrorCode) ? code as ServiceErrorCode : 'recognition_failed');
  }
  let output: SidecarOutput; let raw: { pages?: { image_sha256?: string; image_mime?: string; image_b64?: string }[]; seconds?: number };
  try { output = parseSidecar(text); raw = JSON.parse(text); } catch { throw new OcrServiceError('invalid_response'); }
  const images: Record<string, Blob> = {};
  for (const entry of raw.pages ?? []) {
    if (typeof entry.image_b64 !== 'string' || typeof entry.image_sha256 !== 'string') throw new OcrServiceError('invalid_response');
    const bytes = bytesOf(entry.image_b64);
    if (await sha256Hex(bytes.buffer) !== entry.image_sha256) throw new OcrServiceError('image_hash_mismatch');
    images[entry.image_sha256] = new Blob([bytes], { type: /^image\/(png|jpeg)$/.test(entry.image_mime ?? '') ? entry.image_mime : 'image/png' });
  }
  if (output.pages.some(page => !images[page.imageSha256])) throw new OcrServiceError('invalid_response');
  return { output, images, seconds: typeof raw.seconds === 'number' ? raw.seconds : 0 };
}
