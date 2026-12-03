#!/usr/bin/env python3
"""Local OCR sidecar: Tesseract 5 + RapidOCR on one image or PDF, entirely offline (no network, no upload).

    python3 ocr_engines.py <file.png|jpg|tif|pdf> --lang es [--dpi 200]

Prints one JSON document: {"engines": {...versions}, "pages": [{"page", "image_sha256", "tesseract": {...}, "rapidocr": {...}}]}.
Arabic and Hindi are refused (no reliable engine for their digits, measured 2026-12-01). RapidOCR's default model reads Latin/Chinese
only, so its text is a second reading of figures, never the authority for labels in other scripts (see agreement.ts).
Dependencies: pytesseract (+ tesseract binary and language packs), rapidocr-onnxruntime, Pillow, numpy; poppler `pdftoppm` for PDFs.
"""
import argparse, hashlib, json, os, subprocess, sys, tempfile, time

TESS = {'es': 'spa', 'pt': 'por', 'en': 'eng', 'fr': 'fra', 'de': 'deu', 'it': 'ita', 'tr': 'tur', 'id': 'ind', 'ru': 'rus', 'zh': 'chi_sim', 'ja': 'jpn', 'ko': 'kor'}
UNSUPPORTED = {'ar', 'hi'}

def pages_of(path, dpi):
    if path.lower().endswith('.pdf'):
        tmp = tempfile.mkdtemp(prefix='ocr_pdf_')
        subprocess.run(['pdftoppm', '-r', str(dpi), '-png', path, os.path.join(tmp, 'p')], check=True)
        return [os.path.join(tmp, name) for name in sorted(os.listdir(tmp))]
    return [path]

def tesseract_read(img, lang):
    import pytesseract
    from PIL import Image
    pack = TESS[lang]
    langs = pack if pack == 'eng' else f'{pack}+eng'
    d = pytesseract.image_to_data(Image.open(img), lang=langs, config='--psm 6', output_type=pytesseract.Output.DICT)
    lines = {}
    for i, t in enumerate(d['text']):
        if t.strip():
            lines.setdefault((d['block_num'][i], d['par_num'][i], d['line_num'][i]), []).append((t, float(d['conf'][i])))
    return '\n'.join(' '.join(w for w, _ in v) for v in lines.values()), [min(c for _, c in v) / 100 for v in lines.values()]

_RAPID = None
def rapid_read(img):
    from PIL import Image
    with Image.open(img) as image:
        return rapid_read_image(image)

def rapid_read_image(image):
    """Shared RapidOCR reading for a decoded image whose bytes were verified by the caller."""
    global _RAPID
    import numpy as np
    if _RAPID is None:
        from rapidocr_onnxruntime import RapidOCR
        _RAPID = RapidOCR()
    from PIL import Image
    im = image.convert('RGB'); w, h = im.size
    canvas = Image.new('RGB', (max(w, 800), max(h, 800)), (255, 255, 255)); canvas.paste(im, (0, 0))  # padding: wide strips return empty otherwise
    result, _ = _RAPID(np.asarray(canvas)[:, :, ::-1].copy())
    if not result:
        return '', []
    items = []
    for box, txt, score in result:
        ys = [p[1] for p in box]; xs = [p[0] for p in box]
        items.append(((min(ys) + max(ys)) / 2, min(xs), max(ys) - min(ys), txt, float(score)))
    items.sort(); lines = []
    for item in items:
        if lines and abs(item[0] - lines[-1][0][0]) < 0.6 * max(item[2], lines[-1][0][2]):
            lines[-1].append(item)
        else:
            lines.append([item])
    text, conf = [], []
    for line in lines:
        line.sort(key=lambda z: z[1]); text.append(' '.join(z[3] for z in line)); conf.append(min(z[4] for z in line))
    return '\n'.join(text), conf

def versions():
    import importlib.metadata as md, pytesseract
    return {'tesseract': str(pytesseract.get_tesseract_version()), 'pytesseract': md.version('pytesseract'), 'rapidocr': md.version('rapidocr-onnxruntime'), 'onnxruntime': md.version('onnxruntime')}

def recognize(path, lang, dpi=200, keep_images=False, save_pages=None):
    """Both engines over every page of one file. With keep_images the PNG/JPEG bytes the engines read are returned too."""
    v = versions(); out = []
    for number, img in enumerate(pages_of(path, dpi), start=1):
        data = open(img, 'rb').read()
        sha = hashlib.sha256(data).hexdigest()
        if save_pages:
            os.makedirs(save_pages, exist_ok=True)
            import shutil; shutil.copyfile(img, os.path.join(save_pages, f'page_{number}_{sha[:12]}{os.path.splitext(img)[1].lower()}'))
        t0 = time.time(); tt, tc = tesseract_read(img, lang); t1 = time.time(); rt, rc = rapid_read(img); t2 = time.time()
        page = {'page': number, 'image_sha256': sha, 'tesseract': {'text': tt, 'line_conf': tc, 'seconds': round(t1 - t0, 3)}, 'rapidocr': {'text': rt, 'line_conf': rc, 'seconds': round(t2 - t1, 3)}}
        if keep_images:
            import base64
            page['image_mime'] = 'image/png' if data[:8] == b'\x89PNG\r\n\x1a\n' else 'application/octet-stream'
            page['image_b64'] = base64.b64encode(data).decode('ascii')
        out.append(page)
    return {'engines': v, 'pages': out}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('file'); ap.add_argument('--lang', required=True); ap.add_argument('--dpi', type=int, default=200)
    ap.add_argument('--save-pages', default=None, help='copy each page image the engines read into this folder (named by SHA-256) so the physician can check identity on it')
    a = ap.parse_args()
    if a.lang in UNSUPPORTED or a.lang not in TESS:
        print(json.dumps({'error': 'unsupported_language', 'lang': a.lang})); return 2
    print(json.dumps(recognize(a.file, a.lang, a.dpi, False, a.save_pages), ensure_ascii=False)); return 0

if __name__ == '__main__':
    sys.exit(main())
