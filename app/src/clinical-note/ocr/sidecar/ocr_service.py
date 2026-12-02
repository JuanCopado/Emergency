#!/usr/bin/env python3
"""Local OCR service for the clinical-note integration. Listens on loopback ONLY; nothing is uploaded anywhere.

    python3 ocr_service.py [--port 8768]

The physician's browser sends the scanned document (PDF, PNG, JPEG, TIFF or WebP) to this process on the same computer; the
service runs Tesseract and RapidOCR (ocr_engines.py) and returns both readings plus the page images it read, so the review
(identity on the ORIGINAL image, field by field) happens in the same screen. Nothing is stored: the file lives in a temporary
folder for the duration of one request. File names, contents and results are never logged.

  GET  /health                -> {"service","engines","languages","maxBytes","maxPages"}
  POST /recognize?lang=es     -> body = the raw file bytes; reply = {"engines","pages":[{page,image_sha256,image_mime,image_b64,tesseract,rapidocr}]}

Safeguards: bound to 127.0.0.1; CORS only for a loopback Origin; the Host must be loopback (DNS-rebinding) and a browser Origin, when present, must be loopback;
the file type is decided by its magic bytes, never by its name; size and page limits; one recognition at a time.
This service reads text. It does not validate clinical content and it is not a medical device.
"""
import argparse, json, os, re, shutil, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import ocr_engines

MAX_BYTES = 25 * 1024 * 1024
MAX_PAGES = 20
SUPPORTED = sorted(set(ocr_engines.TESS) - ocr_engines.UNSUPPORTED)
LOOPBACK = re.compile(r'^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$')
LOOPBACK_ORIGIN = re.compile(r'^https?://(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$')
_LOCK = threading.Lock()

def sniff(head):
    """File kind from its first bytes; None when it is not a supported document."""
    if head.startswith(b'%PDF-'): return 'pdf'
    if head.startswith(b'\x89PNG\r\n\x1a\n'): return 'png'
    if head.startswith(b'\xff\xd8\xff'): return 'jpg'
    if head[:4] in (b'II*\x00', b'MM\x00*'): return 'tif'
    if head[:4] == b'RIFF' and head[8:12] == b'WEBP': return 'webp'
    return None

def host_allowed(host): return bool(host) and bool(LOOPBACK.match(host))
def origin_allowed(origin): return origin in (None, '') or bool(LOOPBACK_ORIGIN.match(origin))

def to_pages_png(path, kind):
    """WebP and TIFF are converted to PNG (browsers cannot show TIFF) so every engine reads the same bytes the physician sees; other formats are read as sent."""
    if kind not in ('webp', 'tif'): return path
    from PIL import Image
    out = path + '.png'
    Image.open(path).convert('RGB').save(out)
    return out

class Handler(BaseHTTPRequestHandler):
    server_version = 'emergency-ocr-local'
    def log_message(self, *args): pass  # never log file names, contents or results

    def _send(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store'); self.send_header('X-Content-Type-Options', 'nosniff')
        self._cors()
        self.end_headers(); self.wfile.write(body)

    def _cors(self):
        # CORS only for a loopback Origin (the app served on this computer); any other Origin was already refused by _guard.
        origin = self.headers.get('Origin')
        if origin and LOOPBACK_ORIGIN.match(origin):
            self.send_header('Access-Control-Allow-Origin', origin); self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Max-Age', '600')
            if self.headers.get('Access-Control-Request-Private-Network'): self.send_header('Access-Control-Allow-Private-Network', 'true')

    def do_OPTIONS(self):
        if not self._guard(): return
        self.send_response(204); self._cors(); self.send_header('Content-Length', '0'); self.end_headers()

    def _guard(self):
        if not host_allowed(self.headers.get('Host')): self._send(403, {'error': 'host_not_allowed'}); return False
        if not origin_allowed(self.headers.get('Origin')): self._send(403, {'error': 'origin_not_allowed'}); return False
        return True

    def do_GET(self):
        if not self._guard(): return
        if urlparse(self.path).path != '/health': return self._send(404, {'error': 'not_found'})
        try:
            import pytesseract
            engines = ocr_engines.versions(); installed = set(pytesseract.get_languages(config='')); ready = True
        except Exception:
            engines = {}; installed = set(); ready = False
        # only the languages whose Tesseract pack is installed on THIS computer are offered
        offered = [code for code in SUPPORTED if ocr_engines.TESS[code] in installed]
        self._send(200, {'service': 'emergency-ocr-local', 'ready': ready, 'engines': engines, 'languages': offered, 'maxBytes': MAX_BYTES, 'maxPages': MAX_PAGES})

    def do_POST(self):
        if not self._guard(): return
        url = urlparse(self.path)
        if url.path != '/recognize': return self._send(404, {'error': 'not_found'})
        lang = (parse_qs(url.query).get('lang') or [''])[0]
        if lang in ocr_engines.UNSUPPORTED or lang not in ocr_engines.TESS: return self._send(422, {'error': 'unsupported_language', 'lang': lang})
        try: length = int(self.headers.get('Content-Length') or '0')
        except ValueError: length = 0
        if length <= 0: return self._send(400, {'error': 'empty_body'})
        if length > MAX_BYTES: return self._send(413, {'error': 'too_large'})
        data = self.rfile.read(length)
        kind = sniff(data[:16])
        if kind is None: return self._send(415, {'error': 'unsupported_type'})
        folder = tempfile.mkdtemp(prefix='ocr_req_')
        try:
            path = os.path.join(folder, f'input.{kind}')
            with open(path, 'wb') as handle: handle.write(data)
            with _LOCK:
                started = time.time()
                path = to_pages_png(path, kind)
                result = ocr_engines.recognize(path, lang, keep_images=True)
            if len(result['pages']) > MAX_PAGES: return self._send(413, {'error': 'too_many_pages'})
            for page in result['pages']:
                if page.get('image_mime') == 'application/octet-stream': page['image_mime'] = {'jpg': 'image/jpeg'}.get(kind, 'image/png')
            result['seconds'] = round(time.time() - started, 2)
            self._send(200, result)
        except Exception as error:  # the message names the failure class only, never content
            self._send(500, {'error': 'recognition_failed', 'detail': type(error).__name__})
        finally:
            shutil.rmtree(folder, ignore_errors=True)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--port', type=int, default=8768); a = ap.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', a.port), Handler)
    print(f'emergency-ocr-local listening on http://127.0.0.1:{a.port} (loopback only; nothing leaves this computer)', flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass

if __name__ == '__main__':
    main()
