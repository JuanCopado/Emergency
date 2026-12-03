"""Private, one-request OCR worker. It opens no listener or document file."""
from __future__ import annotations

import base64
import binascii
import hashlib
import importlib.metadata
import io
import json
import math
from pathlib import Path
import sys
from time import monotonic
from typing import NamedTuple

SERVICE = 'emergency-ocr-local'
MAX_BYTES = 12 * 1024 * 1024
MAX_INPUT = (MAX_BYTES + 2) // 3 * 4 + 256
MAX_OUTPUT = 24 * 1024 * 1024
MAX_PAGES = 20
MAX_PIXELS = 8_000_000
MAX_TOTAL_PIXELS = 24_000_000
MAX_EDGE = 8192
MAX_TEXT = 40_000
SCALE = 200 / 72
LANGUAGES = {'en': 'eng', 'es': 'spa', 'pt': 'por'}
IMAGES = ('PNG', 'JPEG', 'TIFF', 'WEBP')


class Rejected(Exception):
    def __init__(self, status, code):
        self.status = status
        self.code = code


class Page(NamedTuple):
    image: object
    original: bytes | None
    mime: str


def _dimensions(width, height):
    if not (0 < width <= MAX_EDGE and 0 < height <= MAX_EDGE and width * height <= MAX_PIXELS):
        raise Rejected(413, 'too_large')


def _pages(data):
    from PIL import Image, ImageOps, UnidentifiedImageError

    if data.startswith(b'%PDF-'):
        import pypdfium2 as pdfium
        with pdfium.PdfDocument(data) as document:
            if not len(document):
                raise Rejected(400, 'empty')
            if len(document) > MAX_PAGES:
                raise Rejected(413, 'too_many_pages')
            total_pixels = 0
            for page in document:
                try:
                    w, h = (math.ceil(n * SCALE) for n in page.get_size())
                    _dimensions(w, h)
                    total_pixels += w * h
                    if total_pixels > MAX_TOTAL_PIXELS:
                        raise Rejected(413, 'too_large')
                    bitmap = page.render(scale=SCALE)
                    try:
                        yield Page(bitmap.to_pil().convert('RGB'), None, 'image/png')
                    finally:
                        bitmap.close()
                finally:
                    page.close()
        return

    try:
        with Image.open(io.BytesIO(data), formats=IMAGES) as image:
            frames = getattr(image, 'n_frames', 1)
            if frames > MAX_PAGES:
                raise Rejected(413, 'too_many_pages')
            total_pixels = 0
            for index in range(frames):
                image.seek(index)
                _dimensions(*image.size)
                total_pixels += image.width * image.height
                if total_pixels > MAX_TOTAL_PIXELS:
                    raise Rejected(413, 'too_large')
                rotated = ImageOps.exif_transpose(image)
                if 'A' in rotated.getbands() or 'transparency' in rotated.info:
                    alpha = rotated.convert('RGBA')
                    normalized = Image.new('RGB', alpha.size, 'white')
                    normalized.paste(alpha, mask=alpha.getchannel('A'))
                else:
                    normalized = rotated.convert('RGB')
                # The browser reviews exactly the pixel orientation presented to the engines.
                unchanged = (image.format in ('PNG', 'JPEG') and frames == 1 and image.mode in ('RGB', 'L')
                             and 'transparency' not in image.info and image.getexif().get(274, 1) == 1)
                yield Page(normalized, data if unchanged else None, 'image/jpeg' if unchanged and image.format == 'JPEG' else 'image/png')
    except UnidentifiedImageError as error:
        raise Rejected(415, 'unsupported_type') from error
    except Image.DecompressionBombError as error:
        raise Rejected(413, 'too_large') from error


def _tesseract(image, pack, tessdata, tesserocr):
    with tesserocr.PyTessBaseAPI(path=str(tessdata), lang=pack, psm=tesserocr.PSM.SINGLE_BLOCK, oem=tesserocr.OEM.LSTM_ONLY) as engine:
        engine.SetImage(image)
        engine.Recognize()
        cursor = engine.GetIterator()
        if cursor is None:
            return '', []
        lines, words = [], []
        for word in tesserocr.iterate_level(cursor, tesserocr.RIL.WORD):
            if words and word.IsAtBeginningOf(tesserocr.RIL.TEXTLINE):
                lines.append(words)
                words = []
            text = (word.GetUTF8Text(tesserocr.RIL.WORD) or '').strip()
            if text:
                words.append((text, word.Confidence(tesserocr.RIL.WORD) / 100))
        if words:
            lines.append(words)
        return '\n'.join(' '.join(text for text, _ in line) for line in lines), [min(score for _, score in line) for line in lines]


def _recognize(payload, tessdata, engines, tesserocr, shared):
    if set(payload) != {'language', 'content_base64'} or not isinstance(payload['language'], str) or not isinstance(payload['content_base64'], str):
        raise Rejected(400, 'invalid_request')
    pack = LANGUAGES.get(payload['language'])
    if pack is None or not (tessdata / f'{pack}.traineddata').is_file():
        raise Rejected(422, 'unsupported_language')
    encoded = payload['content_base64']
    if len(encoded) > (MAX_BYTES + 2) // 3 * 4:
        raise Rejected(413, 'too_large')
    try:
        data = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as error:
        raise Rejected(400, 'invalid_request') from error
    if not data:
        raise Rejected(400, 'empty')
    if len(data) > MAX_BYTES:
        raise Rejected(413, 'too_large')

    started = monotonic()
    output = []
    image_b64_bytes = 0
    for number, (image, original, mime) in enumerate(_pages(data), 1):
        with image:
            if original is None:
                buffer = io.BytesIO()
                image.save(buffer, 'PNG')
                original = buffer.getvalue()
            image_b64_bytes += (len(original) + 2) // 3 * 4
            if image_b64_bytes > MAX_OUTPUT - (1024 * 1024):
                raise Rejected(413, 'too_large')
            tess_text, tess_conf = _tesseract(image, pack, tessdata, tesserocr)
            rapid_text, rapid_conf = shared.rapid_read_image(image)
            if len(tess_text) > MAX_TEXT or len(rapid_text) > MAX_TEXT:
                raise Rejected(413, 'too_large')
            output.append({'page': number, 'image_sha256': hashlib.sha256(original).hexdigest(),
                           'image_mime': mime, 'image_b64': base64.b64encode(original).decode('ascii'),
                           'tesseract': {'text': tess_text, 'line_conf': tess_conf},
                           'rapidocr': {'text': rapid_text, 'line_conf': rapid_conf}})
    return {'engines': engines, 'pages': output, 'seconds': round(monotonic() - started, 2)}


def _dispatch(operation, payload, tessdata, shared):
    import onnxruntime
    import pypdfium2  # Import the renderer and native library before advertising availability.
    import tesserocr
    from rapidocr_onnxruntime import RapidOCR
    from PIL import Image

    # Pure raster rendering and OCR; no PDF JavaScript, attachments or network calls.
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    engines = {'tesseract': tesserocr.tesseract_version().splitlines()[0],
               'rapidocr': importlib.metadata.version('rapidocr-onnxruntime'), 'onnxruntime': onnxruntime.__version__,
               'pdfium': str(pypdfium2.PDFIUM_INFO)}
    if operation == 'health':
        if payload:
            raise Rejected(400, 'invalid_request')
        # Verify both model families open, without retaining any user data.
        RapidOCR()
        offered = []
        for language, pack in LANGUAGES.items():
            if (tessdata / f'{pack}.traineddata').is_file():
                with tesserocr.PyTessBaseAPI(path=str(tessdata), lang=pack, oem=tesserocr.OEM.LSTM_ONLY):
                    offered.append(language)
        return {'service': SERVICE, 'ready': bool(offered), 'languages': offered, 'engines': engines,
                'maxBytes': MAX_BYTES, 'maxPages': MAX_PAGES}
    if operation == 'recognize':
        return _recognize(payload, tessdata, engines, tesserocr, shared)
    raise Rejected(404, 'not_found')


def main():
    raw = sys.stdin.buffer.read(MAX_INPUT + 4097)
    try:
        # Both ends are anonymous inherited pipes. Inputs cannot name an executable or a user file.
        if len(raw) > MAX_INPUT + 4096:
            raise Rejected(413, 'too_large')
        if raw[:6] != b'START\n':
            raise Rejected(403, 'unavailable')
        value = json.loads(raw[6:])
        if set(value) != {'operation', 'payload', 'tessdata', 'site'} or type(value['payload']) is not dict:
            raise Rejected(400, 'invalid_request')
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from backend_runtime import install_offline_policy
        install_offline_policy()
        sys.path.insert(1, value['site'])
        import ocr_engines
        result = _dispatch(value['operation'], value['payload'], Path(value['tessdata']), ocr_engines)
        status = 200
    except Rejected as error:
        status, result = error.status, {'error': error.code}
    except (ImportError, OSError):
        status, result = 503, {'error': 'unavailable'}
    except Exception:
        status, result = 500, {'error': 'recognition_failed'}
    encoded = json.dumps([status, result], ensure_ascii=False, allow_nan=False).encode('utf-8')
    if len(encoded) > MAX_OUTPUT:
        encoded = b'[413,{"error":"too_large"}]'
    sys.stdout.buffer.write(encoded)


if __name__ == '__main__':
    main()
