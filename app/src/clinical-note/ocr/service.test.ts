// @vitest-environment-options {"url":"http://127.0.0.1:49157"}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OcrServiceError, isSupportedFile, recognizeFile, serviceHealth } from './service';
import { sha256Hex } from './sidecarJson';

const BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const run = { text: 'Potasio 5,1 mmol/L', line_conf: [0.95] };
async function good(overrides: Record<string, unknown> = {}) {
  const sha = await sha256Hex(BYTES.buffer.slice(0) as ArrayBuffer);
  return { engines: { tesseract: '5', rapidocr: '1' }, pages: [{ page: 1, image_sha256: sha, image_mime: 'image/png', image_b64: b64(BYTES), tesseract: run, rapidocr: run }], seconds: 1.5, ...overrides };
}
const reply = (status: number, body: unknown): typeof fetch => vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;
const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'a.pdf', { type: 'application/pdf' });
Object.defineProperty(pdf, 'arrayBuffer', { value: async () => new Uint8Array([37, 80, 68, 70]).buffer });
const revision = '1'.repeat(40);
beforeEach(() => { vi.stubEnv('VITE_INDIVIDUAL_INSTALLATION', '1'); vi.stubEnv('VITE_BUILD_REVISION', revision); });
afterEach(() => { vi.unstubAllEnvs(); });

describe('local OCR service client', () => {
  it('accepts PDF and images by type or extension and nothing else', () => {
    expect(isSupportedFile({ name: 'a.pdf', type: 'application/pdf' })).toBe(true);
    expect(isSupportedFile({ name: 'scan.JPG', type: '' })).toBe(true);
    expect(isSupportedFile({ name: 'a.txt', type: 'text/plain' })).toBe(false);
    expect(isSupportedFile({ name: 'a.exe', type: 'application/octet-stream' })).toBe(false);
  });
  it('returns the readings and the page images when every hash matches', async () => {
    const reading = await recognizeFile(pdf, 'es', undefined, reply(200, await good()));
    expect(reading.output.pages).toHaveLength(1);
    const page = reading.output.pages[0]!;
    expect(reading.images[page.imageSha256]).toBeInstanceOf(Blob);
  });
  it('rejects an image whose bytes do not hash to the declared SHA-256', async () => {
    const bad = await good(); (bad.pages[0] as { image_sha256: string }).image_sha256 = 'a'.repeat(64);
    await expect(recognizeFile(pdf, 'es', undefined, reply(200, bad))).rejects.toMatchObject({ code: 'image_hash_mismatch' });
  });
  it('rejects a response without images or with a malformed body: never a partial reading', async () => {
    const noImage = await good(); delete (noImage.pages[0] as Record<string, unknown>).image_b64;
    await expect(recognizeFile(pdf, 'es', undefined, reply(200, noImage))).rejects.toMatchObject({ code: 'invalid_response' });
    await expect(recognizeFile(pdf, 'es', undefined, reply(200, '{"pages":[]}'))).rejects.toMatchObject({ code: 'invalid_response' });
  });
  it('maps service and proxy failures to stable codes', async () => {
    await expect(recognizeFile(pdf, 'ar', undefined, reply(422, { error: 'unsupported_language' }))).rejects.toMatchObject({ code: 'unsupported_language' });
    await expect(recognizeFile(pdf, 'es', undefined, reply(415, { error: 'unsupported_type' }))).rejects.toMatchObject({ code: 'unsupported_type' });
    await expect(recognizeFile(pdf, 'es', undefined, reply(500, { error: 'recognition_failed', detail: 'X' }))).rejects.toMatchObject({ code: 'recognition_failed' });
    await expect(recognizeFile(pdf, 'es', undefined, reply(502, '<html>Bad gateway</html>'))).rejects.toMatchObject({ code: 'unavailable' });
    await expect(recognizeFile(pdf, 'es', undefined, vi.fn(async () => { throw new TypeError('network'); }) as unknown as typeof fetch)).rejects.toBeInstanceOf(OcrServiceError);
  });
  it('refuses empty, oversized and unsupported files before any request', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    await expect(recognizeFile(new File([], 'a.pdf', { type: 'application/pdf' }), 'es', undefined, fetcher)).rejects.toMatchObject({ code: 'empty' });
    await expect(recognizeFile(new File(['x'], 'a.txt', { type: 'text/plain' }), 'es', undefined, fetcher)).rejects.toMatchObject({ code: 'unsupported_type' });
    const big = new File(['x'], 'a.pdf', { type: 'application/pdf' }); Object.defineProperty(big, 'size', { value: 26 * 1024 * 1024 });
    await expect(recognizeFile(big, 'es', undefined, fetcher)).rejects.toMatchObject({ code: 'too_large' });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('only a reply that identifies itself as the local service counts as available', async () => {
    expect(await serviceHealth(undefined, reply(200, { service: 'emergency-ocr-local', ready: true, languages: ['es'], engines: {} }))).toMatchObject({ ready: true, languages: ['es'] });
    expect(await serviceHealth(undefined, reply(200, { service: 'other', languages: [] }))).toBeNull();
    expect(await serviceHealth(undefined, reply(404, 'nope'))).toBeNull();
    expect(await serviceHealth(undefined, vi.fn(async () => { throw new Error('x'); }) as unknown as typeof fetch)).toBeNull();
  });
  it('sends to the installed origin with a revision check, no redirects or filename', async () => {
    const fetcher = reply(200, await good());
    await recognizeFile(pdf, 'es', undefined, fetcher);
    expect(fetcher).toHaveBeenCalledWith('/api/clinical-note/ocr/recognize', expect.objectContaining({
      mode: 'same-origin', redirect: 'error', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Emergency-Revision': revision },
      body: JSON.stringify({ language: 'es', content_base64: 'JVBERg==' }),
    }));
  });
  it('does not probe or send a document from an installation not configured for local OCR', async () => {
    vi.stubEnv('VITE_INDIVIDUAL_INSTALLATION', '0');
    const fetcher = vi.fn();
    await expect(serviceHealth(undefined, fetcher)).resolves.toBeNull();
    await expect(recognizeFile(pdf, 'es', undefined, fetcher)).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
