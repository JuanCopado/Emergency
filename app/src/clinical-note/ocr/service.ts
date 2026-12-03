/**
 * OCR uses the same origin as the verified individual installation. Page images
 * are checked against the hashes of the bytes read by both engines.
 */
import { localRevisionHeaders } from '../../lib/individualTransport';
import { arrayBufferToBase64 } from '../api';
import { parseSidecar, sha256Hex, type SidecarOutput } from './sidecarJson';

const OCR_SERVICE_BASE = '/api/clinical-note/ocr';
export const OCR_MAX_BYTES = 12 * 1024 * 1024;
export const OCR_ACCEPT = 'application/pdf,image/png,image/jpeg,image/tiff,image/webp,.pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp';
const MIME_OK = /^(application\/pdf|image\/(png|jpeg|tiff|webp))$/;
const EXT_OK = /\.(pdf|png|jpe?g|tiff?|webp)$/i;

export type ServiceHealth = { ready: boolean; languages: string[]; engines: Record<string, string> };
export type ServiceReading = { output: SidecarOutput; images: Record<string, Blob>; seconds: number };
export type ServiceErrorCode = 'unavailable' | 'too_large' | 'unsupported_type' | 'unsupported_language' | 'too_many_pages' | 'recognition_failed' | 'invalid_response' | 'image_hash_mismatch' | 'empty';
export class OcrServiceError extends Error { constructor(readonly code: ServiceErrorCode) { super(code); } }

export const isSupportedFile = (file: Pick<File, 'type' | 'name'>): boolean => MIME_OK.test(file.type) || (file.type === '' && EXT_OK.test(file.name));

function installedHeaders(): Record<string, string> {
  const location = globalThis.location;
  const headers = localRevisionHeaders();
  if (location?.protocol !== 'http:' || location.hostname !== '127.0.0.1' || !location.port ||
      !/^[a-f0-9]{40}$/.test(headers['X-Emergency-Revision'] ?? '')) throw new OcrServiceError('unavailable');
  return { 'Content-Type': 'application/json', ...headers };
}

function requestAt(path: 'health' | 'recognize', headers: Record<string, string>, body: object, signal: AbortSignal | undefined, fetcher: typeof fetch) {
  const timeout = AbortSignal.timeout(path === 'health' ? 12_000 : 52_000);
  return fetcher(`${OCR_SERVICE_BASE}/${path}`, {
    method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers, body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
}

export async function serviceHealth(signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<ServiceHealth | null> {
  try {
    const response = await requestAt('health', installedHeaders(), {}, signal, fetcher);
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
  const headers = installedHeaders();
  let response: Response;
  let text: string;
  try {
    const content_base64 = arrayBufferToBase64(await file.arrayBuffer());
    response = await requestAt('recognize', headers, { language, content_base64 }, signal, fetcher);
    text = await response.text();
  } catch (error) { if (signal?.aborted) throw error; throw new OcrServiceError('unavailable'); }
  if (!response.ok) {
    let code = 'recognition_failed';
    try { code = (JSON.parse(text) as { error?: string }).error ?? code; } catch { /* service unreachable behind a proxy error page */ }
    if (response.status === 404 || response.status === 409 || response.status === 502 || response.status === 503 || response.status === 504) code = 'unavailable';
    const known: ServiceErrorCode[] = ['too_large', 'unsupported_type', 'unsupported_language', 'too_many_pages', 'unavailable', 'empty'];
    throw new OcrServiceError(known.includes(code as ServiceErrorCode) ? code as ServiceErrorCode : 'recognition_failed');
  }
  let output: SidecarOutput; let raw: { pages?: { image_sha256?: string; image_mime?: string; image_b64?: string }[]; seconds?: number };
  try { output = parseSidecar(text); raw = JSON.parse(text); } catch { throw new OcrServiceError('invalid_response'); }
  const images: Record<string, Blob> = {};
  for (const entry of raw.pages ?? []) {
    if (typeof entry.image_b64 !== 'string' || typeof entry.image_sha256 !== 'string' ||
        (entry.image_mime !== 'image/png' && entry.image_mime !== 'image/jpeg')) throw new OcrServiceError('invalid_response');
    let bytes: Uint8Array<ArrayBuffer>;
    try { bytes = bytesOf(entry.image_b64); } catch { throw new OcrServiceError('invalid_response'); }
    if (await sha256Hex(bytes.buffer) !== entry.image_sha256) throw new OcrServiceError('image_hash_mismatch');
    images[entry.image_sha256] = new Blob([bytes], { type: entry.image_mime });
  }
  if (output.pages.some(page => !images[page.imageSha256])) throw new OcrServiceError('invalid_response');
  return { output, images, seconds: typeof raw.seconds === 'number' ? raw.seconds : 0 };
}
